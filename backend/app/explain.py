"""Grad-CAM heatmap on the last convolutional block of MobileNetV3 (torchvision.features[-1]).
Weights come from model/exported/best.pt when present, else from the served TorchScript file's state_dict (same weights),
so this works on a fresh clone. Returns None / disabled when torch, torchvision or the weights are unavailable."""
import io
import numpy as np
from PIL import Image
from . import config

try:
    import torch
    from torchvision import models, transforms as T
except Exception:
    torch = None

BEST_PATH = config.ROOT / "model/exported/best.pt"


def _jet(x):  # x in [0,1] -> RGB uint8, simple blue->cyan->yellow->red ramp (no matplotlib dependency)
    r = np.clip(1.5 - np.abs(4 * x - 3), 0, 1); g = np.clip(1.5 - np.abs(4 * x - 2), 0, 1); b = np.clip(1.5 - np.abs(4 * x - 1), 0, 1)
    return (np.stack([r, g, b], -1) * 255).astype(np.uint8)


class GradCam:
    def __init__(self):
        self.model, self.error = None, None
        try:
            if torch is None: raise RuntimeError("torch/torchvision not installed")
            m = models.mobilenet_v3_large(weights=None)
            m.classifier[-1] = torch.nn.Linear(m.classifier[-1].in_features, len(config.CLASSES))
            if BEST_PATH.exists(): state = torch.load(BEST_PATH, map_location="cpu")["state"]
            elif config.MODEL_PATH.exists(): state = torch.jit.load(str(config.MODEL_PATH), map_location="cpu").state_dict()
            else: raise RuntimeError("no model weights found")
            m.load_state_dict(state); self.model = m.eval()
            for p in m.parameters(): p.requires_grad_(False)
            self.tf = T.Compose([T.Resize(256), T.CenterCrop(224), T.ToTensor(), T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])])
        except Exception as e:  # any failure -> feature disabled, never crashes the API
            self.model, self.error = None, f"{type(e).__name__}: {e}"

    @property
    def enabled(self): return self.model is not None

    def overlay_png(self, image_bytes: bytes, alpha: float = 0.45) -> bytes:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        x = self.tf(img)[None].requires_grad_(True); acts = {}
        h = self.model.features[-1].register_forward_hook(lambda mod, i, o: (acts.__setitem__("a", o), o.register_hook(lambda g: acts.__setitem__("g", g))) and None)
        try:
            with torch.enable_grad():
                out = self.model(x); out[0, out[0].argmax()].backward()
        finally:
            h.remove()
        a, g = acts["a"][0].detach(), acts["g"][0]
        cam = torch.relu((g.mean((1, 2), keepdim=True) * a).sum(0)).numpy()
        cam = (cam - cam.min()) / (cam.max() - cam.min() + 1e-8)
        # CenterCrop(224) of Resize(256): paint the heatmap on the same 224 centre crop of the 256-resized photo
        w, hgt = img.size; s = 256 / min(w, hgt); base = img.resize((round(w * s), round(hgt * s)))
        l, t = (base.width - 224) // 2, (base.height - 224) // 2; base = base.crop((l, t, l + 224, t + 224)).resize((448, 448))
        heat = Image.fromarray((cam * 255).astype(np.uint8)).resize((448, 448), Image.BILINEAR)
        rgb = _jet(np.asarray(heat) / 255.0)
        blend = (np.asarray(base) * (1 - alpha) + rgb * alpha).astype(np.uint8)
        buf = io.BytesIO(); Image.fromarray(blend).save(buf, "PNG"); return buf.getvalue()

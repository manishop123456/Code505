"""Image classifier. Uses the exported TorchScript model if present, else a clearly-flagged DUMMY."""
import hashlib, io
from PIL import Image
from . import config

try:
    import torch
    from torchvision import transforms as T
except Exception:  # torch not installed -> dummy only
    torch = None


class Classifier:
    def __init__(self):
        self.model, self.name = None, "dummy"
        if torch is not None and config.MODEL_PATH.exists():
            self.model = torch.jit.load(str(config.MODEL_PATH), map_location="cpu").eval()
            self.name = config.MODEL_PATH.name
            self.tf = T.Compose([T.Resize(256), T.CenterCrop(224), T.ToTensor(),
                                 T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])])

    @property
    def is_dummy(self):
        return self.model is None

    def predict(self, image_bytes: bytes) -> dict:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        if self.model is not None:
            with torch.no_grad():
                p = torch.softmax(self.model(self.tf(img)[None])[0], 0).tolist()
        else:  # deterministic fake probabilities from the image hash - NOT a real prediction
            h = hashlib.md5(image_bytes).digest()
            raw = [h[0] + 1, h[1] + 1, h[2] + 1]
            raw[h[3] % 3] += 300
            s = sum(raw); p = [x / s for x in raw]
        order = sorted(range(len(p)), key=lambda i: -p[i])
        top3 = [{"category": config.CLASSES[i], "confidence": round(p[i], 4)} for i in order[:3]]
        best = top3[0]
        return {
            "fine_class": None,  # dataset has no fine-grained labels; the model predicts the 3 categories only
            "category": best["category"],
            "confidence": best["confidence"],
            "top3": top3,
            "needs_clarification": best["confidence"] < config.CONF_THRESHOLD
                                   or (best["category"] == "NON_RECYCLABLE" and best["confidence"] < config.NONREC_THRESHOLD),
            "model": self.name,
            "is_dummy_model": self.is_dummy,
        }

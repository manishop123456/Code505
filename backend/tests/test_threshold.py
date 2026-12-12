import io, torch
from PIL import Image
from app import config
from app.classifier import Classifier


class Stub:
    def __init__(self, probs): self.p = torch.log(torch.tensor([probs]))
    def __call__(self, x): return self.p


def predict(probs):
    c = Classifier(); c.model = Stub(probs); c.name = "stub"
    c.tf = lambda img: torch.zeros(3, 224, 224)
    buf = io.BytesIO(); Image.new("RGB", (8, 8)).save(buf, "PNG")
    return c.predict(buf.getvalue())


def test_threshold_loaded_from_val_tuned_file():
    assert config.NONREC_THRESHOLD == 0.85


def test_nonrec_below_threshold_needs_clarification():
    r = predict([0.1, 0.15, 0.75])  # confident enough globally (0.75>=0.6) but below 0.85
    assert r["category"] == "NON_RECYCLABLE" and r["needs_clarification"] is True


def test_nonrec_above_threshold_is_final():
    assert predict([0.02, 0.03, 0.95])["needs_clarification"] is False


def test_other_classes_use_only_global_threshold():
    assert predict([0.7, 0.2, 0.1])["needs_clarification"] is False

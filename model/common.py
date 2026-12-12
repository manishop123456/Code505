import csv, json
from pathlib import Path
import torch
from PIL import Image
from torch.utils.data import Dataset
from torchvision import transforms as T, models

ROOT = Path(__file__).resolve().parent.parent
CLASSES = ["ORGANIC", "RECYCLABLE", "NON_RECYCLABLE"]
MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]
IMG = 224


def read_csv(p):
    with open(p, newline="") as f:
        return [(r["path"], CLASSES.index(r["label"])) for r in csv.DictReader(f)]


def eval_tf():
    return T.Compose([T.Resize(256), T.CenterCrop(IMG), T.ToTensor(), T.Normalize(MEAN, STD)])


def train_tf(strong=False):
    if strong:  # heavier augmentation for the minority class (NON_RECYCLABLE)
        return T.Compose([
            T.RandomResizedCrop(IMG, scale=(0.35, 1.0)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(),
            T.RandomRotation(40), T.ColorJitter(0.5, 0.5, 0.5, 0.1), T.RandomPerspective(0.3, 0.5),
            T.RandomGrayscale(0.1), T.ToTensor(), T.Normalize(MEAN, STD), T.RandomErasing(0.3)])
    return T.Compose([
        T.RandomResizedCrop(IMG, scale=(0.6, 1.0)), T.RandomHorizontalFlip(), T.RandomRotation(20),
        T.ColorJitter(0.3, 0.3, 0.3, 0.05), T.ToTensor(), T.Normalize(MEAN, STD)])


class ImgDS(Dataset):
    def __init__(self, rows, root, train=False):
        self.rows, self.root, self.train = rows, Path(root), train
        self.base, self.strong = train_tf(False), train_tf(True)
        self.ev = eval_tf()

    def __len__(self): return len(self.rows)

    def __getitem__(self, i):
        p, y = self.rows[i]
        im = Image.open(self.root / p).convert("RGB")
        if not self.train: return self.ev(im), y
        return (self.strong if y == CLASSES.index("NON_RECYCLABLE") else self.base)(im), y


def build_model(arch="mobilenet_v3_large", pretrained=True):
    if arch == "efficientnet_b0":
        m = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.DEFAULT if pretrained else None)
        m.classifier[-1] = torch.nn.Linear(m.classifier[-1].in_features, len(CLASSES))
    else:
        m = models.mobilenet_v3_large(weights=models.MobileNet_V3_Large_Weights.DEFAULT if pretrained else None)
        m.classifier[-1] = torch.nn.Linear(m.classifier[-1].in_features, len(CLASSES))
    return m

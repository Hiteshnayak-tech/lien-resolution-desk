"""Generate tactile paper grain textures for the collage look."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "tex"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(20261230)


def value_noise(size: int, cells: int, seed) -> np.ndarray:
    r = np.random.default_rng(seed)
    grid = r.random((cells, cells)).astype(np.float32)
    img = Image.fromarray((grid * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
    return np.asarray(img).astype(np.float32) / 255.0


def fractal(size: int, octaves: list[tuple[int, float]], seed: int) -> np.ndarray:
    acc = np.zeros((size, size), dtype=np.float32)
    total = 0.0
    for i, (cells, amp) in enumerate(octaves):
        acc += value_noise(size, cells, seed + i * 17) * amp
        total += amp
    out = acc / total
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


# print grain: neutral grey with fine + medium variation (used with overlay blend)
S = 512
fine = fractal(S, [(256, 0.55), (128, 0.3), (64, 0.15)], 11)
coarse = fractal(S, [(32, 0.5), (16, 0.3), (8, 0.2)], 29)
g = 0.62 * fine + 0.38 * coarse
g = (g - 0.5) * 1.9 + 0.5
arr = np.clip(128 + (g - 0.5) * 2 * 46, 0, 255).astype(np.uint8)
rgb = np.stack([arr, arr, arr], axis=-1)
# tiny warm/cool fibre speckle
alpha = np.full((S, S), 255, dtype=np.uint8)
Image.fromarray(np.dstack([rgb, alpha]), "RGBA").save(OUT / "grain.png")

# paper fibre tile (larger, very subtle, cream tinted) for big paper surfaces
S2 = 768
fib = fractal(S2, [(48, 0.4), (24, 0.3), (12, 0.2), (96, 0.1)], 53)
f = (fib - 0.5) * 2
base = np.array([243, 238, 227], dtype=np.float32)
rgb2 = np.clip(base[None, None, :] + f[:, :, None] * 5.5, 0, 255).astype(np.uint8)
Image.fromarray(rgb2, "RGB").save(OUT / "paper.png")

# torn paper edge masks are done in CSS clip-path; make a soft white edge strip for cards (optional)
print("wrote grain.png + paper.png")

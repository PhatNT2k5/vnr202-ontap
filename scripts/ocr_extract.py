"""OCR exam screenshots and the scanned textbook with VietOCR.

Text detection uses the CRAFT detector bundled with EasyOCR (boxes only);
recognition of every line is done by VietOCR (vgg_transformer), which is
trained on Vietnamese and keeps diacritics far better.

Usage:
  python scripts/ocr_extract.py exams      # .cache/fuexam/img/**.webp -> .cache/ocr_raw.json
  python scripts/ocr_extract.py textbook   # textbook PDF -> .cache/textbook/page_NNN.txt
  python scripts/ocr_extract.py file <img> # debug one image

Results are cached: items already present in the output are skipped.
"""
from __future__ import annotations

import io
import hashlib
import json
import sys
from pathlib import Path

import easyocr
import numpy as np
from PIL import Image
from vietocr.tool.config import Cfg
from vietocr.tool.predictor import Predictor

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
OCR_RAW = CACHE / "ocr_raw.json"
OCR_BY_MD5 = CACHE / "ocr_by_md5.json"
TEXTBOOK_PDF = ROOT / "Giáo trình Lịch sử Đảng cộng sản Việt Nam.pdf"

Box = tuple[int, int, int, int]  # x_min, x_max, y_min, y_max


def load_models() -> tuple[easyocr.Reader, Predictor]:
    detector = easyocr.Reader(["en"], gpu=True, recognizer=False)
    cfg = Cfg.load_config_from_name("vgg_transformer")
    cfg["device"] = "cuda:0"
    cfg["predictor"]["beamsearch"] = False
    return detector, Predictor(cfg)


def merge_lines(boxes: list[Box]) -> list[Box]:
    """Merge word boxes whose vertical centres overlap into full lines."""
    boxes = sorted(boxes, key=lambda b: (b[2] + b[3]) / 2)
    lines: list[list[Box]] = []
    for b in boxes:
        center = (b[2] + b[3]) / 2
        if lines:
            last = lines[-1]
            top = min(x[2] for x in last)
            bottom = max(x[3] for x in last)
            if top <= center <= bottom:
                last.append(b)
                continue
        lines.append([b])
    merged: list[Box] = []
    for line in lines:
        line.sort(key=lambda b: b[0])
        # Split a visual line when there is a big horizontal gap (two columns).
        group = [line[0]]
        for b in line[1:]:
            height = max(x[3] - x[2] for x in group)
            if b[0] - max(x[1] for x in group) > height * 4:
                merged.append(_bbox(group))
                group = [b]
            else:
                group.append(b)
        merged.append(_bbox(group))
    return merged


def _bbox(group: list[Box]) -> Box:
    return (min(b[0] for b in group), max(b[1] for b in group), min(b[2] for b in group), max(b[3] for b in group))


def _detect_lines(img: Image.Image, detector: easyocr.Reader) -> list[Box]:
    arr = np.array(img)
    horizontal, _free = detector.detect(arr, width_ths=1.0, mag_ratio=1.0, text_threshold=0.5, low_text=0.3)
    raw = [tuple(int(v) for v in b) for b in horizontal[0]]
    return merge_lines([b for b in raw if b[1] > b[0] and b[3] > b[2]])  # type: ignore[misc]


def _split_tall(lines: list[Box]) -> list[Box]:
    """Detector sometimes fuses two text rows into one box: cut it into rows of median height."""
    if len(lines) < 3:
        return lines
    med = float(np.median([y1 - y0 for _x0, _x1, y0, y1 in lines]))
    out: list[Box] = []
    for x0, x1, y0, y1 in lines:
        n = round((y1 - y0) / med)
        if (y1 - y0) > med * 1.5 and n >= 2:
            step = (y1 - y0) / n
            out.extend((x0, x1, round(y0 + i * step), round(y0 + (i + 1) * step)) for i in range(n))
        else:
            out.append((x0, x1, y0, y1))
    return out


def ocr_image(img: Image.Image, detector: easyocr.Reader, predictor: Predictor, min_width: int = 2000) -> list[dict[str, object]]:
    img = img.convert("RGB")
    if img.width < min_width:
        scale = min_width / img.width
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    lines = _detect_lines(img, detector)
    heights = [y1 - y0 for _x0, _x1, y0, y1 in lines]
    if heights and float(np.median(heights)) < 34:
        # Small print: enlarge so rows separate cleanly and the recogniser sees more detail.
        scale = min(3.0, 46 / float(np.median(heights)))
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
        lines = _detect_lines(img, detector)
    lines = _split_tall(lines)
    crops = []
    for x0, x1, y0, y1 in lines:
        pad_y = max(4, round((y1 - y0) * 0.18))
        pad_x = max(8, round((y1 - y0) * 0.6))
        crops.append(img.crop((max(0, x0 - pad_x), max(0, y0 - pad_y), min(img.width, x1 + pad_x), min(img.height, y1 + pad_y))))
    texts = predictor.predict_batch(crops) if crops else []
    return [
        {"text": t.strip(), "left": x0, "top": y0, "height": y1 - y0}
        for t, (x0, _x1, y0, y1) in zip(texts, lines)
        if t.strip()
    ]


def run_exams(detector: easyocr.Reader, predictor: Predictor) -> None:
    """OCR every exam screenshot. Cached by file content (md5), so re-downloads keep their results."""
    cache: dict[str, list[dict[str, object]]] = json.loads(OCR_BY_MD5.read_text("utf-8")) if OCR_BY_MD5.exists() else {}
    images = sorted((CACHE / "fuexam" / "img").rglob("*.webp"))
    todo = [p for p in images if hashlib.md5(p.read_bytes()).hexdigest() not in cache]
    print(f"{len(images)} images, {len(todo)} to OCR", flush=True)
    for i, path in enumerate(todo, 1):
        try:
            # Hash and OCR the same bytes: a file rewritten mid-run must not get another image's text.
            data = path.read_bytes()
            cache[hashlib.md5(data).hexdigest()] = ocr_image(Image.open(io.BytesIO(data)), detector, predictor)
        except Exception as exc:  # keep going; the pipeline reports missing items
            print(f"FAILED {path.name}: {exc}", flush=True)
            continue
        if i % 20 == 0:
            OCR_BY_MD5.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")
            print(f"{i}/{len(todo)}", flush=True)
    OCR_BY_MD5.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")
    write_ocr_raw()


def write_ocr_raw() -> None:
    """Path-keyed view of the md5 cache for the current files on disk."""
    cache: dict[str, list[dict[str, object]]] = json.loads(OCR_BY_MD5.read_text("utf-8")) if OCR_BY_MD5.exists() else {}
    raw: dict[str, list[dict[str, object]]] = {}
    for p in sorted((CACHE / "fuexam" / "img").rglob("*.webp")):
        digest = hashlib.md5(p.read_bytes()).hexdigest()
        if digest in cache:
            raw[p.relative_to(CACHE).as_posix()] = cache[digest]
    OCR_RAW.write_text(json.dumps(raw, ensure_ascii=False), "utf-8")
    print("done", len(raw), flush=True)


def run_textbook(detector: easyocr.Reader, predictor: Predictor) -> None:
    from pypdf import PdfReader

    out_dir = CACHE / "textbook"
    out_dir.mkdir(parents=True, exist_ok=True)
    pdf = PdfReader(str(TEXTBOOK_PDF))
    for n, page in enumerate(pdf.pages, 1):
        target = out_dir / f"page_{n:03d}.txt"
        if target.exists():
            continue
        try:
            imgs = list(page.images)
            if not imgs:
                target.write_text("", "utf-8")
                continue
            img = Image.open(io.BytesIO(imgs[0].data))
            # Scanned pages carry /Rotate 90 or 270; turn the bitmap upright first.
            if page.rotation:
                img = img.rotate(-page.rotation, expand=True)
            lines = ocr_image(img, detector, predictor, min_width=1600)
            target.write_text("\n".join(str(l["text"]) for l in lines), "utf-8")
        except Exception as exc:
            print(f"FAILED page {n}: {exc}", flush=True)
        if n % 10 == 0:
            print(f"page {n}/{len(pdf.pages)}", flush=True)
    print("textbook done", flush=True)


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "exams"
    if mode == "map":
        write_ocr_raw()
        return
    detector, predictor = load_models()
    if mode == "textbook":
        run_textbook(detector, predictor)
    elif mode == "file":
        for line in ocr_image(Image.open(sys.argv[2]), detector, predictor):
            print(line["text"])
    else:
        run_exams(detector, predictor)


if __name__ == "__main__":
    main()

"""Build the midterm (Progress test) bank from scripts/data/midterm.json.

The source file is typed by hand from the exam screenshots, with answers checked against
the 2021 textbook. This script writes:
  src/data/bank/midterm.json             questions + sets for the app
  scripts/data/explain/midterm_01.json   explanation batch (merged by `npm run data:explain`)
  docs/midterm-answers.md                answer key to read at a glance
  public/q/<set>/<nn>.webp               source screenshots, only with --images

  python scripts/build_midterm.py                    # data only
  python scripts/build_midterm.py --images ../PT     # also convert screenshots (needs Pillow)

Afterwards run `npm run data:explain` so the explanations reach the app.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "scripts" / "data" / "midterm.json"
BANK_OUT = ROOT / "src" / "data" / "bank" / "midterm.json"
EXPLAIN_OUT = ROOT / "scripts" / "data" / "explain" / "midterm_01.json"
DOC_OUT = ROOT / "docs" / "midterm-answers.md"
PUBLIC = ROOT / "public"
LETTERS = ("A", "B", "C", "D")
CHAPTERS = range(5)


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s).strip()


def question_id(question: str, options: dict[str, str]) -> str:
    """Content hash, like the main bank's ids, with an "m" prefix so the banks never collide."""
    text = nfc(question) + "|" + "|".join(nfc(options[l]) for l in LETTERS if l in options)
    return "m" + hashlib.sha1(text.encode("utf-8")).hexdigest()[:7]


def source_text(src: str) -> str:
    return f"Giáo trình LSĐ CSVN {src}" if src.startswith("tr.") else src


def validate(set_id: str, item: dict) -> list[str]:
    where = f"{set_id} câu {item.get('n')}"
    errors: list[str] = []
    options = item.get("o") or {}
    if not item.get("q", "").strip():
        errors.append(f"{where}: empty question")
    if sorted(options) != sorted(LETTERS[: len(options)]) or len(options) < 2:
        errors.append(f"{where}: options must be A, B, C(, D)")
    for letter in item.get("ans", ""):
        if letter not in options:
            errors.append(f"{where}: answer {letter} not among options")
    if not item.get("ans"):
        errors.append(f"{where}: no answer")
    if item.get("ch") not in CHAPTERS:
        errors.append(f"{where}: bad chapter {item.get('ch')}")
    if not item.get("why"):
        errors.append(f"{where}: missing explanation")
    if item.get("uncertain") and not item.get("note"):
        errors.append(f"{where}: uncertain without note")
    return errors


def convert_image(src: Path, dest: Path) -> None:
    try:
        from PIL import Image
    except ImportError as err:  # pragma: no cover - depends on the environment
        raise SystemExit("Pillow is required for --images (pip install pillow)") from err
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as img:
        img = img.convert("RGB")
        if img.width > 1400:
            img = img.resize((1400, round(img.height * 1400 / img.width)), Image.LANCZOS)
        img.save(dest, "WEBP", quality=72, method=6)


def answer_key(source: dict) -> str:
    lines = ["# Đáp án đề giữa kỳ (Progress test)", "", "Sinh từ `scripts/data/midterm.json` bằng `scripts/build_midterm.py`. Đừng sửa tay.", ""]
    for s in source["sets"]:
        lines += [f"## {s['title']}", "", "| Câu | Đáp án | Nội dung đáp án | Nguồn |", "|---|---|---|---|"]
        for item in sorted(s["questions"], key=lambda q: q["n"]):
            text = "; ".join(item["o"][l] for l in item["ans"]).replace("|", "/")
            flag = " ⚠️ chưa chắc" if item.get("uncertain") else ""
            lines.append(f"| {item['n']} | **{item['ans']}**{flag} | {text} | {source_text(item['src'])} |")
        lines.append("")
    notes = [(s["title"], q) for s in source["sets"] for q in s["questions"] if q.get("uncertain")]
    if notes:
        lines += ["## Câu chưa chắc", ""]
        lines += [f"- {title} câu {q['n']}: {q['note']}" for title, q in notes]
        lines.append("")
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--images", type=Path, help="folder holding one sub-folder per set (PT1, PT2…) with Q<n>.jpg")
    args = parser.parse_args()

    source = json.loads(SOURCE.read_text("utf-8"))
    questions: list[dict] = []
    sets: list[dict] = []
    explain: dict[str, dict] = {}
    errors: list[str] = []
    seen: dict[str, str] = {}

    for s in source["sets"]:
        set_id = s["id"]
        ids: list[str] = []
        for item in sorted(s["questions"], key=lambda q: q["n"]):
            errors += validate(set_id, item)
            options = {l: nfc(t) for l, t in item["o"].items()}
            qid = question_id(item["q"], options)
            where = f"{set_id} câu {item['n']}"
            if qid in seen:
                errors.append(f"{where}: same question as {seen[qid]}")
                continue
            seen[qid] = where

            image = f"q/{set_id}/{item['n']:02d}.webp"
            if args.images:
                jpg = args.images / s["dir"] / item["file"]
                if not jpg.exists():
                    errors.append(f"{where}: missing screenshot {jpg}")
                else:
                    convert_image(jpg, PUBLIC / image)
            if not (PUBLIC / image).exists() and not args.images:
                image = ""

            answer = sorted(item["ans"])
            note_parts = [item.get("note", ""), f"Nguồn: {source_text(item['src'])}."]
            questions.append(
                {
                    "id": qid,
                    "exams": [set_id],
                    "question": nfc(item["q"]),
                    "options": options,
                    "answer": answer,
                    "uncertain": bool(item.get("uncertain")),
                    "note": " ".join(p for p in note_parts if p).strip(),
                    "image": image,
                    "sources": [{"exam": set_id, "number": item["n"], "image": image, "answer": "".join(answer)}],
                    "chapter": item["ch"],
                }
            )
            ids.append(qid)
            entry = {"ans": "".join(answer), "why": item["why"], "notes": item.get("notes", {})}
            if item.get("tip"):
                entry["tip"] = item["tip"]
            explain[qid] = entry
        sets.append({"id": set_id, "title": s["title"], "subtitle": s["subtitle"], "questionIds": ids})

    if errors:
        print("\n".join(errors), file=sys.stderr)
        raise SystemExit(1)

    BANK_OUT.write_text(json.dumps({"questions": questions, "sets": sets}, ensure_ascii=False, indent=1) + "\n", "utf-8")
    EXPLAIN_OUT.write_text(json.dumps(explain, ensure_ascii=False, indent=1) + "\n", "utf-8")
    DOC_OUT.write_text(answer_key(source), "utf-8")
    uncertain = sum(q["uncertain"] for q in questions)
    print(f"midterm: {len(questions)} questions in {len(sets)} sets, {uncertain} uncertain")


if __name__ == "__main__":
    main()

"""Build the midterm (Progress test) bank from scripts/data/midterm.json.

The source file is typed by hand from the exam screenshots, with answers checked against
the 2021 textbook. This script writes:
  src/data/bank/midterm.json             questions + sets for the app
  scripts/data/explain/midterm_01.json   explanation batch (merged by `npm run data:explain`)
  docs/midterm-answers.md                answer key to read at a glance
  public/q/<set>/<nn>.webp               source screenshots, only with --images

  python scripts/build_midterm.py                    # data only
  python scripts/build_midterm.py --images ../PT     # also convert screenshots (needs Pillow)

A set may repeat a question that an earlier set already has: write it as
  {"n": 7, "ref": "pt1:5"}
and the set reuses that question (same id, its answer and explanation), so the banks never
hold two copies of one question. "ref": "main:<id>" reuses a question of the FE bank. Sets without "dir" have no screenshots.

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
MAIN_BANK = ROOT / "src" / "data" / "bank" / "main.json"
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


def index_items(source: dict) -> dict[str, dict]:
    """"<set>:<n>" -> source item, with refs resolved to the item they point to."""
    raw = {f"{s['id']}:{q['n']}": q for s in source["sets"] for q in s["questions"]}
    for q in json.loads(MAIN_BANK.read_text("utf-8")):
        raw[f"main:{q['id']}"] = {"o": q["options"], "ans": "".join(q["answer"]), "src": "Ngân hàng đề FE"}
    out: dict[str, dict] = {}
    for key, item in raw.items():
        seen = {key}
        while "ref" in item:
            target = item["ref"]
            if target not in raw or target in seen:
                raise SystemExit(f"{key}: bad ref {target}")
            seen.add(target)
            item = raw[target]
        out[key] = item
    return out


def answer_key(source: dict) -> str:
    items = index_items(source)
    lines = ["# Đáp án đề giữa kỳ (Progress test)", "", "Sinh từ `scripts/data/midterm.json` bằng `scripts/build_midterm.py`. Đừng sửa tay.", ""]
    for s in source["sets"]:
        lines += [f"## {s['title']}", "", "| Câu | Đáp án | Nội dung đáp án | Nguồn |", "|---|---|---|---|"]
        for raw in sorted(s["questions"], key=lambda q: q["n"]):
            item = {**items[f"{s['id']}:{raw['n']}"], "n": raw["n"]}
            text = "; ".join(item["o"][l] for l in item["ans"]).replace("|", "/")
            flag = " ⚠️ chưa chắc" if item.get("uncertain") else ""
            again = f" (trùng {raw['ref'].replace(':', ' câu ')})" if "ref" in raw else ""
            lines.append(f"| {item['n']} | **{item['ans']}**{flag} | {text} | {source_text(item['src'])}{again} |")
        lines.append("")
    notes = [(s["title"], q) for s in source["sets"] for q in s["questions"] if "ref" not in q and q.get("uncertain")]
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
    id_of: dict[str, str] = {}  # "<set>:<n>" -> question id
    by_id: dict[str, dict] = {}
    refs: list[tuple[str, int, str, list[str], int]] = []

    for s in source["sets"]:
        set_id = s["id"]
        ids: list[str] = []
        for item in sorted(s["questions"], key=lambda q: q["n"]):
            if "ref" in item:
                ids.append("")  # filled once every set is built
                refs.append((set_id, item["n"], item["ref"], ids, len(ids) - 1))
                continue
            errors += validate(set_id, item)
            options = {l: nfc(t) for l, t in item["o"].items()}
            qid = question_id(item["q"], options)
            where = f"{set_id} câu {item['n']}"
            if qid in seen:
                errors.append(f"{where}: same question as {seen[qid]}")
                continue
            seen[qid] = where

            image = f"q/{set_id}/{item['n']:02d}.webp" if s.get("dir") else ""
            if args.images and image:
                jpg = args.images / s["dir"] / item["file"]
                if not jpg.exists():
                    errors.append(f"{where}: missing screenshot {jpg}")
                else:
                    convert_image(jpg, PUBLIC / image)
            if image and not (PUBLIC / image).exists() and not args.images:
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
            id_of[f"{set_id}:{item['n']}"] = qid
            by_id[qid] = questions[-1]
            entry = {"ans": "".join(answer), "why": item["why"], "notes": item.get("notes", {})}
            if item.get("tip"):
                entry["tip"] = item["tip"]
            explain[qid] = entry
        sets.append({"id": set_id, "title": s["title"], "subtitle": s["subtitle"], "questionIds": ids})

    main_ids = {q["id"] for q in json.loads(MAIN_BANK.read_text("utf-8"))}
    for set_id, n, target, ids, slot in refs:
        if target.startswith("main:"):
            if target[5:] in main_ids:
                ids[slot] = target[5:]
            else:
                errors.append(f"{set_id} câu {n}: {target} is not in the FE bank")
            continue
        qid = id_of.get(target)
        if not qid:
            errors.append(f"{set_id} câu {n}: ref {target} is not a question of an earlier set")
            continue
        q = by_id[qid]
        ids[slot] = qid
        q["exams"].append(set_id)
        q["sources"].append({"exam": set_id, "number": n, "image": "", "answer": "".join(q["answer"])})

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

"""Apply OCR text fixes addressed by explanation skeleton key (o###) instead of bank id.

Finds the question a skeleton key stands for (by its text in the generated bank), writes the
fix into scripts/data/overrides.json under that question id, and updates the skeleton entry so
explanations keyed by it still resolve after the text changes.

  python scripts/fix_text_by_key.py fixes.json
  fixes.json: {"o149": {"question"?: "...", "options"?: {"D": "..."}}, ...}
Afterwards run: npm run data:migrate && npm run data:verify && npm run data:explain
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OVERRIDES = ROOT / "scripts" / "data" / "overrides.json"
SKELETON = ROOT / "scripts" / "data" / "explain" / "skeleton_ocr.json"
BANK = ROOT / "src" / "data" / "bank"
LETTERS = "ABCDEF"


def load_questions() -> list[dict[str, object]]:
    main = json.loads((BANK / "main.json").read_text("utf-8"))
    extra = json.loads((BANK / "extra.json").read_text("utf-8"))["questions"]
    return main + extra


def find_id(entry: dict[str, object], questions: list[dict[str, object]]) -> str:
    opts = list(entry["opts"])  # type: ignore[arg-type]
    hits = [
        q for q in questions
        if q["question"] == entry["q"] and [q["options"][l] for l in sorted(q["options"])] == opts  # type: ignore[index]
    ]
    if len(hits) != 1:
        raise SystemExit(f"{entry['k']}: expected one question with this text, found {len(hits)}")
    return str(hits[0]["id"])


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    fixes: dict[str, dict[str, object]] = json.loads(Path(sys.argv[1]).read_text("utf-8"))
    skeleton = json.loads(SKELETON.read_text("utf-8"))
    by_key = {e["k"]: e for e in skeleton}
    questions = load_questions()
    ov = json.loads(OVERRIDES.read_text("utf-8"))
    for key, fix in fixes.items():
        entry = by_key.get(key)
        if entry is None:
            raise SystemExit(f"{key}: not in {SKELETON.name}")
        qid = find_id(entry, questions)
        cur = ov["text"].setdefault(qid, {})
        if "question" in fix:
            cur["question"] = fix["question"]
            entry["q"] = fix["question"]
        for letter, text in dict(fix.get("options", {})).items():  # type: ignore[arg-type]
            cur.setdefault("options", {})[letter] = text
            entry["opts"][LETTERS.index(letter)] = text
        print(f"{key} -> {qid}")
    OVERRIDES.write_text(json.dumps(ov, ensure_ascii=False, indent=1) + "\n", "utf-8")
    SKELETON.write_text(json.dumps(skeleton, ensure_ascii=False, indent=0), "utf-8")


if __name__ == "__main__":
    main()

"""Carry scripts/data/overrides.json over to new question ids after build_bank.py changed them.

Question ids are content hashes, so better OCR cleanup changes them. Questions are matched
old -> new through their sources (exam + number), and option letters are remapped by option
text, because the new canonical question may list options in a different order.

  cp .cache/bank.json .cache/bank.prev.json      # before rebuilding
  python scripts/build_bank.py
  python scripts/remap_overrides.py               # rewrites overrides.json, prints what it could not map
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
OVERRIDES = ROOT / "scripts" / "data" / "overrides.json"
LETTERS = "ABCDEF"

Question = dict[str, object]


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", s)).strip()


def source_keys(q: Question) -> list[tuple[str, int]]:
    return [(str(s["exam"]), int(s["number"])) for s in q["sources"]]  # type: ignore[index, union-attr]


def letter_map(old: Question, new: Question, text_fix: dict[str, str]) -> dict[str, str] | None:
    """Old letter -> new letter by option text; None unless every option finds a distinct match."""
    old_opts = [text_fix.get(LETTERS[i], o) for i, o in enumerate(old["options"])]  # type: ignore[arg-type]
    new_opts: list[str] = list(new["options"])  # type: ignore[arg-type]
    out: dict[str, str] = {}
    for i, text in enumerate(old_opts):
        scores = [SequenceMatcher(None, norm(text), norm(o)).ratio() for o in new_opts]
        j = max(range(len(new_opts)), key=lambda k: scores[k])
        if scores[j] < 0.6:
            return None
        out[LETTERS[i]] = LETTERS[j]
    return out if len(set(out.values())) == len(out) else None


def main() -> None:
    prev = {q["id"]: q for q in json.loads((CACHE / "bank.prev.json").read_text("utf-8"))["questions"]}
    cur_list = json.loads((CACHE / "bank.json").read_text("utf-8"))["questions"]
    cur = {q["id"]: q for q in cur_list}
    by_source = {k: q["id"] for q in cur_list for k in source_keys(q)}

    def new_id(old_id: str) -> str | None:
        if old_id in cur:
            return old_id
        old = prev.get(old_id)
        if not old:
            return None
        hits = Counter(by_source[k] for k in source_keys(old) if k in by_source)
        return hits.most_common(1)[0][0] if hits else None

    ov = json.loads(OVERRIDES.read_text("utf-8"))
    problems: list[str] = []
    answers: dict[str, object] = {}
    text: dict[str, object] = {}
    for old_id, entry in ov["answers"].items():
        nid = new_id(old_id)
        if not nid:
            problems.append(f"answers.{old_id}: no matching question")
            continue
        fix = ov["text"].get(old_id, {}).get("options", {})
        mapping = {l: l for l in LETTERS} if nid == old_id else letter_map(prev[old_id], cur[nid], fix)
        if mapping is None:
            problems.append(f"answers.{old_id} -> {nid}: options differ, check by hand")
            continue
        if nid in answers:
            problems.append(f"answers.{old_id} -> {nid}: merged with another override, kept the first")
            continue
        answers[nid] = {**entry, "answer": sorted(mapping[l] for l in entry["answer"])}
    for old_id, entry in ov["text"].items():
        nid = new_id(old_id)
        if not nid:
            continue
        fix = entry.get("options", {})
        mapping = {l: l for l in LETTERS} if nid == old_id else letter_map(prev[old_id], cur[nid], fix)
        new_entry: dict[str, object] = {}
        if "question" in entry and norm(str(cur[nid]["question"])) == norm(str(prev[old_id]["question"])):
            new_entry["question"] = entry["question"]  # the new text still has the error the fix was for
        if fix and mapping:
            # Only keep fixes the new canonical text still needs.
            kept = {mapping[l]: t for l, t in fix.items() if norm(cur[nid]["options"][LETTERS.index(mapping[l])]) != norm(t)}  # type: ignore[index]
            if kept:
                new_entry["options"] = kept
        if new_entry:
            text[nid] = new_entry
    chapters = {nid: c for o, c in ov["chapters"].items() if (nid := new_id(o))}
    exclude = sorted({nid for o in ov["exclude"] if (nid := new_id(o))})
    merge = {}
    for dup, canon in (ov.get("merge") or {}).items():
        a, b = new_id(dup), new_id(canon)
        if a and b and a != b:
            merge[a] = b

    ov.update({"answers": answers, "text": text, "chapters": chapters, "exclude": exclude, "merge": merge})
    OVERRIDES.write_text(json.dumps(ov, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"answers {len(answers)}  text {len(text)}  chapters {len(chapters)}  exclude {len(exclude)}  merge {len(merge)}")
    for line in problems:
        print("  !", line)


if __name__ == "__main__":
    main()

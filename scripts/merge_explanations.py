"""Merge explanation batches into the app's lazy explanation files and report gaps.

Batches live in scripts/data/explain/*.json, each mapping a question id to
  {"why": "...", "notes": {"A": "...", ...}, "tip": "..."}
where "why" explains the correct answer, "notes" says why each wrong option is wrong,
and "tip" is an optional memory hook.

Batches may also be keyed by skeleton keys ("s001"…) from skeleton_*.json files, which
hold the question text and options as written when the explanation was drafted. Those are
matched to bank ids by text, and option letters are remapped to the bank's order. An "ans"
field (the drafter's own answer) is compared with the bank answer and mismatches reported.

Writes src/data/explain/why.json, option-notes.json, tips.json.
Run: npm run data:explain   (standard library only)
"""

from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

from difflib import SequenceMatcher

ROOT = Path(__file__).resolve().parent.parent
BATCHES = ROOT / "scripts" / "data" / "explain"
OUT = ROOT / "src" / "data" / "explain"
BANK = ROOT / "src" / "data" / "bank"


LETTERS = "ABCDEF"


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", s)).strip()


def ratio(a: str, b: str) -> float:
    return SequenceMatcher(None, a, b).ratio() * 100


def letter_map(skel_opts: list[str], bank_opts: dict[str, str]) -> dict[str, str] | None:
    """Map skeleton letters to bank letters by option text; None unless it is a bijection."""
    out: dict[str, str] = {}
    for i, text in enumerate(skel_opts):
        best = max(bank_opts.items(), key=lambda kv: ratio(norm(text), norm(kv[1])))
        if ratio(norm(text), norm(best[1])) < 72:
            return None
        out[LETTERS[i]] = best[0]
    return out if len(set(out.values())) == len(out) == len(bank_opts) else None


def resolve_skeletons(questions: dict[str, dict]) -> dict[str, tuple[str, dict[str, str]]]:
    """skeleton key -> (bank id, skeleton letter -> bank letter)."""
    ids = list(questions)
    texts = [norm(questions[i]["question"]) for i in ids]
    resolved: dict[str, tuple[str, dict[str, str]]] = {}
    for skel in sorted(BATCHES.glob("skeleton_*.json")):
        for item in json.loads(skel.read_text("utf-8")):
            target = norm(item["q"])
            scored = []
            for idx, text in enumerate(texts):
                m = SequenceMatcher(None, target, text)
                if m.real_quick_ratio() * 100 >= 80 and m.quick_ratio() * 100 >= 80:
                    r = m.ratio() * 100
                    if r >= 80:
                        scored.append((r, idx))
            for _, idx in sorted(scored, reverse=True)[:5]:
                mapping = letter_map(item["opts"], questions[ids[idx]]["options"])
                if mapping:
                    resolved[item["k"]] = (ids[idx], mapping)
                    break
    return resolved


def main() -> None:
    main_bank = json.loads((BANK / "main.json").read_text("utf-8"))
    extra_bank = json.loads((BANK / "extra.json").read_text("utf-8"))["questions"]
    midterm_path = BANK / "midterm.json"
    midterm_bank = json.loads(midterm_path.read_text("utf-8"))["questions"] if midterm_path.exists() else []
    questions = {q["id"]: q for q in main_bank + extra_bank + midterm_bank}

    why: dict[str, str] = {}
    notes: dict[str, dict[str, str]] = {}
    tips: dict[str, str] = {}
    unknown: list[str] = []
    disagree: list[str] = []
    skeletons = resolve_skeletons(questions)
    for batch in sorted(BATCHES.glob("*.json")):
        if batch.name.startswith("skeleton_"):
            continue
        data: dict[str, dict[str, object]] = json.loads(batch.read_text("utf-8"))
        for key, entry in data.items():
            qid, remap = skeletons.get(key, (key, None))
            q = questions.get(qid)
            if not q:
                unknown.append(f"{batch.name}:{key}")
                continue
            to_bank = (lambda l: remap.get(l, l)) if remap else (lambda l: l)
            drafted = "".join(sorted(to_bank(l) for l in str(entry.get("ans", ""))))
            if drafted and drafted != "".join(sorted(q["answer"])):
                disagree.append(f"{key}->{qid}: drafted {drafted}, bank {''.join(q['answer'])}")
            if entry.get("why"):
                why[qid] = str(entry["why"]).strip()
            raw_notes = entry.get("notes") or {}
            assert isinstance(raw_notes, dict)
            raw_notes = {to_bank(l): t for l, t in raw_notes.items()}
            kept = {l: str(t).strip() for l, t in raw_notes.items() if l in q["options"] and l not in q["answer"] and str(t).strip()}
            if kept:
                notes[qid] = kept
            if entry.get("tip"):
                tips[qid] = str(entry["tip"]).strip()

    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in (("why", why), ("option-notes", notes), ("tips", tips)):
        (OUT / f"{name}.json").write_text(json.dumps(dict(sorted(data.items())), ensure_ascii=False, indent=1) + "\n", "utf-8")

    missing_why = [qid for qid in questions if qid not in why]
    missing_notes = [
        qid for qid, q in questions.items() if any(l not in q["answer"] and l not in notes.get(qid, {}) for l in q["options"])
    ]
    print(f"why: {len(why)}/{len(questions)}  option notes complete: {len(questions) - len(missing_notes)}/{len(questions)}  tips: {len(tips)}")
    if disagree:
        print(f"answer disagreements ({len(disagree)}) — check these, the explanation may not fit the bank answer:")
        for line in disagree:
            print("  ", line)
    if unknown:
        print(f"unknown ids ({len(unknown)}):", ", ".join(unknown[:10]))
    if missing_why:
        print("missing why:", ", ".join(missing_why[:15]), "…" if len(missing_why) > 15 else "")


if __name__ == "__main__":
    main()

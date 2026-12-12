"""Look up uncertain questions in the OCR'd textbook to help verify answers by hand.

For each question it prints the best-matching textbook passages and, for every option,
how strongly the passage supports it. Decisions go into scripts/data/overrides.json
(with the page as source); this script never changes data itself.

  python scripts/find_in_textbook.py                 # all uncertain questions in .cache/bank.json
  python scripts/find_in_textbook.py q1a2b3c4 ...    # specific ids
  python scripts/find_in_textbook.py --json out.json # machine-readable report
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

from rapidfuzz import fuzz

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / ".cache" / "textbook"
BANK = ROOT / ".cache" / "bank.json"
STOP = set("của và là các những được trong cho với có một không đã này đó từ theo về ở khi nào gì ai sau trước đến như để thì mà ra lại bị".split())


def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    s = re.sub(r"[^\w\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def tokens(s: str) -> set[str]:
    return {t for t in norm(s).split() if t not in STOP and len(t) > 1}


def load_passages(window: int = 4) -> list[tuple[int, str]]:
    out: list[tuple[int, str]] = []
    for f in sorted(PAGES.glob("page_*.txt")):
        page = int(f.stem.split("_")[1])
        lines = [l.strip() for l in f.read_text("utf-8").splitlines() if l.strip()]
        for i in range(0, max(1, len(lines) - window + 1), 2):
            out.append((page, " ".join(lines[i : i + window])))
    return out


def lookup(q: dict[str, object], passages: list[tuple[int, str]], top: int = 3) -> dict[str, object]:
    question = str(q["question"])
    options: list[str] = list(q["options"])  # type: ignore[arg-type]
    qt = tokens(question)
    scored = []
    for page, text in passages:
        pt = tokens(text)
        overlap = len(qt & pt) / max(1, len(qt))
        if overlap < 0.3:
            continue
        scored.append((overlap, page, text))
    scored.sort(reverse=True)
    hits = []
    for overlap, page, text in scored[:top]:
        support = {"ABCDEF"[i]: round(fuzz.partial_ratio(norm(o), norm(text)) / 100, 2) for i, o in enumerate(options)}
        hits.append({"page": page, "overlap": round(overlap, 2), "support": support, "text": text[:600]})
    return {"id": q["id"], "question": question, "options": options, "answer": q["answer"], "votes": q["votes"], "hits": hits}


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    out_json = sys.argv[sys.argv.index("--json") + 1] if "--json" in sys.argv else None
    if out_json in args:
        args.remove(out_json)
    bank = json.loads(BANK.read_text("utf-8"))
    questions = [q for q in bank["questions"] if (q["id"] in args if args else q["uncertain"])]
    passages = load_passages()
    report = [lookup(q, passages) for q in questions]
    if out_json:
        Path(out_json).write_text(json.dumps(report, ensure_ascii=False, indent=1), "utf-8")
        print(f"{len(report)} questions → {out_json}")
        return
    for r in report:
        print(f"\n## {r['id']}  votes={r['votes']}  current={r['answer']}")
        print(r["question"])
        for i, o in enumerate(r["options"]):
            print(f"  {'ABCDEF'[i]}. {o}")
        for h in r["hits"]:
            print(f"  [p.{h['page']} overlap {h['overlap']}] support {h['support']}")
            print(f"    {h['text'][:300]}")


if __name__ == "__main__":
    main()

"""Build the deduplicated VNR202 question bank from scraped sources.

Inputs (all under .cache/, produced by the scraping + OCR steps):
  fuexam/threads.json, fuexam/thread_text.json, fuexam/comments/*.json
  ocr_raw.json                       VietOCR lines per exam screenshot
  raw/set_*.json                     funnycode sets (typed text + answer key comments)

Output:
  .cache/bank.json                   questions with votes, sources and chapter guesses
  public/q/<exam>/<NN>.webp          compressed source screenshots

Run with the OCR venv:  .cache/ocr-venv/Scripts/python scripts/build_bank.py
"""

from __future__ import annotations

import hashlib
import json
import re
from difflib import SequenceMatcher
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image
from rapidfuzz import fuzz, process

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
FUEXAM = CACHE / "fuexam"
PUBLIC_Q = ROOT / "public" / "q"
OUT = CACHE / "bank.json"

LETTERS = "ABCDEF"
TERM_ORDER = {"SP": 0, "SU": 1, "FA": 2}
FROSTES_WEIGHT = 3  # answer key shipped with the funnycode set


@dataclass
class Parsed:
    question: str
    options: list[str]
    choose: int = 1
    number: int | None = None
    key: frozenset[str] | None = None  # answer written on the screenshot by the uploader


@dataclass
class Item:
    """One question as it appears in one exam."""

    exam: str
    number: int
    parsed: Parsed
    kind: str  # 'text' | 'ocr' | 'funnycode'
    image: str | None = None
    votes: Counter[frozenset[str]] = field(default_factory=Counter)
    explanation: str = ""


# ---------------------------------------------------------------- helpers


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s)


def norm(s: str) -> str:
    s = nfc(s).lower()
    s = re.sub(r"[\"'“”‘’`.,;:!?()\[\]{}…\-–—/\\*_#]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def clean(s: str) -> str:
    s = nfc(s).replace("​", "").replace("\xa0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


OPTION_RE = re.compile(r"^\s*([A-Fa-f])(?:\s*[.):,]|\s)\s*(.*)$")
CHOOSE_RE = re.compile(r"\(?\s*choose\s*(\d)\s*answers?\s*\)?", re.I)
QNUM_RE = re.compile(r"^\s*(?:question|câu)\s*:?\s*(\d{1,2})\b", re.I)
TITLE_RE = re.compile(r"VNR\s*202|multiple\s*choice|^\s*exam\s*$|there are \d+ questions|your progress|^\s*back\s*$", re.I)
JUNK_PREFIX_RE = re.compile(r"^\s*(?:kizspy\b.*?question\s*:?\s*\d+\s*|there are \d+ questions.*?answering is\s*)", re.I)
HINT_PREFIX_RE = re.compile(r"^\s*\(?\s*([A-Da-d])\s*\)\s+(?=\S)")
JUNK_TAIL_RE = re.compile(r"(?:(?<=[?:])\s*[\x21-\x7e][\x20-\x7e]{0,11}|\s*\.{3,}[\x20-\x7e]{0,10}|(?:\s+[A-Za-z]+){4,})\s*$")
GHOST_OFFSET = 300  # px right of the text column: OCR reading the watermark logo
OVERLAP_SHARE = 0.4  # lines sharing this much height with a kept line are an overlay printed on top of it
VI_MARKS = set("ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ")


def unaccented(t: str) -> bool:
    """Vietnamese typed without diacritics: an uploader's caption, not exam text."""
    words = [w for w in re.findall(r"[^\W\d_]+", t.lower()) if len(w) > 1]
    return len(words) >= 5 and sum(any(c in VI_MARKS for c in w) for w in words) / len(words) < 0.2


def echoes(t: str, line: dict[str, object]) -> bool:
    """t repeats most of an earlier line: the same text printed again as an overlay."""
    a, b = norm(t), norm(clean(str(line["text"])))
    if not a or not b:
        return False
    shorter = min(len(a), len(b))
    same = sum(m.size for m in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks())
    return same / shorter >= 0.7


def overlaps(a: dict[str, object], b: dict[str, object]) -> bool:
    top_a, h_a = int(str(a.get("top", 0))), int(str(a.get("height", 0)))
    top_b, h_b = int(str(b.get("top", 0))), int(str(b.get("height", 0)))
    shared = min(top_a + h_a, top_b + h_b) - max(top_a, top_b)
    same_start = abs(int(str(a.get("left", 0))) - int(str(b.get("left", 0)))) <= 20
    return same_start and h_a > 0 and h_b > 0 and shared / min(h_a, h_b) >= OVERLAP_SHARE
KEY_RE = re.compile(r"^\s*đáp\s*án\s*(?:đúng)?\s*[:.,]?\s*(.*)$", re.I)
KEY_ONLY_RE = re.compile(r"^([A-Fa-f](?:\s*[,&]?\s*[A-Fa-f])*)\s*\.?$")
KEY_THEN_OPTION_RE = re.compile(r"^([A-Fa-f])\s*[.:]?\s+([A-Fa-f]\s*[.):,].*)$")
SCREENSHOT_KEY_WEIGHT = 2


def is_noise(line: str) -> bool:
    """Watermark and UI debris: lone letters/digits, bullets, single Latin words like 'Film'."""
    t = line.strip(" -•·*©®_|")
    if re.fullmatch(r"[A-Fa-f]\s*[.):,]", t):
        return False  # an option letter whose text OCR put on the next line
    if len(t) <= 1 or (len(t) == 2 and not t.isdigit()):
        return True
    if t.isdigit() and len(t) >= 6:
        return True  # exam/session codes, never an option (years have 4 digits)
    if " " in t or not t.isascii():
        return False
    if t.isdigit() or (t.isupper() and len(t) <= 5):
        return False  # years and acronyms (WTO, APEC) are real options
    return t.isalpha()


def split_options(lines: list[str]) -> tuple[list[str], list[str]]:
    """Split text lines into question lines and option texts (A, B, C...)."""
    question: list[str] = []
    options: list[list[str]] = []
    expected = 0
    for line in lines:
        m = OPTION_RE.match(line)
        letter = m.group(1).upper() if m else ""
        if m and letter == LETTERS[expected] and (expected > 0 or question):
            options.append([m.group(2)])
            expected = min(expected + 1, len(LETTERS) - 1)
        elif m and expected == 0 and letter == "B" and len(question) >= 2:
            # The radio button covered "A.": the last question line is option A.
            options.append([question.pop()])
            options.append([m.group(2)])
            expected = 2
        elif m and expected > 0 and letter == LETTERS[expected + 1 if expected + 1 < len(LETTERS) else expected] and len(options[-1]) >= 2:
            # One letter in the middle was lost: the tail of the previous option is that option.
            options.append(options[-1][1:])
            options[-2] = options[-2][:1]
            options.append([m.group(2)])
            expected = min(expected + 2, len(LETTERS) - 1)
        elif options:
            options[-1].append(line)
        else:
            question.append(line)
    # OCR occasionally drops the "D." prefix: recover it from the tail of option C.
    if len(options) == 3 and len(options[-1]) >= 2:
        tail = options[-1]
        for i in range(1, len(tail)):
            if tail[i][:1].isupper():
                options.append(tail[i:])
                options[-2] = tail[:i]
                break
    return question, [clean(" ".join(o)) for o in options]


# ---------------------------------------------------------------- OCR source


def load_manual_ocr() -> dict[str, Parsed]:
    """Hand transcriptions for screenshots whose layout OCR cannot parse (scripts/data/manual_ocr.json)."""
    path = Path(__file__).parent / "data" / "manual_ocr.json"
    if not path.exists():
        return {}
    raw: dict[str, dict[str, object]] = json.loads(path.read_text("utf-8"))
    out: dict[str, Parsed] = {}
    for key, e in raw.items():
        options = [str(o) for o in e["options"]]  # type: ignore[union-attr]
        if not e.get("question") or len(options) < 2:
            raise ValueError(f"manual_ocr.json: {key} needs a question and at least 2 options")
        answer = e.get("key")
        out[key] = Parsed(
            str(e["question"]), options, int(e.get("choose", 1)),  # type: ignore[arg-type]
            int(e["number"]) if e.get("number") else None,  # type: ignore[arg-type]
            frozenset(str(a) for a in answer) if answer else None,  # type: ignore[union-attr]
        )
    return out


def parse_ocr(lines: list[dict[str, object]]) -> Parsed | None:
    texts: list[str] = []
    choose = 1
    number: int | None = None
    key: frozenset[str] | None = None
    # The text column starts where the option letters are; text far right of it is watermark noise.
    marker_lefts = sorted(int(str(r.get("left", 0))) for r in lines if OPTION_RE.match(clean(str(r["text"]))))
    body_left = marker_lefts[len(marker_lefts) // 2] if len(marker_lefts) >= 2 else None
    kept: list[dict[str, object]] = []
    for raw in lines:
        t = clean(str(raw["text"]))
        if not t or is_noise(t):
            continue
        if body_left is not None and int(str(raw.get("left", 0))) - body_left > GHOST_OFFSET and not OPTION_RE.match(t):
            continue
        in_column = body_left is not None and abs(int(str(raw.get("left", 0))) - body_left) <= GHOST_OFFSET
        if unaccented(t) or (in_column and not OPTION_RE.match(t) and any(overlaps(raw, k) and echoes(t, k) for k in kept)):
            continue
        kept.append(raw)
        t = JUNK_PREFIX_RE.sub("", t)
        if not t:
            continue
        m = KEY_RE.match(t)
        if m:
            # "Đáp án: B", or the label overlapping an option line: "Đáp án: D. B. text" / "Đáp án B. text".
            rest = m.group(1).strip()
            only, then = KEY_ONLY_RE.match(rest), KEY_THEN_OPTION_RE.match(rest)
            if only:
                key = frozenset(c.upper() for c in only.group(1) if c.isalpha())
                continue
            if then:
                key = frozenset(then.group(1).upper())
                rest = then.group(2)
            t = rest
            if not t:
                continue
        m = CHOOSE_RE.search(t)
        if m:
            choose = int(m.group(1))
            continue
        m = QNUM_RE.match(t)
        if m and len(t) < 16:
            number = int(m.group(1))
            continue
        letters_only = [c for c in t if c.isalpha()]
        if len(t) > 15 and t.isascii() and sum(c.isupper() for c in letters_only) > 0.7 * len(letters_only):
            continue  # garbled exam title such as "VNRZUZ TAZO RC.900079 MUITIPIE UNOICE"
        if TITLE_RE.search(t) and len(t) < 60:
            m = re.search(r"question\s*:?\s*(\d{1,2})", t, re.I)
            if m:
                number = int(m.group(1))
            continue
        texts.append(t)
    # Watermark noise sits after the last option: short tokens without spaces.
    while texts and len(texts[-1]) < 12 and " " not in texts[-1] and not OPTION_RE.match(texts[-1]):
        texts.pop()
    texts = [re.sub(r"^[-•·*]\s+", "", t) for t in texts]
    texts = [t for i, t in enumerate(texts) if norm(t) not in {norm(x) for x in texts[:i]}]  # repeated lines
    question, options = split_options(texts)
    if not question or len(options) < 2:
        return None
    q = clean(" ".join(question))
    hint = HINT_PREFIX_RE.match(q)
    if hint:  # uploader wrote the answer in front of the question: "(A) ..." / "B) ..."
        key = key or frozenset(hint.group(1).upper())
        q = q[hint.end():]
    q = JUNK_TAIL_RE.sub("", q).strip()
    # "?" read as "7" or "2": "năm 19687", "bao nhiêu đợt2", "nào 7"
    q = re.sub(r"(\b(?:1[89]|20)\d\d)7$|(?<=[^\W\d_])[27]$|\s+[27]$", lambda m: (m.group(1) or "") + "?", q)
    return Parsed(q, options, choose, number, key)


# ---------------------------------------------------------------- typed thread text


BLOCK_RE = re.compile(
    r"(?m)^\s*(?:Question\s+(\d+)|(\d+)\.\s*(?=\(Choose)|Câu\s+(\d+)\s*[:.])",
)


def parse_text_thread(text: str) -> dict[int, Parsed]:
    text = text.replace("Nhấn để mở rộng...", "")
    out: dict[int, Parsed] = {}
    marks = list(BLOCK_RE.finditer(text))
    for i, m in enumerate(marks):
        num = int(next(g for g in m.groups() if g))
        body = text[m.end() : marks[i + 1].start() if i + 1 < len(marks) else len(text)]
        choose = 1
        cm = CHOOSE_RE.search(body)
        if cm:
            choose = int(cm.group(1))
            body = body[: cm.start()] + body[cm.end() :]
        lines = [clean(l) for l in body.splitlines()]
        lines = [l for l in lines if l and not re.match(r"^Đáp án\s*:?\s*$", l, re.I)]
        q, opts = split_options(lines)
        if q and len(opts) >= 2:
            out[num] = Parsed(clean(" ".join(q)), opts, choose, num)
    return out


# ---------------------------------------------------------------- comments → votes


def vote_of(body: str) -> frozenset[str] | None:
    b = nfc(body).strip()
    m = re.fullmatch(r"([a-dA-D](?:\s*[,&]?\s*[a-dA-D]){0,3})\s*[?.!]*", b)
    if m:
        letters = frozenset(c.upper() for c in m.group(1) if c.isalpha())
        return letters or None
    m = re.match(r"^([A-Da-d])[\.:]\s+\S", b)
    if m:
        return frozenset(m.group(1).upper())
    m = re.match(r"^([A-D])\s+(?:mới|nha|nhé|chứ|mà)\b", b)
    if m:
        return frozenset(m.group(1))
    m = re.search(r"(?:câu này là|phải là|chọn|đáp án là|đáp án)\s+([A-D])\b", b)
    if m:
        return frozenset(m.group(1))
    return None


def media_number(title: str) -> int | None:
    m = re.search(r"_(\d{1,3})\.webp", title, re.I)
    return int(m.group(1)) if m else None


# ---------------------------------------------------------------- exams


def exam_meta(title: str) -> tuple[str, str]:
    """'VNR202 - SU26 - FE - C2' -> ('su26-fe-c2', 'SU26 FE C2')."""
    parts = [p.strip() for p in title.split("-")][1:]
    code = " ".join(parts)
    return re.sub(r"[^a-z0-9]+", "-", code.lower()).strip("-"), code


def exam_sort_key(code: str) -> tuple[int, int, str]:
    m = re.match(r"(SP|SU|FA)(\d\d)", code)
    if not m:
        return (0, 0, code)
    return (-int(m.group(2)), -TERM_ORDER[m.group(1)], code)


def save_image(src: Path, exam: str, number: int) -> str:
    dest = PUBLIC_Q / exam / f"{number:02d}.webp"
    # Re-encode when the source is newer, so a re-downloaded screenshot never leaves a stale copy.
    if not dest.exists() or dest.stat().st_mtime < src.stat().st_mtime:
        dest.parent.mkdir(parents=True, exist_ok=True)
        img = Image.open(src).convert("RGB")
        if img.width > 1400:
            img = img.resize((1400, round(img.height * 1400 / img.width)), Image.LANCZOS)
        img.save(dest, "WEBP", quality=68, method=6)
    return f"q/{exam}/{number:02d}.webp"


def load_fuexam(ocr: dict[str, list[dict[str, object]]]) -> tuple[list[Item], list[dict[str, object]]]:
    threads = json.loads((FUEXAM / "threads.json").read_text("utf-8"))
    texts = {t["href"]: t["text"] for t in json.loads((FUEXAM / "thread_text.json").read_text("utf-8"))}
    manual = load_manual_ocr()
    items: list[Item] = []
    exams: list[dict[str, object]] = []
    for t in threads:
        href: str = t["href"]
        slug = href.rstrip("/").split("/")[-1]
        exam_id, code = exam_meta(t["title"])
        comments_file = FUEXAM / "comments" / f"{slug}.json"
        comments = json.loads(comments_file.read_text("utf-8")) if comments_file.exists() else {"items": []}
        votes_by_image: dict[int, Counter[frozenset[str]]] = defaultdict(Counter)
        for it in comments["items"]:
            n = media_number(it.get("mediaTitle") or "") or media_number(it.get("attachment") or "")
            if n is None:
                continue
            for c in it["comments"]:
                v = vote_of(c["body"])
                if v:
                    votes_by_image[n][v] += 1

        typed = parse_text_thread(texts.get(href, "")) if len(texts.get(href, "")) > 3000 else {}
        exam_items: list[Item] = []
        img_dir = FUEXAM / "img" / slug
        ocr_by_image: dict[int, Parsed] = {}
        unparsed: list[str] = []
        for p in sorted(img_dir.glob("*.webp")):
            key = p.relative_to(CACHE).as_posix()
            parsed = manual.get(key) or parse_ocr(ocr.get(key, []))
            if parsed:
                ocr_by_image[int(p.stem)] = parsed
            else:
                unparsed.append(p.stem)
        if unparsed and len(texts.get(href, "")) <= 3000:  # typed threads do not need OCR to parse
            print(f"  {slug}: {len(unparsed)} screenshot(s) without a parsable question: {', '.join(unparsed)}")

        if typed:
            # Comments hang on screenshots whose order differs from the typed list:
            # match each screenshot to a typed question by content.
            keys = list(typed)
            choices = [norm(typed[k].question + " " + " ".join(typed[k].options)) for k in keys]
            image_of: dict[int, int] = {}
            for n, parsed in ocr_by_image.items():
                hit = process.extractOne(norm(parsed.question + " " + " ".join(parsed.options)), choices, scorer=fuzz.token_set_ratio, score_cutoff=70)
                if hit:
                    image_of.setdefault(keys[hit[2]], n)
            for num, parsed in typed.items():
                n = image_of.get(num)
                image = save_image(img_dir / f"{n:02d}.webp", exam_id, num) if n else None
                exam_items.append(Item(exam_id, num, parsed, "text", image, votes_by_image.get(n, Counter()) if n else Counter()))
        else:
            used: set[int] = set()
            for n, parsed in sorted(ocr_by_image.items()):
                num = parsed.number if parsed.number and parsed.number not in used else n
                while num in used:
                    num += 100
                used.add(num)
                image = save_image(img_dir / f"{n:02d}.webp", exam_id, num)
                votes = Counter(votes_by_image.get(n, Counter()))
                if parsed.key:
                    votes[parsed.key] += SCREENSHOT_KEY_WEIGHT
                exam_items.append(Item(exam_id, num, parsed, "ocr", image, votes))
        if exam_items:
            items.extend(exam_items)
            exams.append({"id": exam_id, "code": code, "title": t["title"], "source": href, "count": len(exam_items)})
    return items, exams


def load_funnycode() -> tuple[list[Item], list[dict[str, object]]]:
    items: list[Item] = []
    exams: list[dict[str, object]] = []
    for f in sorted((CACHE / "raw").glob("set_*.json")):
        data = json.loads(f.read_text("utf-8"))
        title: str = data["set"]["title"]
        m = re.search(r"(SP|SU|FA)(\d\d).*?Đề\s*(\d+)", title)
        exam_id = f"{m.group(1).lower()}{m.group(2)}-de-{m.group(3)}" if m else f.stem
        code = f"{m.group(1)}{m.group(2)} Đề {m.group(3)}" if m else title
        for img in data["images"]:
            text = img.get("textContent") or ""
            qm = re.search(r"\*\*Câu\s+(\d+)\.\*\*\s*(.*)", text, re.S)
            if not qm:
                continue
            num = int(qm.group(1))
            body = re.sub(r"\*\*", "", qm.group(2))
            choose = 1
            cm = CHOOSE_RE.search(body)
            if cm:
                choose = int(cm.group(1))
                body = body[: cm.start()] + body[cm.end() :]
            lines = [clean(l) for l in body.splitlines() if clean(l)]
            q, opts = split_options(lines)
            if not q or len(opts) < 2:
                continue
            votes: Counter[frozenset[str]] = Counter()
            explanation = ""
            for c in img.get("comments", []):
                content: str = c.get("content") or ""
                am = re.search(rf"Câu\s*{num}\s*:\s*\*\*([A-F,\s]+)\*\*", content) or re.search(r"Đáp án:?\*\*\s*\*\*([A-F,\s]+)\*\*", content)
                if am:
                    letters = frozenset(ch for ch in am.group(1) if ch.isalpha())
                    votes[letters] += FROSTES_WEIGHT
                em = re.search(r"Giải thích:?\*\*\s*(.+)", content, re.S)
                if em:
                    explanation = clean(re.sub(r"[*_]", "", em.group(1)))
            items.append(Item(exam_id, num, Parsed(clean(" ".join(q)), opts, choose, num), "funnycode", None, votes, explanation))
        exams.append({"id": exam_id, "code": code, "title": title, "source": "funnycode.vn", "count": sum(1 for i in items if i.exam == exam_id)})
    return items, exams


# ---------------------------------------------------------------- dedup


def option_map(a: list[str], b: list[str]) -> dict[int, int] | None:
    """Map option index in b -> index in a when the option sets are the same."""
    if abs(len(a) - len(b)) > 0:
        return None
    na, nb = [norm(x) for x in a], [norm(x) for x in b]
    mapping: dict[int, int] = {}
    misses = 0
    for j, ob in enumerate(nb):
        scores = [(fuzz.ratio(oa, ob), i) for i, oa in enumerate(na) if i not in mapping.values()]
        if not scores:
            return None
        best, i = max(scores)
        if best < 72:
            misses += 1
            if misses > 1:
                return None
        mapping[j] = i
    return mapping if len(set(mapping.values())) == len(mapping) else None


KIND_RANK = {"text": 0, "funnycode": 1, "ocr": 2}


def cluster(items: list[Item]) -> list[list[tuple[Item, dict[int, int]]]]:
    qn = [norm(i.parsed.question) for i in items]
    scores = process.cdist(qn, qn, scorer=fuzz.ratio, score_cutoff=80, workers=-1)
    parent = list(range(len(items)))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a in range(len(items)):
        for b in range(a + 1, len(items)):
            if scores[a][b] and option_map(items[a].parsed.options, items[b].parsed.options) is not None:
                parent[find(b)] = find(a)
    groups: dict[int, list[Item]] = defaultdict(list)
    for i, it in enumerate(items):
        groups[find(i)].append(it)

    out: list[list[tuple[Item, dict[int, int]]]] = []
    for members in groups.values():
        canon = pick_canonical(members)
        aligned: list[tuple[Item, dict[int, int]]] = []
        for m in members:
            mp = option_map(canon.parsed.options, m.parsed.options)
            if mp is None:  # transitive merge that does not align directly: keep it on its own
                out.append([(m, {i: i for i in range(len(m.parsed.options))})])
                continue
            aligned.append((m, mp))
        aligned.sort(key=lambda x: x[0] is not canon)
        out.append(aligned)
    return out


def pick_canonical(members: list[Item]) -> Item:
    best_rank = min(KIND_RANK[m.kind] for m in members)
    pool = [m for m in members if KIND_RANK[m.kind] == best_rank]
    if len(pool) <= 2:
        return max(pool, key=lambda m: len(m.parsed.question))
    texts = [norm(m.parsed.question + " " + " ".join(m.parsed.options)) for m in pool]
    # Medoid: the OCR reading that agrees most with the other readings.
    best = max(range(len(pool)), key=lambda i: sum(fuzz.ratio(texts[i], t) for t in texts))
    return pool[best]


# ---------------------------------------------------------------- answers & chapters


def decide(group: list[tuple[Item, dict[int, int]]], n_options: int) -> dict[str, object]:
    letter_votes: Counter[str] = Counter()
    set_votes: Counter[frozenset[str]] = Counter()
    voters = 0
    for item, mp in group:
        for vote, count in item.votes.items():
            mapped = frozenset(LETTERS[mp[LETTERS.index(v)]] for v in vote if LETTERS.index(v) in mp)
            if not mapped:
                continue
            set_votes[mapped] += count
            voters += count
            for v in mapped:
                letter_votes[v] += count
    choose_counts = Counter(i.parsed.choose for i, _ in group)
    choose = choose_counts.most_common(1)[0][0]
    if choose == 1 and set_votes:
        sizes = Counter()
        for s, c in set_votes.items():
            sizes[len(s)] += c
        if sizes.most_common(1)[0][0] > 1:
            choose = sizes.most_common(1)[0][0]
    ranked = letter_votes.most_common()
    answer = sorted(l for l, _ in ranked[:choose])
    reasons: list[str] = []
    if voters == 0:
        reasons.append("no-votes")
    else:
        if len(ranked) > choose and ranked[choose - 1][1] == ranked[choose][1]:
            reasons.append("tie")
        top_share = (ranked[choose - 1][1] if len(ranked) >= choose else 0) / voters
        if voters < 2:
            reasons.append("single-vote")
        if top_share < 0.6:
            reasons.append(f"low-agreement:{top_share:.2f}")
    if len(answer) < choose:
        reasons.append("too-few-letters")
    return {
        "answer": answer,
        "choose": choose,
        "votes": dict(sorted(letter_votes.items())),
        "voters": voters,
        "uncertain": bool(reasons),
        "reasons": reasons,
    }


# Stages (see src/data/chapters.ts): 0 1920–1930, 1 1930–1945, 2 1945–1954, 3 1954–1975, 4 1975–nay.
CH_KEYWORDS: list[tuple[int, list[str]]] = [
    (0, ["nguyễn tất thành", "tìm đường cứu nước", "thanh niên", "cương lĩnh chính trị đầu tiên", "hội nghị thành lập đảng", "hợp nhất",
         "phan bội châu", "phan châu trinh", "khai thác thuộc địa", "tân việt", "quốc dân đảng", "yên bái", "an nam cộng sản",
         "đông dương cộng sản đảng", "đông dương cộng sản liên đoàn", "le paria", "bản án chế độ thực dân", "đường kách mệnh",
         "luận cương của lênin", "quốc tế cộng sản", "chính cương vắn tắt", "sách lược vắn tắt", "con chim có hai cánh"]),
    (1, ["luận cương chính trị", "xô viết", "nghệ tĩnh", "mặt trận dân chủ", "việt minh", "tổng khởi nghĩa", "cách mạng tháng tám",
         "trần phú", "lê hồng phong", "hà huy tập", "nguyễn văn cừ", "tân trào", "phát xít", "nhật", "chiến tranh thế giới thứ hai",
         "chiến tranh thế giới thứ ii", "chuyển hướng chỉ đạo chiến lược", "kháng nhật cứu nước", "khởi nghĩa từng phần", "tập dượt"]),
    (2, ["kháng chiến chống pháp", "chống thực dân pháp", "điện biên phủ", "giơnevơ", "giơ ne vơ", "geneva", "đại hội ii", "tạm ước",
         "hiệp định sơ bộ", "toàn quốc kháng chiến", "việt bắc", "biên giới", "nava", "giặc đói", "giặc dốt", "ngàn cân treo sợi tóc",
         "kháng chiến kiến quốc", "nam bộ kháng chiến", "đảng lao động việt nam", "chính cương", "kháng chiến nhất định thắng lợi"]),
    (3, ["mỹ", "chiến tranh đặc biệt", "chiến tranh cục bộ", "việt nam hóa", "đồng khởi", "mậu thân", "pari", "paris", "đại hội iii",
         "chiến dịch hồ chí minh", "mặt trận dân tộc giải phóng", "hai miền", "miền nam", "miền bắc", "nghị quyết 15", "trường sơn",
         "hiệp thương tổng tuyển cử", "chống mỹ"]),
    (4, ["đổi mới", "đại hội iv", "đại hội v", "đại hội vi", "đại hội vii", "đại hội viii", "đại hội ix", "đại hội x", "đại hội xi",
         "đại hội xii", "đại hội xiii", "công nghiệp hóa", "công nghiệp hoá", "hiện đại hóa", "hội nhập", "kinh tế thị trường", "wto",
         "asean", "apec", "bao cấp", "khoán", "tây nam", "biên giới phía bắc", "cương lĩnh xây dựng đất nước", "quá độ lên chủ nghĩa xã hội",
         "hệ thống chính trị", "kinh tế tư nhân", "kinh tế tri thức", "ngoại giao", "đối tác", "nhiều thành phần", "nước cộng hòa xã hội chủ nghĩa"]),
]


def stage_of_year(year: int, month: int, text: str) -> int:
    if year < 1930 or (year == 1930 and month in (1, 2)) or (year == 1930 and "thành lập đảng" in text):
        return 0
    if year < 1945 or (year == 1945 and (month == 0 or month <= 8 or (month == 9 and "2 9" in text))):
        return 1
    if year < 1954 or (year == 1954 and (month == 0 or month <= 7)):
        return 2
    if year < 1975 or (year == 1975 and (month == 0 or month <= 4)):
        return 3
    return 4


def guess_chapter(question: str, options: list[str], answer: list[str]) -> int:
    q = norm(question)
    ans_text = norm(" ".join(options[LETTERS.index(a)] for a in answer if LETTERS.index(a) < len(options)))
    full = q + " " + ans_text
    scores: Counter[int] = Counter()
    # Years in the question are the strongest signal; the answer's years help for "khi nào?" questions.
    for text, weight in ((q, 3), (ans_text, 2)):
        for m in re.finditer(r"(?:(\d{1,2}) )?(18[5-9]\d|19\d\d|20[0-4]\d)\b", text):
            month = int(m.group(1)) if m.group(1) and int(m.group(1)) <= 12 else 0
            scores[stage_of_year(int(m.group(2)), month, text)] += weight
    for ch, words in CH_KEYWORDS:
        for w in words:
            if re.search(rf"(?<!\w){re.escape(w)}(?!\w)", full):
                scores[ch] += 2 if w in q else 1
    # "After the August Revolution / after 1945 / after 1975" points to the next stage.
    if re.search(r"sau (khi )?(cách mạng tháng tám|cách mạng tháng 8|cách mạng tháng tám năm 1945|năm 1945)", q):
        scores[2] += 6
    if re.search(r"sau (khi )?(năm 1975|đại thắng mùa xuân|thống nhất đất nước)", q):
        scores[4] += 6
    if re.search(r"sau (khi )?(hiệp định giơnevơ|hiệp định giơ ne vơ|năm 1954)", q):
        scores[3] += 6
    if not scores:
        return 4 if "chủ nghĩa xã hội" in full else 1
    return scores.most_common(1)[0][0]


# ---------------------------------------------------------------- main


def stable_id(parsed: Parsed, taken: set[str]) -> str:
    """Content hash so answer/chapter overrides survive rebuilds."""
    basis = norm(parsed.question) + "|" + "|".join(sorted(norm(o) for o in parsed.options))
    digest = hashlib.sha1(basis.encode("utf-8")).hexdigest()
    for n in range(7, len(digest)):
        qid = "q" + digest[:n]
        if qid not in taken:
            return qid
    raise RuntimeError("hash collision")


def main() -> None:
    ocr = json.loads((CACHE / "ocr_raw.json").read_text("utf-8")) if (CACHE / "ocr_raw.json").exists() else {}
    fx_items, fx_exams = load_fuexam(ocr)
    fc_items, fc_exams = load_funnycode()
    items = fx_items + fc_items
    groups = cluster(items)

    questions: list[dict[str, object]] = []
    questions_ids: set[str] = set()
    key_of: dict[int, str] = {}
    for group in groups:
        canon = group[0][0]
        decision = decide(group, len(canon.parsed.options))
        answer = decision["answer"]
        assert isinstance(answer, list)
        qid = stable_id(canon.parsed, set(questions_ids))
        questions_ids.add(qid)
        for item, _mp in group:
            key_of[id(item)] = qid
        questions.append(
            {
                "id": qid,
                "question": canon.parsed.question,
                "options": canon.parsed.options,
                **decision,
                "chapter": guess_chapter(canon.parsed.question, canon.parsed.options, answer),
                "explanation": next((i.explanation for i, _ in group if i.explanation), ""),
                "sources": [
                    {"exam": i.exam, "number": i.number, "image": i.image, "kind": i.kind, "optionMap": {LETTERS[k]: LETTERS[v] for k, v in mp.items()}}
                    for i, mp in group
                ],
            }
        )

    exams = fx_exams + fc_exams
    for e in exams:
        own = sorted((i for i in items if i.exam == e["id"]), key=lambda i: i.number)
        e["questionIds"] = list(dict.fromkeys(key_of[id(i)] for i in own))
    exams.sort(key=lambda e: exam_sort_key(str(e["code"])))

    OUT.write_text(json.dumps({"questions": questions, "exams": exams}, ensure_ascii=False, indent=1), "utf-8")
    unc = sum(1 for q in questions if q["uncertain"])
    print(f"items={len(items)} unique={len(questions)} uncertain={unc} exams={len(exams)}")
    for e in exams:
        print(f"  {e['code']}: {len(e['questionIds'])} ({e['count']} parsed)")
    print("chapters:", dict(sorted(Counter(q["chapter"] for q in questions).items())))


if __name__ == "__main__":
    main()

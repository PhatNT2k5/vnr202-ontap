# Spec: Web ôn thi trắc nghiệm (template từ HCM202 Ôn Thi)

> Spec tổng quát, đã tách khỏi môn HCM202. Dùng làm đầu vào cho một dự án mới: thay **môn học**, **dữ liệu** và **theme**, giữ nguyên engine.
> Các chỗ cần điền khi bắt đầu dự án mới được đánh dấu `<<...>>`.

---

## 0. Thông số dự án mới (điền trước khi code)

| Mục | Giá trị |
|---|---|
| Mã môn / tên app | `<<SUBJECT_CODE>>` / `<<App name>>` |
| Prefix localStorage | `<<subject>>:` (vd `mln111:progress:v1`) |
| Nguồn câu hỏi | `<<ảnh chụp đề FE / file CSV / PDF / Quizlet…>>` |
| Danh sách chủ đề (chương) | `<<I. …, II. …>>` |
| Bộ câu bổ sung (tương đương "Đề của thầy") | `<<có / không, nguồn>>` |
| Trang đặc thù môn (tương đương "Mốc thời gian") | `<<Mốc thời gian / Công thức / Thuật ngữ / Không có>>` |
| Ẩn dụ tiến độ (tương đương "Đảo 3D") | `<<thành phố, vườn, tên lửa, bản đồ…>>` |
| Theme | `<<bảng màu, font, phong cách>>` |
| Deploy | Vercel (mặc định) |

---

## 1. Mục tiêu

- Ôn trắc nghiệm từ ngân hàng câu gộp từ nhiều đề cũ, **không trùng câu**.
- Biết đúng/sai ngay và có **giải thích vì sao đúng và vì sao từng phương án sai thì sai**.
- Có thi thử hẹn giờ giống thi thật.
- Thấy tiến độ thật (điểm thành thạo, huy hiệu, chủ đề yếu) để biết nên ôn gì tiếp.
- Chạy **offline**, cài thành app (PWA), đồng bộ giữa các máy **không cần tài khoản**.

Không làm: tài khoản người dùng, backend nặng, bảng xếp hạng, AI sinh câu hỏi lúc chạy.

---

## 2. Tech stack

| Lớp | Lựa chọn |
|---|---|
| UI | React 19 + Vite + TypeScript (strict, không `any`) |
| Style | Tailwind CSS v4 (`@tailwindcss/vite`), token qua CSS custom properties + `@theme` |
| State | Zustand (store vanilla + `useStore`), **không** dùng middleware `persist` mặc định |
| Animation | `motion` |
| Icon | `lucide-react` |
| Font | `@fontsource/*` tự host (chạy offline) |
| Visual tiến độ (tuỳ chọn) | `three` + `@react-three/fiber` + `@react-three/drei`, lazy chunk, có ảnh tĩnh fallback |
| PWA | `vite-plugin-pwa` (`registerType: 'prompt'`) |
| Sync | Vercel Function + Upstash Redis REST (gọi bằng `fetch`, không SDK) |
| Test | Vitest + Testing Library + jsdom |
| Lint | oxlint |
| Script dữ liệu | Python (OCR, xử lý) + `tsx` (migrate / verify) |

Routing: **hash routing** (`#/quiz?mode=...`) + `base: './'` → deploy tĩnh ở mọi đường dẫn, không cần rewrite.

---

## 3. Mô hình dữ liệu

```ts
type Letter = 'A' | 'B' | 'C' | 'D'

interface QuestionSource {
  exam: string        // mã đề gốc, vd "SP24 RE"
  number: number      // số thứ tự câu trong đề gốc
  image: string       // ảnh chụp gốc (tuỳ chọn)
  answer: string      // đáp án theo đề đó (chữ cái có thể khác giữa các đề)
}

interface Question {
  id: string
  exams: string[]                          // các đề chứa câu này
  question: string
  options: Partial<Record<Letter, string>> // hỗ trợ câu 3 lựa chọn
  answer: Letter[]                         // >1 phần tử = câu nhiều đáp án
  uncertain: boolean                       // đáp án chưa chắc
  note: string                             // ghi chú cho câu chưa chắc, chỉ hiện sau khi trả lời
  image: string
  sources: QuestionSource[]
  chapter: number                          // id chủ đề
}

interface Exam { id: string; code: string; questionIds: string[] }          // giữ đúng thứ tự đề gốc
interface ExtraSet { id: string; title: string; subtitle: string; questionIds: string[] } // bộ bổ sung
interface Chapter { id: number; roman: string; title: string; topics: string[] }
```

File dữ liệu (`src/data/`):

| File | Nội dung | Tải |
|---|---|---|
| `bank/main.json` | Ngân hàng câu chính | trong bundle |
| `bank/extra.json` | Câu + bộ bổ sung | trong bundle |
| `exams.json` | Danh sách đề, thứ tự câu | trong bundle |
| `explain/why.json` | `{ [id]: string }`: vì sao đáp án đúng là đúng | lazy |
| `explain/option-notes.json` | `{ [id]: { [letter]: string } }`: vì sao phương án sai là sai | lazy |
| `explain/tips.json` | Mẹo / bẫy thường gặp (tuỳ chọn) | lazy |
| `manifest.json` | Số lượng + SHA-256 từng câu (chuẩn hoá) | trong bundle |
| `catalog.ts` | Index: `QUESTION_BY_ID`, `EXAM_BY_ID`, `questionsOfChapter()`… | |

### 3.1 Quy tắc gộp câu trùng
- Hai câu được coi là trùng khi nội dung câu hỏi và **tập** phương án giống nhau (so sau chuẩn hoá: khoảng trắng, dấu câu, hoa thường), **kể cả khi thứ tự A/B/C/D khác nhau**.
- Khi gộp: giữ một thứ tự phương án chuẩn, ánh xạ lại đáp án của từng đề, lưu mỗi đề thành một `source`.
- Câu mà các đề cho đáp án khác nhau về **nội dung** → đánh dấu `uncertain` + `note`, không tự chọn.

---

## 4. Pipeline dữ liệu

Nguyên tắc: **không sửa dữ liệu bằng tay trong file JSON**. Mọi thay đổi đi qua script + file override.

```
nguồn (ảnh/CSV/PDF)
  → ocr_extract.py          trích văn bản (cache .cache/ocr_raw.json)
  → build_data.py           tách câu, phương án, đáp án; gộp trùng
  → classify_chapters.py    gán chủ đề (+ chapter_overrides.json)
  → overrides.json / question_fixes.json   sửa có kiểm soát
  → merge_option_notes.py   gộp giải thích soạn theo đợt (.cache/explain/*, .cache/option_notes/*)
  → check_explanations.py   báo câu / phương án còn thiếu giải thích
  → migrate-data.ts         ghi src/data/* + manifest
  → verify-data.ts          (chạy trong npm test) kiểm tra toàn vẹn
  → audit-answers.ts        báo cáo đáp án nghi sai → docs/data-audit.md (không tự sửa)
```

`verify-data.ts` phải kiểm:
1. Số đề, tổng lượt câu, số câu duy nhất, số câu mỗi chủ đề khớp manifest.
2. Không trùng id; mọi chữ đáp án trỏ vào phương án có thật; không có phương án rỗng.
3. Thứ tự `questionIds` của từng đề / bộ giữ nguyên.
4. Checksum từng câu khớp manifest (phát hiện sửa ngầm).

---

## 5. Màn hình và route

| Route | Màn | Nội dung chính |
|---|---|---|
| `#/` | Tổng quan | Điểm thành thạo + visual tiến độ, "Làm tiếp" bài dở, nút Thi thử, nút Cài app, huy hiệu, "Cần cải thiện" |
| `#/exams` | Đề thi | Lưới đề, tiến độ đúng/sai từng đề, thi thử từ một đề |
| `#/chapters` | Chủ đề | Danh sách chủ đề, điểm từng chủ đề, chia phần |
| `#/extra` | Bộ bổ sung | Từng bộ + "Trộn tất cả" (tuỳ môn) |
| `#/<special>` | Trang đặc thù môn | Vd Mốc thời gian: dòng sự kiện, ẩn năm/ẩn sự kiện, trắc nghiệm theo mốc (tuỳ môn) |
| `#/setup?mode=random` | Cấu hình trộn | N câu (10/20/30/50/100/tự nhập), lọc chủ đề, bỏ câu chưa chắc, báo số câu phù hợp |
| `#/setup?mode=mock` | Cấu hình thi thử | Nguồn (toàn ngân hàng / một đề, đảo thứ tự), số câu, số phút |
| `#/quiz?mode=…` | Làm bài + kết quả | Xem mục 6 |
| `#/stats` | Thống kê | Thẻ tổng, bảng theo đề, radar theo chủ đề, hoạt động 14 ngày, lịch sử, xoá dữ liệu, thẻ App & offline |
| `#/sync` | Đồng bộ | Tạo mã / nhập mã, trạng thái đồng bộ |

Tham số `#/quiz`: `mode`, `exam`, `chapter`, `part`, `n`, `ch` (danh sách chủ đề), `skip` (bỏ câu chưa chắc), `min`, `resume=1`.

URL không biết → chuyển về `#/`. Giữ các URL cũ khi đổi cấu trúc (app đã cài lưu shortcut cũ).

---

## 6. Engine làm bài

### 6.1 Chế độ (`QuizMode`)

| Mode | Danh sách câu | Chấm | Tiếp tục bài dở |
|---|---|---|---|
| `exam` | Đúng thứ tự đề | Ngay | Có |
| `chapter` | Câu của chủ đề | Ngay | Có |
| `extra` | Câu của bộ bổ sung | Ngay | Có |
| `random` | Lấy ngẫu nhiên N câu theo bộ lọc | Ngay | Không |
| `mock` | Ngẫu nhiên hoặc một đề đảo thứ tự | **Khi nộp** | Có (đồng hồ chạy theo giờ thật) |
| `wrong` | Danh sách câu sai hiện tại | Ngay | Có |
| `retry` | Câu sai của bài vừa xong | Ngay | Có |
| `<special>` | Bộ câu của trang đặc thù | Ngay | Có |

Bộ bổ sung **không lẫn** vào `random` / `mock`, nhưng câu sai ở đó vẫn vào danh sách `wrong`.

### 6.2 Học theo phần (parts + rounds)
- Đề / chủ đề / bộ dài hơn **20 câu** được chia thành các phần tối đa 20 câu (`parts.ts`).
- Trong một phần: hết lượt mà còn câu sai hoặc bỏ trống → **vòng mới** chỉ gồm các câu đó (đảo thứ tự), lặp tới khi đúng hết mới tính là hoàn thành (`rounds.ts`).
- **Điểm tính theo lần làm đầu** (`firstAnswers`), không theo vòng lặp.
- Nút chính của mỗi chủ đề / bộ dẫn tới **phần đầu tiên chưa hoàn thành**; vẫn có link làm cả bộ.
- `mock` không lặp vòng.

### 6.3 Tương tác trong câu
- Câu một đáp án: bấm là chấm. Câu nhiều đáp án: chọn đủ rồi bấm **Kiểm tra**.
- Sai → câu vào `wrong`; trả lời đúng sau đó → ra khỏi `wrong`.
- Câu `uncertain`: hiện nhãn cảnh báo; `note` chỉ hiện **sau khi trả lời**.
- **Giải thích** hiện sau khi trả lời. Khi sai, khung **"Vì sao sai?"** tự mở: nói phương án đã chọn sai ở đâu, rồi đáp án đúng và lý do.
- **Ảnh gốc**: dialog, mỗi đề chứa câu đó một tab.
- Lưới điều hướng câu (đã làm / đúng / sai / gắn cờ), gắn cờ để quay lại, kết thúc sớm.
- **Tự chuyển câu** sau khi đúng, bật/tắt được, độ trễ chọn trong `[500, 800, 1200, 2000, 3000, 5000]` ms (mặc định 1200).
- Phím tắt: `A–D` / `1–4` chọn, `Enter` kiểm tra / câu tiếp, `←` `→` chuyển câu, `I` ảnh gốc, `G` giải thích, `Esc` đóng dialog.

### 6.4 Thi thử
- Mặc định `<<60 câu / 60 phút>>` (theo format thi thật của môn).
- Đồng hồ đếm ngược theo `deadline` (epoch ms), chuyển đỏ khi còn dưới 5 phút, hết giờ tự nộp.
- Nộp bài phải xác nhận, báo số câu còn trống.
- Không hiện đúng/sai cho tới khi nộp.

### 6.5 Kết quả
- Số câu đúng, **điểm hệ 10**, %, số câu đã làm, thời gian, nhận xét theo mức điểm, thang điểm dọc có vạch "Đạt 50".
- Danh sách câu sai / bỏ trống kèm đáp án, giải thích, ảnh gốc.
- Nút: **Làm lại câu sai** (`retry`), **Làm lại**, về danh sách.
- Âm thanh kết thúc vui / bình thường / buồn theo điểm.

---

## 7. Tiến độ (localStorage)

Key `<<subject>>:progress:v1`, lưu **đúng object state** (không bọc `{state, version}`), để đổi phiên bản mà vẫn đọc được.

```ts
interface QuestionStat { attempts: number; correct: number; lastCorrect: boolean; lastAt: number }

interface SessionRecord {            // bài đã xong, mới nhất trước, tối đa 200
  id: string; mode: QuizMode; label: string
  examId?: string; chapter?: number; part?: number
  total: number; correct: number; answered: number; durationSec: number; finishedAt: number
}

interface SavedSession {             // bài đang làm, key theo mode + nguồn + part
  key: string; mode: QuizMode; label: string
  examId?: string; chapter?: number; part?: number
  questionIds: string[]; answers: Record<string, Letter[]>; index: number
  startedAt: number; deadline?: number; finished: boolean
  flagged?: string[]; round?: number; partIds?: string[]; firstAnswers?: Record<string, Letter[]>
}

interface ProgressState {
  stats: Record<string, QuestionStat>
  wrong: string[]                    // sai và chưa trả lời đúng lại
  sessions: SessionRecord[]
  active: Record<string, SavedSession>
  retry?: string[]                   // câu sai của bài vừa xong
  seenMilestones?: number[]          // animation "mở khoá" đã xem
}
```

Quy tắc tương thích: field mới luôn **tuỳ chọn**; field lạ thì giữ nguyên khi ghi lại. Có test dùng fixture tiến độ thật: tải → ghi → so khớp.

Key khác: `<<subject>>:theme` (`'light' | 'dark'`), `<<subject>>:sound` (`{ sfx: boolean }`), `<<subject>>:autonext`, `<<subject>>:sync`.

---

## 8. Điểm thành thạo và game hoá

### 8.1 Công thức (hiển thị cho người dùng qua nút "Cách tính điểm")
- Điểm một câu `m(q)` ∈ [0, 1]: chưa làm = 0; đã làm = `0,7 × [lần gần nhất đúng] + 0,3 × (đúng ÷ số lần làm)`.
- Điểm chủ đề = trung bình `m(q)` các câu của chủ đề × 100.
- Điểm thành thạo = trung bình `m(q)` **toàn ngân hàng chính** × 100 (câu chưa làm tính 0, nên điểm phản ánh cả độ phủ lẫn độ đúng).
- Chủ đề **hoàn thành** khi điểm ≥ 70. Mục tiêu tổng: 80.
- Bộ bổ sung có thanh tiến độ riêng, không cộng vào điểm thành thạo.

### 8.2 Visual tiến độ (`<<ẩn dụ của theme mới>>`)
- 5 cấp theo điểm thành thạo: 0–19 / 20–39 / 40–59 / 60–79 / 80–100.
- Mỗi chủ đề hoàn thành mở một phần cảnh riêng ở vị trí cố định; lần đầu thấy thì có animation mọc lên (đánh dấu `seenMilestones` để không lặp).
- Lazy-load, có ảnh tĩnh fallback, tôn trọng `prefers-reduced-motion`, dừng render khi tab ẩn.

### 8.3 Huy hiệu (tính từ dữ liệu thật, sáng khi đạt, mờ khi chưa, có tiến độ `current/target`)
- Phủ ½ ngân hàng · Phủ toàn bộ ngân hàng · Thuộc một đề (mọi câu của đề có lần gần nhất đúng) · Thi thử ≥ 8 điểm (bài ≥ 30 câu) · Sạch câu sai (từng có, giờ còn 0) · Học 3 ngày liên tiếp.

### 8.4 Cần cải thiện
- 2 chủ đề điểm thấp nhất (trong các chủ đề đã làm), tối đa 3 câu sai nhiều lần nhất (≥ 2 lần). Bấm vào là ôn ngay.

### 8.5 Dải thông báo (một thông báo, theo thứ tự ưu tiên)
Có bản cập nhật → bài thi thử đang dở → bài ôn đang dở → số câu sai chờ ôn → phần cảnh sắp mở ("còn 4 điểm nữa chủ đề III hoàn thành") → lời chào khi chưa làm gì.

---

## 9. Đồng bộ thiết bị (không tài khoản)

- Máy A bấm **Tạo mã** → mã 8 ký tự Crockford base32 (không có I, L, O, U), hiển thị `XXXX-XXXX`. Máy B nhập mã.
- Ai có mã đều đọc / ghi được. Mã hết hạn nếu một năm không đồng bộ (TTL 365 ngày, gia hạn mỗi lần ghi).
- Tự đồng bộ: khi làm xong câu (debounce), khi mở lại app, mỗi phút.

API (`api/sync.ts`, Vercel Function):

```
POST /api/sync   {data}                → 201 {code, rev, updatedAt}
GET  /api/sync?code=XXXXXXXX           → 200 {rev, updatedAt, data} | 404
PUT  /api/sync   {code, baseRev, data} → 200 {rev, updatedAt} | 409 {rev, updatedAt, data} | 404
```

- Ghi có điều kiện bằng `rev` (Lua script trên Redis: tạo nếu chưa có, cập nhật nếu `rev` khớp). Xung đột 409 → client gộp rồi PUT lại.
- Env: `KV_REST_API_URL` / `KV_REST_API_TOKEN` (hoặc `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`). Thiếu thì trang Đồng bộ báo "Máy chủ đồng bộ chưa được bật". `npm run dev` dùng kho trong bộ nhớ.
- **Gộp** (`mergeProgress`, không phụ thuộc thứ tự key):
  - `stats`: lấy bản có `lastAt` mới hơn (hoà thì lấy nhiều `attempts` hơn).
  - `wrong`: hợp hai bên, bỏ câu có lần gần nhất đúng.
  - `sessions`: hợp theo `id`, sắp theo `finishedAt`, cắt 200.
  - `active`: cùng key → bài bắt đầu sau thắng; cùng bài → bài đi xa hơn thắng (vòng, số câu đã trả lời, đã xong).
  - So JSON chuẩn hoá (sort key) để biết có thay đổi không.

---

## 10. PWA và offline

- Precache app shell, JS (ngân hàng câu nằm trong bundle), font, art.
- Ảnh gốc: CacheFirst khi xem (cache riêng, giới hạn số mục), kèm nút **"Tải toàn bộ ảnh gốc (~X MB)"** và đếm ảnh đã lưu ở trang Thống kê.
- `registerType: 'prompt'`: có bản mới → toast **Cập nhật**, **không tự reload khi đang làm bài**. Lần đầu xong → toast "Sẵn sàng offline".
- Nút **Cài app** (`beforeinstallprompt`) + hướng dẫn cài cho iPad (Safari) và Android.
- Shortcut trong manifest: Ôn câu sai, Thi thử, Thống kê.
- `vercel.json`: `sw.js` và manifest không cache.

---

## 11. Âm thanh, theme, khả năng truy cập

- **Âm thanh**: chiptune tự tổng hợp bằng Web Audio API (không file): đúng, sai, kết thúc vui / bình thường / buồn. Nút loa trên header.
- **Theme**: sáng / tối, mặc định theo hệ thống. Mọi màu chỉ định nghĩa trong `design/tokens.css` (`--canvas`, `--surface`, `--ink`, `--accent-from/to`, `--good`, `--bad`, `--warn`…), map sang Tailwind qua `@theme`. Visual 3D đọc cùng biến lúc chạy.
- **Test độ tương phản** mọi cặp chữ/nền trong `tokens.test.ts` (≥ 4.5:1 cho chữ thường).
- Link "Bỏ qua điều hướng", focus rõ, điều khiển được hoàn toàn bằng bàn phím, `prefers-reduced-motion`.
- Responsive: sidebar trên desktop, thanh dưới trên điện thoại.
- `PageBoundary` (error boundary) cho từng trang: một trang lỗi không làm hỏng cả app.

---

## 12. Cấu trúc thư mục

```
src/
  app/          App.tsx, nav.ts (route → mục điều hướng, redirect URL cũ), PageLayout, NoticeStrip, PageBoundary
  design/       tokens.css, index.css, fonts.css, components/ (Button, Card, Dialog, ProgressBar, RingBadge, ScoreScale, Breadcrumb…)
  data/         bank/, explain/, exams.json, manifest.json, catalog.ts, types.ts
  features/
    home/       HomePage, InsightsPanel, MasteryDialog
    exams/      chapters/   extra/   <special>/
    setup/      SetupPage (random, mock)
    quiz/       session, runner, grading, timer, parts, rounds, partProgress, autoNext, explanations, ResultView, SourceImageDialog
    progress/   store (zustand vanilla), mastery, achievements, coverage
    stats/      StatsPage, RadarChart, ActivityChart, ChapterBreakdown
    sync/       SyncPage, code, merge, sync
    visual/     (đảo / ẩn dụ tiến độ) lazy + fallback
    pwa/        pwa, useInstall, InstallGuide, OfflineCard
    sound/      sound.ts
    theme/      theme.ts
  lib/          router (hash), storage, random, cn, idle, numbers
api/            sync.ts (+ test)
scripts/        pipeline Python + migrate/verify/audit (.ts)
public/         q/<đề>/ (ảnh gốc), icon
docs/           data-audit.md
```

---

## 13. Test bắt buộc

- Dữ liệu: `verify-data` (mục 4).
- Engine: chấm điểm (một / nhiều đáp án), chia phần, vòng lặp, chọn phần tiếp theo, đồng hồ, tự chuyển câu.
- Tiến độ: đọc/ghi giữ nguyên field lạ, fixture tiến độ thật, công thức mastery, huy hiệu, streak.
- Sync: mã (sinh / kiểm), gộp (đối xứng, không mất dữ liệu), API (create / get / update / 409).
- UI: nav + redirect URL cũ, error boundary, tương phản token, layout thang điểm.

---

## 14. Thứ tự làm đề xuất

1. **Dữ liệu**: pipeline → `bank/*.json` + manifest + `verify-data` xanh. Xuất `data-audit.md` để duyệt câu nghi sai.
2. **Khung app**: router, layout, tokens theme mới, trang Tổng quan rỗng.
3. **Engine quiz**: exam / chapter / random / wrong, chấm ngay, giải thích, phím tắt, lưu bài dở.
4. **Thi thử + kết quả**.
5. **Tiến độ**: mastery, thống kê, huy hiệu, cần cải thiện, dải thông báo.
6. **Học theo phần** + vòng lặp.
7. **PWA** + offline ảnh.
8. **Sync**.
9. **Visual tiến độ** theo theme + âm thanh.
10. Bộ bổ sung, trang đặc thù môn.

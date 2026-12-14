# VNR202 Ôn Thi — Lịch sử Đảng Cộng sản Việt Nam

Web app ôn trắc nghiệm VNR202, xây theo `quiz-app-spec.md`. Giao diện là một hòn đảo voxel xanh: mỗi chương bạn nắm vững sẽ dựng thêm một công trình trên đảo.

- Ngân hàng câu hỏi gộp từ các đề FE trên fuexam.me (ảnh + bình luận đáp án) và hai bộ ôn tập FA25 trên funnycode.vn (dùng làm **Bộ bổ sung**).
- Câu trùng giữa các đề được gộp lại thành một câu (§3.1). Đáp án lấy theo bình chọn của mọi đề chứa câu đó, rồi đối chiếu với giáo trình 2021 cho các câu chưa thống nhất. Câu vẫn chưa chắc chắn được gắn nhãn trong app, và `docs/data-audit.md` ghi lại từng câu.
- Chế độ học: theo đề (chia phần 20 câu, câu sai lặp lại tới khi đúng), theo chương, trộn ngẫu nhiên, ôn câu sai, làm lại câu sai, thi thử có giờ (mặc định 60 câu / 60 phút), bộ bổ sung, trắc nghiệm theo mốc thời gian.
- Tiến độ lưu trong `localStorage` (`vnr202:progress:v1`). Đồng bộ giữa các máy bằng mã 8 ký tự, không cần tài khoản.
- Dùng được offline (PWA) và cài lên màn hình chính được.

> Nội dung đề thuộc về các nguồn gốc. Chỉ dùng app để tự học cá nhân, đừng chia sẻ link deploy công khai.

## Chạy

```powershell
npm install
npm run dev
```

| Lệnh | Việc |
|---|---|
| `npm run dev` | Dev server (có `/api/sync` chạy bộ nhớ tạm) |
| `npm run build` | Typecheck + build ra `dist/` |
| `npm test` | `verify-data` rồi Vitest |
| `npm run lint` | oxlint |
| `npm run data:migrate` | `.cache/bank.json` + overrides → `src/data/*` + manifest |
| `npm run data:verify` | Kiểm tra toàn vẹn dữ liệu |
| `npm run data:audit` | Ghi `docs/data-audit.md` |
| `npm run data:explain` | Gộp giải thích `scripts/data/explain/*.json` → `src/data/explain/*` |
| `python scripts/build_midterm.py` | Dựng bộ đề giữa kỳ từ `scripts/data/midterm.json` |

## Pipeline dữ liệu

Không sửa tay file JSON trong `src/data`. Muốn sửa gì thì sửa qua script hoặc `scripts/data/overrides.json`.

```
fuexam (ảnh + bình luận) ─┐
funnycode (text + đáp án) ┼─ scripts/build_bank.py ─ .cache/bank.json ─ migrate-data.ts ─ src/data/*
VietOCR (ocr_extract.py) ─┘                                         ↑
                                         scripts/data/overrides.json (đáp án đã đối chiếu, chặng, sửa chữ)
```

1. `scripts/ocr_extract.py exams` đọc ảnh đề bằng **VietOCR** (`vgg_transformer`): CRAFT tìm dòng chữ, VietOCR nhận dạng từng dòng. Kết quả cache ở `.cache/ocr_raw.json`. `ocr_extract.py textbook` OCR giáo trình PDF (trang scan bị xoay 90°) ra `.cache/textbook/`.
2. `scripts/build_bank.py` tách câu và phương án, đọc phiếu đáp án từ bình luận ("a", "B", "ab"…), gộp câu trùng (so mờ để chịu lỗi OCR, ánh xạ lại thứ tự A–D), bỏ phiếu, xếp câu vào 5 chặng lịch sử (theo năm và từ khóa), nén ảnh gốc vào `public/q/<đề>/<số>.webp`.
3. Câu chưa chắc đáp án (ít phiếu, phiếu chia đôi): tra giáo trình bằng `scripts/find_in_textbook.py` (in đoạn giáo trình khớp nhất và mức khớp từng phương án), rồi mới tìm nguồn uy tín trên mạng. Kết luận ghi vào `scripts/data/overrides.json` kèm nguồn (trang giáo trình hoặc URL). File này còn có:
   - `text`: sửa chữ OCR sai của câu hỏi/phương án (đối chiếu ảnh gốc);
   - `merge`: `{id trùng: id gốc}` cho các cặp câu trùng mà bước gộp tự động bỏ sót; nguồn của câu trùng được chuyển sang câu gốc, chữ cái đáp án dò lại theo nội dung phương án;
   - `exclude`: id câu bỏ hẳn.

   Ảnh có bố cục OCR không tách được câu (build in ra "screenshot(s) without a parsable question") thì chép tay vào `scripts/data/manual_ocr.json`, khóa là đường dẫn ảnh trong `.cache/` (`fuexam/img/<đề>/<số>.webp`), giá trị gồm `number`, `question`, `options`, `choose`, `key` (đáp án ghi trên ảnh).

   Id câu là mã băm nội dung, nên khi sửa `build_bank.py` làm đổi chữ thì id cũng đổi. Trước khi build lại hãy chép `.cache/bank.json` sang `.cache/bank.prev.json`, build xong chạy `python scripts/remap_overrides.py` để chuyển override sang id mới (dò theo đề + số câu, đổi chữ cái theo nội dung); script in ra những mục phải xem tay.
4. `npm run data:migrate` ghi `src/data/bank/main.json`, `bank/extra.json`, `exams.json`, `manifest.json` (checksum từng câu và thứ tự câu từng đề).
5. Giải thích nằm ở `scripts/data/explain/*.json`: mỗi câu có `why` (vì sao đúng), `notes` (vì sao từng phương án sai), `tip` (mẹo nhớ). Khóa là id câu, hoặc khóa `s###`/`o###` của file `skeleton_*.json` (khung đã cố định, không sinh lại); script tự khớp khóa này với id theo nội dung và đổi lại chữ cái nếu thứ tự phương án khác. `npm run data:explain` gộp lại và báo câu nào giải thích lệch với đáp án trong ngân hàng. Muốn sửa chữ một câu đã có giải thích theo khóa `o###`, dùng `python scripts/fix_text_by_key.py fixes.json`: script ghi override cho đúng id và cập nhật khung để giải thích vẫn khớp.
6. `npm test` chạy `verify-data` trước Vitest.

### Đề giữa kỳ (Progress test)

Mục **Giữa kỳ** (`#/midterm`) dùng dữ liệu riêng, không đi qua OCR. Câu hỏi được chép tay từ ảnh đề vào `scripts/data/midterm.json`, đáp án đối chiếu giáo trình 2021 (ghi số trang ở `src`), kèm `why`/`notes`/`tip`. Câu không có phương án khớp hẳn giáo trình thì gắn `uncertain` và ghi lý do vào `note`.

```powershell
python scripts/build_midterm.py --images ../PT   # ghi src/data/bank/midterm.json, ảnh public/q/pt*/, docs/midterm-answers.md
npm run data:explain                              # gộp giải thích vào app
```

Câu giữa kỳ không tính vào điểm thành thạo, nhưng câu sai vẫn vào danh sách “Ôn câu sai”.

Cần venv Python có torch, easyocr (chỉ dùng phần detector), vietocr, pypdf, rapidfuzz cho bước OCR và `build_bank.py`; các script `merge_explanations.py`, `remap_overrides.py`, `fix_text_by_key.py` chỉ dùng thư viện chuẩn. Bản dùng khi làm app nằm ở `.cache/ocr-venv/` (không commit).

## Đồng bộ thiết bị

`api/sync.ts` là một Vercel Function lưu tiến độ vào Upstash Redis qua REST, không cần SDK. Đặt biến môi trường trên Vercel, đừng ghi vào code:

```
KV_REST_API_URL=...      # hoặc UPSTASH_REDIS_REST_URL
KV_REST_API_TOKEN=...    # hoặc UPSTASH_REDIS_REST_TOKEN
```

Không có biến môi trường thì API trả 503 và app báo "Máy chủ đồng bộ chưa được bật". Mã tự hết hạn sau 365 ngày không dùng. Ghi đè dùng điều kiện theo `rev` (Lua `EVAL`); nếu xung đột thì client gộp hai bản rồi thử lại.

## Cấu trúc

```
src/
  app/          router, layout, nav, error boundary, dải thông báo
  design/       tokens.css (màu sáng/tối), fonts, component dùng chung
  data/         dữ liệu sinh ra + catalog, chương, mốc thời gian
  features/     home, exams, chapters, extra, timeline, setup, quiz, stats,
                progress, sync, pwa, sound, theme, visual (đảo 3D + bản tĩnh)
api/            Vercel Function /api/sync + store Upstash / bộ nhớ
scripts/        OCR, build bank, migrate, verify, audit
```

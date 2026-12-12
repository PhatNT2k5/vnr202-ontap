import { Dialog } from '../../design/components/Dialog'
import { CHAPTER_DONE, LEVEL_NAMES, MASTERY_GOAL } from '../progress/mastery'

export function MasteryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Cách tính điểm thành thạo">
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-ink">
        <p>
          Mỗi câu có điểm <strong>m(q)</strong> từ 0 đến 1:
        </p>
        <ul className="list-disc pl-5 text-ink-soft">
          <li>Chưa làm: m = 0.</li>
          <li>
            Đã làm: m = <strong>0,7</strong> × (lần gần nhất đúng ? 1 : 0) + <strong>0,3</strong> × (số lần đúng ÷ số lần làm).
          </li>
        </ul>
        <p>
          <strong>Điểm chặng</strong> = trung bình m(q) các câu trong chặng × 100. Chặng được tính là <strong>hoàn thành</strong> khi đạt từ {CHAPTER_DONE} điểm — lúc đó trên đảo mọc thêm một công trình.
        </p>
        <p>
          <strong>Điểm thành thạo</strong> = trung bình m(q) của <em>toàn bộ ngân hàng chính</em> × 100. Câu chưa làm tính 0, nên điểm phản ánh cả độ phủ lẫn độ chính xác. Mục tiêu: {MASTERY_GOAL} điểm.
        </p>
        <p className="text-ink-soft">Bộ bổ sung và trắc nghiệm mốc thời gian có tiến độ riêng, không cộng vào điểm thành thạo.</p>
        <div className="rounded-xl bg-surface-2 p-3">
          <p className="mb-1 font-semibold">5 cấp của hòn đảo</p>
          <ol className="grid grid-cols-1 gap-1 text-ink-soft sm:grid-cols-2">
            {LEVEL_NAMES.map((n, i) => (
              <li key={n}>
                {i * 20}–{i === 4 ? 100 : i * 20 + 19}: {n}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Dialog>
  )
}

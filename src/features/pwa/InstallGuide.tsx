import { Dialog } from '../../design/components/Dialog'

export function InstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Cài app lên máy">
      <div className="flex flex-col gap-4 text-sm leading-relaxed">
        <section>
          <h3 className="mb-1 font-bold">iPad / iPhone (Safari)</h3>
          <ol className="list-decimal pl-5 text-ink-soft">
            <li>Mở trang này bằng Safari.</li>
            <li>Bấm nút Chia sẻ (ô vuông có mũi tên lên).</li>
            <li>Chọn “Thêm vào MH chính”, rồi bấm “Thêm”.</li>
          </ol>
        </section>
        <section>
          <h3 className="mb-1 font-bold">Android (Chrome)</h3>
          <ol className="list-decimal pl-5 text-ink-soft">
            <li>Bấm menu ⋮ ở góc phải.</li>
            <li>Chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.</li>
          </ol>
        </section>
        <section>
          <h3 className="mb-1 font-bold">Máy tính (Chrome / Edge)</h3>
          <p className="text-ink-soft">Bấm biểu tượng cài đặt ở cuối thanh địa chỉ.</p>
        </section>
        <p className="rounded-lg bg-good-bg p-3 text-accent-ink">Sau khi cài, app chạy được cả khi không có mạng.</p>
      </div>
    </Dialog>
  )
}

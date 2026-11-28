import { useEffect, useId, useRef, type ReactNode } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, ClipboardList, LoaderCircle, X } from 'lucide-react'
import { isUiDemo, number } from './api'

const labels: Record<string, [string, string]> = {
  RUNNING: ['Đang chạy', 'blue'], SUCCESS: ['Thành công', 'green'], PARTIAL: ['Có lỗi một phần', 'amber'],
  FAILED: ['Thất bại', 'red'], INTERRUPTED: ['Gián đoạn', 'amber'], PENDING: ['Chờ gửi', 'blue'],
  SENDING: ['Đang gửi', 'blue'], SENT: ['Đã gửi', 'green'], UNCERTAIN: ['Cần đối soát', 'amber'],
  CANCELLED: ['Đã hủy', 'muted'],
  SIMULATED: ['Đã mô phỏng', 'blue'],
}
export function Status({ value }: { value: string }) {
  const [name, tone] = labels[isUiDemo && value === 'SENT' ? 'SIMULATED' : value] ?? [value, 'muted']
  return <span className={'badge ' + tone}><span className="badge-dot" />{name}</span>
}
export function Busy() {
  return <div className="empty" role="status"><LoaderCircle className="spin" size={22} />Đang tải dữ liệu…</div>
}
export function ErrorMessage({ message }: { message: string }) {
  return <div className="alert" role="alert"><AlertCircle size={17} />{message}</div>
}
export function Empty({ title, text }: { title: string; text?: string }) {
  return <div className="empty"><span className="empty-icon"><ClipboardList size={22} /></span><strong>{title}</strong>{text && <small>{text}</small>}</div>
}
export function Pagination({ page, total, size, change }: { page: number; total: number; size: number; change: (n: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size))
  return <div className="pagination"><span>{number(total)} kết quả</span><div>
    <button className="icon-button" aria-label="Trang trước" disabled={page <= 1} onClick={() => change(page - 1)}><ChevronLeft size={17} /></button>
    <span>Trang {page} / {pages}</span>
    <button className="icon-button" aria-label="Trang sau" disabled={page >= pages} onClick={() => change(page + 1)}><ChevronRight size={17} /></button>
  </div></div>
}
export function Modal({ title, children, onClose, drawer = false }: {
  title: string; children: ReactNode; onClose: () => void; drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const element = ref.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return <dialog ref={ref} aria-labelledby={id} className={drawer ? 'drawer' : ''} onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-head"><h2 id={id}>{title}</h2><button className="icon-button" aria-label="Đóng" onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>
}


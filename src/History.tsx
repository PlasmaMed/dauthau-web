import { useState } from 'react'
import { Eye } from 'lucide-react'
import { isUiDemo, number, time, type Notification, type Page, type Run, type SourceError } from './api'
import { Busy, Empty, ErrorMessage, Modal, Pagination, Status } from './components'
import { useData } from './useData'

export function History({ email, revision, smtp }: { email: boolean; revision: number; smtp?: boolean }) {
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<Run | Notification>()
  const resource = useData<Page<Run | Notification>>((email ? '/notifications' : '/runs') + '?page=' + page, revision, 10000)
  return <section className="panel"><div className="panel-head"><div>
    <h2>{email ? isUiDemo ? 'Lịch sử email mô phỏng' : 'Lịch sử gửi email' : 'Nhật ký thu thập'}</h2>
    <p>{email ? isUiDemo ? 'Thông báo chỉ được ghi ở đây. Hộp thư của người nhận sẽ không nhận được email từ bản thử.'
      : smtp === false ? 'SMTP đang tắt. Thông báo đủ điều kiện sẽ chờ trong hàng đợi.'
      : 'Trạng thái gửi theo từng gói thầu và người nhận.' : 'Số liệu và lỗi của từng lần quét nguồn.'}</p>
  </div></div>
    {resource.error ? <ErrorMessage message={resource.error} /> : !resource.data ? <Busy /> : <>
      {!resource.data.items.length ? <Empty title={email ? 'Chưa có email trong lịch sử' : 'Chưa có lần quét nào'} /> :
        <div className="table-scroll"><table><thead>{email ? <tr><th>Người nhận</th><th>Gói thầu</th><th>Cập nhật</th><th>Trạng thái</th><th>Chi tiết</th></tr>
          : <tr><th>Chu kỳ</th><th>Bắt đầu</th><th>Kết thúc</th><th>Đã đọc</th><th>Mới</th><th>Khớp</th><th>Trạng thái</th><th>Chi tiết</th></tr>}</thead>
          <tbody>{resource.data.items.map(item => 'id' in item ? <tr key={item.id}>
            <td><strong>#{item.id}</strong></td><td className="nowrap">{time(item.startedAt)}</td><td className="nowrap">{time(item.finishedAt)}</td>
            <td>{number(item.fetchedCount)}</td><td>{number(item.newCount)}</td><td>{number(item.matchedCount)}</td>
            <td><Status value={item.status} /></td><td><button className="icon-button" aria-label={'Xem chu kỳ ' + item.id} onClick={() => setDetail(item)}><Eye size={17} /></button></td>
          </tr> : <tr key={item.packageId + ':' + item.recipientEmail}>
            <td><strong>{item.recipientEmail}</strong></td><td>#{item.packageId}</td><td className="nowrap">{time(item.updatedAt)}</td>
            <td><Status value={item.status} /></td><td><button className="icon-button" aria-label="Xem thông báo" onClick={() => setDetail(item)}><Eye size={17} /></button></td>
          </tr>)}</tbody></table></div>}
      <Pagination page={page} total={resource.data.total} size={12} change={setPage} />
    </>}
    {detail && ('id' in detail
      ? <RunDetail run={detail} close={() => setDetail(undefined)} />
      : <Modal title="Chi tiết thông báo" onClose={() => setDetail(undefined)}><div className="dialog-body">
        <Status value={detail.status} /><dl className="details-grid"><div><dt>Người nhận</dt><dd>{detail.recipientEmail}</dd></div>
          <div><dt>Chu kỳ</dt><dd>#{detail.runId}</dd></div><div><dt>Cập nhật</dt><dd>{time(detail.updatedAt)}</dd></div></dl>
        {detail.digestId && <p>Mã digest <code>{detail.digestId}</code></p>}
        {detail.errorMessage && <ErrorMessage message={detail.errorMessage} />}
      </div></Modal>)}
  </section>
}
function RunDetail({ run, close }: { run: Run; close: () => void }) {
  const resource = useData<SourceError[]>('/runs/' + run.id + '/errors')
  return <Modal title={'Chu kỳ #' + run.id} onClose={close} drawer><div className="dialog-body">
    <Status value={run.status} />
    <dl className="details-grid"><div><dt>Bắt đầu</dt><dd>{time(run.startedAt)}</dd></div><div><dt>Kết thúc</dt><dd>{time(run.finishedAt)}</dd></div>
      <div><dt>Bản ghi đã đọc</dt><dd>{run.fetchedCount}</dd></div><div><dt>Phiên bản mới</dt><dd>{run.newCount}</dd></div>
      <div><dt>Phiên bản khớp</dt><dd>{run.matchedCount}</dd></div></dl>
    {run.errorMessage && <ErrorMessage message={run.errorMessage} />}
    {resource.error ? <ErrorMessage message={resource.error} /> : resource.data?.map(error => <details key={error.id}>
      <summary>{error.error}</summary><pre>{error.rawPayload}</pre></details>)}
  </div></Modal>
}


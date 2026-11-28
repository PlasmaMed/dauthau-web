import { ArrowRight, ExternalLink, FileText, Search, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { number, scopeNames, time, type MatchedTender, type Page } from './api'
import { Busy, Empty, ErrorMessage, Modal, Pagination } from './components'
import { useData } from './useData'

export function TenderTable({ items, open }: { items: MatchedTender[]; open: (row: MatchedTender) => void }) {
  if (!items.length) return <Empty title="Chưa có gói thầu phù hợp" text="Kết quả sẽ xuất hiện khi một gói thầu đạt điểm ngưỡng." />
  return <div className="table-scroll"><table className="tender-table"><thead><tr><th>Gói thầu / TBMT</th><th>Nhóm phù hợp</th><th className="published">Công bố</th><th>Điểm</th><th><span className="sr-only">Chi tiết</span></th></tr></thead>
    <tbody>{items.map(row => <tr key={row.packageId}>
      <td className="tender-name"><button className="text-button row-title" onClick={() => open(row)}>{row.tender.title}</button>
        <div className="cell-sub">{row.tender.noticeNumber && <span className="notice-code">{row.tender.noticeNumber}</span>}{row.tender.buyer && <span>{row.tender.buyer}</span>}</div></td>
      <td><span className="badge muted">{row.matches[0].groupName}</span>{row.matches.length > 1 && <small className="extra">+{row.matches.length - 1}</small>}</td>
      <td className="published nowrap">{time(row.tender.publishedAt)}</td>
      <td><span className="score">{number(row.matches[0].score)}</span></td>
      <td><button className="icon-button" aria-label={'Chi tiết ' + row.tender.externalId} onClick={() => open(row)}><ArrowRight size={17} /></button></td>
    </tr>)}</tbody></table></div>
}

export function TenderDetail({ item, close }: { item: MatchedTender; close: () => void }) {
  const t = item.tender
  return <Modal title="Chi tiết gói thầu" onClose={close} drawer>
    <div className="dialog-body">
      {t.noticeNumber && <span className="notice-code">Số TBMT · {t.noticeNumber}</span>}<h3 className="detail-title">{t.title}</h3>
      {t.buyer && <p className="muted-text">{t.buyer}</p>}
      <dl className="details-grid"><div><dt>Công bố</dt><dd>{time(t.publishedAt)}</dd></div><div><dt>Đóng thầu</dt><dd>{time(t.closesAt)}</dd></div>
        {t.version.length < 25 && <div><dt>Phiên bản</dt><dd>{t.version}</dd></div>}
        {t.planNumber && <div><dt>Mã KHLCNT</dt><dd>{t.planNumber}</dd></div>}
        {t.quotationRequestNumber && <div><dt>Mã yêu cầu báo giá</dt><dd>{t.quotationRequestNumber}</dd></div>}
        {t.investor && <div><dt>Chủ đầu tư</dt><dd>{t.investor}</dd></div>}
        {t.bidPrice && <div><dt>Giá gói thầu</dt><dd>{t.bidPrice} {t.currency}</dd></div>}
        {t.planBudget && <div><dt>Dự toán mua sắm</dt><dd>{Number.isFinite(Number(t.planBudget)) ? number(Number(t.planBudget)) : t.planBudget} {t.currency}</dd></div>}
        {t.projectName && <div><dt>Tên dự án</dt><dd>{t.projectName}</dd></div>}
        {t.location && <div><dt>Địa điểm</dt><dd>{t.location}</dd></div>}</dl>
      {t.scope && <section className="detail-section"><h4>Phạm vi</h4><p>{t.scope}</p></section>}
      {t.description && <section className="detail-section"><h4>Mô tả</h4><p>{t.description}</p></section>}
      <section className="detail-section"><h4><Sparkles size={17} />Lý do khớp</h4>
        {item.matches.map(match => <div className="evidence-group" key={match.groupId}>
          <div className="evidence-title"><strong>{match.groupName}</strong><span className="score">{number(match.score)} điểm</span></div>
          {match.evidence.map((e, i) => <div className="evidence" key={i}>
            <div><strong>{e.keyword}</strong><small>{scopeNames[e.scope]}{e.attachment ? ' · ' + e.attachment : ''}{e.page ? ' · Trang ' + e.page : ''}{e.method === 'OCR' ? ' · OCR' : ''}</small></div>
            <blockquote>{e.snippet}</blockquote>
          </div>)}
        </div>)}
      </section>
      {!!t.attachments.length && <section className="detail-section"><h4><FileText size={16} />Hồ sơ đính kèm</h4>
        {t.attachments.map(file => <div className="file-line" key={file.url}>{file.url.startsWith('https://')
          ? <a href={file.url} target="_blank" rel="noreferrer">{file.name} <ExternalLink size={14} /></a> : file.name}</div>)}</section>}
      {t.detailUrl && <a className="button primary" href={t.detailUrl} rel="noreferrer" target="_blank">Xem trên cổng nguồn <ExternalLink size={15} /></a>}
    </div>
  </Modal>
}

export function Tenders({ open, code, openInitialDetail }: { open: (item: MatchedTender) => void; code: string; openInitialDetail: boolean }) {
  const [search, setSearch] = useState(code)
  const [query, setQuery] = useState(code)
  const [page, setPage] = useState(1)
  const path = '/matches?' + new URLSearchParams({ q: query, page: String(page) })
  const resource = useData<Page<MatchedTender>>(path)
  const initialDetailOpened = useRef(false)
  useEffect(() => {
    if (!openInitialDetail || initialDetailOpened.current) return
    const found = resource.data?.items.find(item => item.tender.externalId === code)
    if (found) {
      initialDetailOpened.current = true
      open(found)
    }
  }, [resource.data, openInitialDetail, code, open])
  return <section className="panel">
    <div className="panel-head"><h2>Kết quả đối soát</h2>
      <form className="search" onSubmit={e => { e.preventDefault(); setPage(1); setQuery(search.trim()) }}>
        <Search size={17} /><input aria-label="Tìm gói thầu" placeholder="Tên gói, mã TBMT, KHLCNT hoặc báo giá" value={search} onChange={e => {
          setSearch(e.target.value); if (!e.target.value) { setQuery(''); setPage(1) }
        }} /><button className="button small" type="submit">Tìm</button>
      </form></div>
    {resource.error ? <ErrorMessage message={resource.error} /> : !resource.data ? <Busy /> : <>
      {query && resource.data.items.length === 0 ? <Empty title="Không tìm thấy gói thầu" text={'Từ khóa tìm kiếm “' + query + '”'} />
        : <TenderTable items={resource.data.items} open={open} />}
      <Pagination page={page} total={resource.data.total} size={12} change={setPage} />
    </>}
  </section>
}


import { Activity, ArrowRight, Clock3, Database, FileCheck2, FilePlus2, FileStack, Mail, Radar, Radio, Timer, TrendingUp } from 'lucide-react'
import { hour, number, time, type Dashboard, type MatchedTender, type Page } from './api'
import { Busy, Empty, ErrorMessage, Status } from './components'
import { TenderTable } from './Tenders'
import { useData } from './useData'

export function Overview({ dashboard, open, go, revision, isAdmin }: {
  dashboard: Dashboard; open: (m: MatchedTender) => void; go: (p: 'tenders' | 'runs') => void; revision: number; isAdmin: boolean
}) {
  const { counts, runs } = dashboard
  const list = useData<Page<MatchedTender>>('/matches?pageSize=5', revision, 15000)
  const recent = runs.slice(0, 8).reverse()
  const maximum = Math.max(4, ...recent.map(r => Math.max(r.newCount, r.matchedCount)))
  const ceiling = Math.ceil(maximum / 4) * 4
  const latest = runs[0]
  const scheduled = dashboard.scheduledPollingEnabled ?? dashboard.pollingEnabled
  const cards = [
    { label: 'Gói thầu đã thu thập', value: counts.totalPackages, note: 'Tổng số gói thầu', icon: FileStack, color: 'blue' },
    { label: 'Gói mới hôm nay', value: counts.todayPackages, note: 'Tính từ 00:00 · UTC+7', icon: FilePlus2, color: 'purple' },
    { label: 'Gói thầu phù hợp', value: counts.matchedPackages, note: counts.activeGroups + ' nhóm đang bật', icon: FileCheck2, color: 'green' },
    { label: dashboard.sourceMode === 'UiDemo' ? 'Thông báo mô phỏng' : 'Thông báo đã gửi',
      value: counts.sentNotifications, note: counts.activeRecipients + ' người nhận đang bật', icon: Mail, color: 'orange' },
  ]
  return <>
    <div className="metrics">{cards.map(card => <article className="metric panel" key={card.label}>
      <div className="metric-label"><span className={'metric-icon ' + card.color}><card.icon size={19} strokeWidth={1.9} /></span><span>{card.label}</span></div>
      <strong>{number(card.value)}</strong><small>{card.note}</small>
    </article>)}</div>
    <div className="overview-grid">
      <section className="panel chart-panel"><div className="panel-head"><div><h2><TrendingUp size={19} /> Hoạt động thu thập</h2>
        <p>So sánh phiên bản mới và kết quả khớp theo chu kỳ</p></div>
        <div className="chart-legend"><span><i />Phiên bản mới</span><span><i />Phù hợp</span></div></div>
        {recent.length ? <>
          <div className="chart">
            <div className="chart-scale">{[4, 3, 2, 1, 0].map(step => <span key={step}>{number((step * ceiling) / 4)}</span>)}</div>
            <div className="chart-area">
              <div className="chart-lines">{[0, 1, 2, 3, 4].map(line => <i key={line} />)}</div>
              <div className="bar-chart">{recent.map(run => <div className="bar-column" key={run.id}
                title={time(run.startedAt) + ' · ' + run.newCount + ' phiên bản mới · ' + run.matchedCount + ' phù hợp'}>
                <div className="bar-pair"><i style={{ height: (100 * run.newCount / ceiling) + '%' }} />
                  <i style={{ height: (100 * run.matchedCount / ceiling) + '%' }} /></div>
                <span>{hour(run.startedAt)}</span></div>)}</div>
            </div>
          </div>
          <p className="sr-only">{recent.map(r => time(r.startedAt) + ', ' + r.newCount + ' phiên bản mới, ' + r.matchedCount + ' phù hợp').join('; ')}</p>
        </> : <Empty title="Chưa có chu kỳ thu thập" text="Biểu đồ sẽ cập nhật sau lần quét đầu tiên." />}
      </section>
      <section className="panel monitor"><div className="panel-head"><div><h2><Radar size={19} /> Vận hành</h2><p>Trạng thái theo dõi nguồn</p></div></div>
        <div className="monitor-body">
          <div><span><Radio size={16} />Nguồn dữ liệu</span><strong>{dashboard.sourceMode === 'UiDemo' ? 'Dữ liệu mẫu' : dashboard.sourceMode === 'Demo' ? 'Dữ liệu demo' : dashboard.sourceMode === 'HttpJson' ? 'API nguồn' : dashboard.sourceMode === 'EgpUnifiedFile' ? 'Tệp dữ liệu e-GP' : dashboard.sourceMode === 'Disabled' ? 'Đang tắt' : dashboard.sourceMode}</strong></div>
          <div><span><Timer size={16} />Chu kỳ quét</span><strong>{dashboard.sourceMode === 'UiDemo' ? 'Quét thủ công' : scheduled ? number(dashboard.intervalSeconds / 60) + ' phút' : dashboard.pollingEnabled ? 'Chỉ quét thủ công' : 'Đang tắt'}</strong></div>
          <div><span><Clock3 size={16} />Lần quét gần nhất</span><strong>{time(latest?.startedAt)}</strong></div>
          <div><span><Activity size={16} />Trạng thái lần quét</span>{latest ? <Status value={latest.status} /> : <strong>Chưa quét</strong>}</div>
          <div><span><Database size={16} />Phiên bản chờ xử lý</span><strong>{number(counts.pendingPackages)}</strong></div>
        </div>{isAdmin && <div className="monitor-footer"><button className="text-button link" onClick={() => go('runs')}>Xem lịch sử quét <ArrowRight size={15} /></button></div>}
      </section>
    </div>
    <section className="panel recent"><div className="panel-head"><div><h2>Gói thầu phù hợp gần đây</h2>
      <p>Những gói thầu đã đạt ngưỡng theo các nhóm từ khóa.</p></div>
      <button className="button" onClick={() => go('tenders')}>Xem tất cả <ArrowRight size={15} /></button></div>
      {list.error ? <ErrorMessage message={list.error} /> : list.data ? <TenderTable items={list.data.items} open={open} /> : <Busy />}
    </section>
  </>
}


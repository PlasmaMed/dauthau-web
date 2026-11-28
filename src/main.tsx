import { useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Activity, ArrowRight, CheckCircle2, ChevronRight, FileSearch, LayoutDashboard, LogOut, Mail, Menu,
  RadioTower, RefreshCw, Settings2, Tags, Users, X } from 'lucide-react'
import { api, isUiDemo, RequestError, type Dashboard, type MatchedTender } from './api'
import { Busy, ErrorMessage } from './components'
import { Configuration } from './Configuration'
import { EmailSettings } from './EmailSettings'
import { History } from './History'
import { Overview } from './Overview'
import { TenderDetail, Tenders } from './Tenders'
import { useData } from './useData'
import './styles.css'

const views = {
  overview: { name: 'Tổng quan', description: 'Theo dõi gói thầu mới, kết quả khớp từ khóa và trạng thái thu thập.', icon: LayoutDashboard },
  tenders: { name: 'Gói thầu phù hợp', description: 'Tra cứu gói thầu đã đạt ngưỡng và xem đoạn trích từ hồ sơ.', icon: FileSearch },
  keywords: { name: 'Bộ từ khóa', description: 'Cấu hình nhóm, điều kiện khớp và trọng số theo phạm vi tìm kiếm.', icon: Tags },
  recipients: { name: 'Người nhận email', description: 'Quản lý các địa chỉ nhận email tổng hợp.', icon: Users },
  'email-settings': { name: 'Cấu hình email', description: 'Thiết lập SMTP, kiểm tra kết nối và quản lý tài khoản Phòng Đấu thầu.', icon: Settings2 },
  runs: { name: 'Lịch sử quét', description: 'Theo dõi chu kỳ thu thập và kiểm tra lỗi nguồn hoặc hồ sơ.', icon: Activity },
  notifications: { name: 'Thông báo email', description: 'Đối soát việc gửi email theo gói thầu và người nhận.', icon: Mail },
}
type View = keyof typeof views
type Session = { username: string; isAdmin: boolean }
const sections: { label?: string; views: View[] }[] = [
  { views: ['overview', 'tenders'] }, { label: 'CẤU HÌNH', views: ['keywords', 'recipients', 'email-settings'] },
  { label: 'VẬN HÀNH', views: ['runs', 'notifications'] },
]
function currentRoute() {
  const [name, query] = window.location.hash.slice(1).split('?', 2)
  const view: View = Object.hasOwn(views, name) ? name as View : 'overview'
  const params = new URLSearchParams(query)
  return { view, code: params.get('code') ?? '', openDetail: params.get('detail') === '1' }
}

function Brand() {
  return <div className="brand"><span className="brand-icon"><RadioTower size={23} strokeWidth={2} /></span>
    <span><strong>Theo dõi đấu thầu</strong><small>Plasma Việt Nam</small></span></div>
}

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try { onLogin(await api<Session>('/login', 'POST', Object.fromEntries(data))) }
    catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }
  if (isUiDemo) return <main className="login-screen"><div className="login-card panel"><Brand /><h1>Bản thử giao diện</h1>
    <p>Thao tác với dữ liệu mẫu được lưu trong trình duyệt này.</p>
    {error && <ErrorMessage message={error} />}
    <form onSubmit={submit}><button className="button primary" disabled={busy}>Mở bản thử <ArrowRight size={17} /></button></form>
  </div></main>
  return <main className="login-screen"><div className="login-card panel"><Brand /><h1>Đăng nhập</h1>
    <p>Truy cập hệ thống giám sát gói thầu của Phòng Thầu.</p>
    <form onSubmit={submit} className="form-layout">
      <label>Tên đăng nhập<input required name="username" autoComplete="username" /></label>
      <label>Mật khẩu<input required name="password" type="password" autoComplete="current-password" /></label>
      {error && <ErrorMessage message={error} />}
      <button className="button primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'} <ArrowRight size={17} /></button>
    </form></div></main>
}

function Shell({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [{ view: requestedView, code, openDetail }, setRoute] = useState(currentRoute)
  const view = session.isAdmin || requestedView === 'overview' || requestedView === 'tenders' ? requestedView : 'overview'
  const [menu, setMenu] = useState(false)
  const [detail, setDetail] = useState<MatchedTender>()
  const [toast, setToast] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [requesting, setRequesting] = useState(false)
  const dashboard = useData<Dashboard>('/dashboard', revision, 12000)
  useEffect(() => {
    const change = () => { setRoute(currentRoute()); setDetail(undefined); setMenu(false) }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 4500)
    return () => window.clearTimeout(timer)
  }, [toast])
  const go = (next: View) => {
    if (view !== next || code) window.location.hash = next
    setMenu(false)
  }
  async function scan() {
    setError('')
    setRequesting(true)
    try {
      await api('/poll', 'POST')
      setToast(isUiDemo ? 'Đã quét dữ liệu mẫu theo bộ từ khóa hiện tại.' : 'Đã xếp lịch quét. Xem tiến độ trong Lịch sử quét.')
      if (isUiDemo) setRevision(value => value + 1)
      else window.setTimeout(() => setRevision(value => value + 1), 1000)
    } catch (err) { setError((err as Error).message) }
    finally { setRequesting(false) }
  }
  async function logout() {
    try { await api('/logout', 'POST'); onLogout() }
    catch (err) { setError((err as Error).message) }
  }
  const heading = views[view]
  const sourceOn = dashboard.data?.pollingEnabled && dashboard.data.sourceMode !== 'Disabled'
  const scheduled = dashboard.data?.scheduledPollingEnabled ?? sourceOn
  return <div className="app">
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault()
      document.getElementById('main-content')?.focus()
    }}>Đến nội dung chính</a>
    {menu && <button className="mobile-overlay" aria-label="Đóng menu" onClick={() => setMenu(false)} />}
    <aside className={'sidebar ' + (menu ? 'expanded' : '')} aria-label="Điều hướng chính">
      <Brand />
      <nav>{(session.isAdmin ? sections : sections.slice(0, 1)).map((section, i) => <div className="nav-section" key={i}>
        {section.label && <div className="nav-label">{section.label}</div>}
        {section.views.map(key => {
          const Icon = views[key].icon
          return <a href={'#' + key} key={key} aria-current={view === key ? 'page' : undefined} onClick={() => setMenu(false)}>
            <Icon size={18} strokeWidth={1.9} /><span>{views[key].name}</span>
          </a>
        })}
      </div>)}</nav>
      <div className="sidebar-footer"><span className={sourceOn ? 'live-dot' : 'off-dot'} />
        <div><strong>{isUiDemo ? 'Dữ liệu mẫu' : sourceOn ? scheduled ? 'Đang theo dõi' : 'Quét thủ công' : 'Chưa bật quét'}</strong>
          <small>{isUiDemo ? 'Quét thủ công trong trình duyệt' : sourceOn ? scheduled ? 'Worker thu thập tự động' : 'Chạy khi bấm Quét ngay' : 'Theo dõi trạng thái ở Tổng quan'}</small></div></div>
    </aside>
    <div className="workspace"><header className="topbar">
      <div className="breadcrumb"><button className="icon-button menu-button" aria-label="Mở menu" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Menu size={22} /></button>
        <span>Phòng Đấu thầu</span><ChevronRight size={14} /><strong>{heading.name}</strong></div>
      <div className="top-actions">{isUiDemo ? <span className="badge blue">Mô phỏng</span> : dashboard.data?.sourceMode === 'Demo' && <span className="badge blue">Dữ liệu demo</span>}
        <div className="identity"><span className="avatar" aria-hidden="true">{session.username.slice(0, 2).toUpperCase()}</span>
          <span><strong>{session.username}</strong><small>{session.isAdmin ? 'Quản trị viên' : 'Phòng Đấu thầu'}</small></span></div>
        <button className="icon-button" aria-label="Đăng xuất" title="Đăng xuất" onClick={() => void logout()}><LogOut size={18} /></button>
      </div>
    </header><main className="content" id="main-content" tabIndex={-1}>
      <div className={'page-head' + (view === 'overview' ? ' overview-head' : '')}>
        <div>{view === 'overview' && <p className="overview-date">{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())}</p>}
          <h1>{view === 'overview' ? 'Tổng quan đấu thầu' : heading.name}</h1><p>{isUiDemo && view === 'notifications' ? 'Email được mô phỏng trong trình duyệt.' : heading.description}</p></div>
        {session.isAdmin && (view === 'overview' || view === 'runs') && <button className="button primary" disabled={requesting || !sourceOn}
          title={dashboard.data && !sourceOn ? 'Cần bật nguồn dữ liệu và worker trên máy chủ' : undefined} onClick={() => void scan()}>
          <RefreshCw size={16} className={requesting ? 'spin' : ''} />Quét ngay</button>}</div>
      {error && <ErrorMessage message={error} />}
      {view === 'overview' && (dashboard.error ? <ErrorMessage message={dashboard.error} /> :
        dashboard.data ? <Overview dashboard={dashboard.data} open={setDetail} go={go} revision={revision} isAdmin={session.isAdmin} /> : <Busy />)}
      {view === 'tenders' && <Tenders key={code + openDetail} code={code} openInitialDetail={openDetail} open={setDetail} />}
      {(view === 'keywords' || view === 'recipients') && <Configuration key={view} recipientsOnly={view === 'recipients'} feedback={setToast} />}
      {view === 'email-settings' && <EmailSettings onSaved={() => setRevision(value => value + 1)} />}
      {(view === 'runs' || view === 'notifications') && <History key={view} email={view === 'notifications'} revision={revision} smtp={dashboard.data?.smtpEnabled} />}
    </main></div>
    {detail && <TenderDetail item={detail} close={() => setDetail(undefined)} />}
    {toast && <div className="toast" role="status"><CheckCircle2 size={19} />{toast}<button className="icon-button" aria-label="Đóng thông báo" onClick={() => setToast('')}><X size={15} /></button></div>}
  </div>
}

function App() {
  const [session, setSession] = useState<Session | null>()
  const [error, setError] = useState('')
  useEffect(() => {
    const endSession = () => setSession(null)
    window.addEventListener('dauthau:session-ended', endSession)
    api<Session>('/session').then(setSession).catch(err => {
      if (err instanceof RequestError && err.status === 401) setSession(null)
      else setError((err as Error).message)
    })
    return () => window.removeEventListener('dauthau:session-ended', endSession)
  }, [])
  if (error) return <main className="login-screen"><div className="login-card panel"><Brand /><ErrorMessage message={error} />
    <button className="button" onClick={() => window.location.reload()}>Tải lại</button></div></main>
  if (session === undefined) return <Busy />
  if (session === null) return <Login onLogin={setSession} />
  return <Shell session={session} onLogout={() => setSession(null)} />
}

createRoot(document.getElementById('root')!).render(<App />)


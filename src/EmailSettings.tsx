import { useState, type FormEvent } from 'react'
import { CircleCheck, KeyRound, Mail, PlugZap, Save, ShieldCheck } from 'lucide-react'
import { api, isUiDemo, type DepartmentAccount, type SmtpSettings } from './api'
import { Busy, ErrorMessage } from './components'
import { useData } from './useData'

export function EmailSettings({ onSaved }: { onSaved: () => void }) {
  const settings = useData<SmtpSettings>('/email-settings', 0)
  const account = useData<DepartmentAccount>('/department-account', 0)
  return <div className="email-layout">
    {settings.error ? <ErrorMessage message={settings.error} /> : settings.data
      ? <SmtpForm initial={settings.data} onSaved={onSaved} /> : <Busy />}
    <aside className="email-aside" aria-label="Quyền truy cập">
      {account.error ? <ErrorMessage message={account.error} /> : account.data
        ? <AccountForm initial={account.data} /> : <Busy />}
      <section className="panel settings-note">
        <ShieldCheck size={20} />
        <div><h2>Phạm vi gửi thư</h2><p>Bản tin chỉ gửi đến địa chỉ đang bật và được gán vào nhóm từ khóa phù hợp. Quản lý danh sách tại <a className="link" href="#recipients">Người nhận email</a>.</p></div>
      </section>
    </aside>
  </div>
}

function SmtpForm({ initial, onSaved }: { initial: SmtpSettings; onSaved: () => void }) {
  const [value, setValue] = useState(initial)
  const [secret, setSecret] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState<'save' | 'check'>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const microsoft = value.authMode === 'Microsoft365'
  function update(changes: Partial<SmtpSettings>) {
    setValue(current => ({ ...current, ...changes }))
    setDirty(true)
    setNotice('')
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('save')
    setError('')
    setNotice('')
    try {
      const saved = await api<SmtpSettings>('/email-settings', 'PUT', { ...value, secret: secret || undefined })
      setValue(saved)
      setSecret('')
      setDirty(false)
      setNotice('Đã lưu cấu hình. Worker sẽ dùng cấu hình này ở lần gửi tiếp theo.')
      onSaved()
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(undefined) }
  }
  async function check() {
    setBusy('check')
    setError('')
    setNotice('')
    try {
      await api('/email-settings/check', 'POST')
      setNotice(isUiDemo ? 'Đã mô phỏng kiểm tra kết nối.' :
        value.authMode === 'None' ? 'Kết nối SMTP thành công.' : 'Kết nối và xác thực SMTP thành công.')
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(undefined) }
  }
  return <form className="panel settings-panel" onSubmit={save}>
    <div className="settings-heading">
      <span className="settings-icon"><Mail size={22} /></span>
      <div><h2>Máy chủ gửi thư</h2><p>{value.saved ? 'Cấu hình lưu trên hệ thống' : 'Cấu hình mặc định của máy chủ'}</p></div>
    </div>
    <fieldset className="form-layout settings-fields" disabled={!!busy}>
      <label className="check settings-switch"><input type="checkbox" checked={value.enabled} onChange={e => update({ enabled: e.target.checked })} />
        <span><strong>Gửi bản tin tự động</strong><small>Gửi email tổng hợp sau khi xử lý gói thầu.</small></span>
      </label>
      <div className="form-grid">
        <label>Xác thực<select value={value.authMode} onChange={e => {
          const authMode = e.target.value as SmtpSettings['authMode']
          setSecret('')
          update(authMode === 'Microsoft365' ? { authMode, host: 'smtp.office365.com', port: 587, security: 'StartTls' } : { authMode })
        }}><option value="Microsoft365">Microsoft 365 (OAuth2)</option><option value="Password">Tài khoản SMTP</option><option value="None">Không xác thực</option></select></label>
        <label>Mã hóa<select value={value.security} disabled={microsoft} onChange={e => update({ security: e.target.value as SmtpSettings['security'] })}>
          <option value="StartTls">STARTTLS</option><option value="SslOnConnect">TLS ngay khi kết nối</option><option value="None">Không mã hóa</option>
        </select></label>
      </div>
      <div className="form-grid host-row">
        <label>Máy chủ SMTP<input required={value.enabled} maxLength={253} value={value.host} readOnly={microsoft}
          onChange={e => update({ host: e.target.value })} placeholder="smtp.example.com" /></label>
        <label>Cổng<input type="number" min={1} max={65535} required value={value.port || ''} readOnly={microsoft}
          onChange={e => update({ port: Number(e.target.value) })} /></label>
      </div>
      <label>Địa chỉ người gửi<input required={value.enabled} maxLength={320} value={value.from}
        onChange={e => update({ from: e.target.value })} placeholder="dauthau@example.com" /></label>
      {microsoft && <div className="form-grid">
        <label>Tenant ID<input required={value.enabled} maxLength={64} value={value.tenantId} onChange={e => update({ tenantId: e.target.value })} /></label>
        <label>Client ID<input required={value.enabled} maxLength={64} value={value.clientId} onChange={e => update({ clientId: e.target.value })} /></label>
      </div>}
      {value.authMode === 'Password' && <label>Tên đăng nhập SMTP<input required={value.enabled} maxLength={320}
        value={value.username} onChange={e => update({ username: e.target.value })} autoComplete="off" /></label>}
      {value.authMode !== 'None' && <label>{microsoft ? 'Client secret' : 'Mật khẩu SMTP'}
        <input type="password" value={secret} maxLength={4096} autoComplete="new-password"
          onChange={e => { setSecret(e.target.value); setDirty(true); setNotice('') }} />
        <small>{value.hasSecret ? 'Để trống để giữ bí mật hiện tại nếu thông tin kết nối không đổi.' : 'Bí mật được mã hóa khi lưu.'}</small>
      </label>}
      <label>Địa chỉ website trong bản tin<input type="url" maxLength={512} value={value.appBaseUrl}
        onChange={e => update({ appBaseUrl: e.target.value })} placeholder="https://dauthau.example.com" /></label>
    </fieldset>
    {error && <ErrorMessage message={error} />}
    {notice && <p className="settings-success" role="status"><CircleCheck size={17} />{notice}</p>}
    <div className="settings-actions">
      <button type="button" className="button" disabled={!!busy || dirty} onClick={() => void check()}>
        <PlugZap size={16} />{busy === 'check' ? 'Đang kiểm tra…' : 'Kiểm tra kết nối'}
      </button>
      <button className="button primary" disabled={!!busy || !dirty}><Save size={16} />{busy === 'save' ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
    </div>
  </form>
}

function AccountForm({ initial }: { initial: DepartmentAccount }) {
  const [active, setActive] = useState(initial.active)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (data.get('password') !== data.get('confirm')) {
      setError('Hai mật khẩu chưa khớp.')
      setNotice('')
      return
    }
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await api('/department-account', 'PUT', { password: data.get('password') })
      setActive(true)
      form.reset()
      setNotice(isUiDemo ? 'Đã mô phỏng đặt mật khẩu.' : 'Tài khoản đã kích hoạt với mật khẩu mới.')
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }
  return <form className="panel settings-panel" onSubmit={submit}>
    <div className="settings-heading">
      <span className="settings-icon"><KeyRound size={21} /></span>
      <div><h2>Tài khoản Phòng Đấu thầu</h2><p>Chỉ xem tổng quan và gói thầu phù hợp.</p></div>
    </div>
    <div className="settings-account"><code>{initial.username}</code><span className={'badge ' + (active ? 'green' : 'amber')}>
      {active ? 'Đã kích hoạt' : 'Chờ đặt mật khẩu'}</span></div>
    <fieldset className="form-layout settings-fields" disabled={busy}>
      <label>Mật khẩu mới<input required minLength={12} maxLength={128} name="password" type="password" autoComplete="new-password" />
        <small>Từ 12 ký tự. Đổi mật khẩu sẽ kết thúc các phiên cũ của tài khoản.</small></label>
      <label>Nhập lại mật khẩu<input required minLength={12} maxLength={128} name="confirm" type="password" autoComplete="new-password" /></label>
    </fieldset>
    {error && <ErrorMessage message={error} />}
    {notice && <p className="settings-success" role="status"><CircleCheck size={17} />{notice}</p>}
    <div className="settings-actions"><button className="button" disabled={busy}>{busy ? 'Đang lưu…' : active ? 'Đổi mật khẩu' : 'Kích hoạt tài khoản'}</button></div>
  </form>
}

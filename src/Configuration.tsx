import { useState, type FormEvent } from 'react'
import { FolderTree, Mail, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, modeNames, number, scopeNames, type Config, type Group, type Keyword, type Mode, type Recipient, type Scope } from './api'
import { Busy, Empty, ErrorMessage, Modal } from './components'
import { useData } from './useData'

type Entry = { kind: 'groups'; value: Group } | { kind: 'keywords'; value: Keyword } | { kind: 'recipients'; value: Recipient }
const scopes = Object.keys(scopeNames) as Scope[]
const groupTemplate: Group = { id: 0, name: '', minScore: 4, isActive: true,
  weights: { TITLE: 6, SCOPE: 5, DESCRIPTION: 2, PDF_CONTENT: 4 }, recipientIds: [] }
const recipientTemplate: Recipient = { id: 0, name: '', email: '', isActive: true }
const keywordTemplate: Keyword = { id: 0, groupId: 0, keywordText: '', matchMode: 'EXACT_PHRASE',
  requiredKeywords: [], excludeKeywords: [], searchScopes: ['TITLE', 'SCOPE', 'PDF_CONTENT'], weightScore: 1, isActive: true }
const phrases = (value: string) => value.split('\n').map(line => line.trim()).filter(Boolean)

export function Configuration({ recipientsOnly, feedback }: { recipientsOnly: boolean; feedback: (s: string) => void }) {
  const [revision, setRevision] = useState(0)
  const [entry, setEntry] = useState<Entry>()
  const [deleting, setDeleting] = useState<Entry>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [groupId, setGroupId] = useState(0)
  const [filter, setFilter] = useState('')
  const data = useData<Config>('/configuration', revision)

  async function commit(item: Entry, remove = false) {
    setError('')
    setSaving(true)
    try {
      const path = '/configuration/' + item.kind + (item.value.id ? '/' + item.value.id : '')
      await api(path, remove ? 'DELETE' : item.value.id ? 'PUT' : 'POST', remove ? undefined : item.value)
      if (remove && item.kind === 'groups' && groupId === item.value.id) setGroupId(0)
      setRevision(n => n + 1)
      setEntry(undefined)
      setDeleting(undefined)
      feedback(remove ? 'Đã xóa cấu hình.' : 'Đã lưu cấu hình.')
    } catch (err) { setError((err as Error).message) }
    finally { setSaving(false) }
  }
  const start = (item: Entry, remove = false) => {
    setError('')
    if (remove) setDeleting(item)
    else setEntry(item)
  }
  if (data.error) return <ErrorMessage message={data.error} />
  if (!data.data) return <section className="panel"><Busy /></section>
  const config = data.data
  const currentGroup = config.groups.find(g => g.id === groupId)
  const keywords = config.keywords.filter(k => (!currentGroup || k.groupId === groupId) &&
    k.keywordText.toLocaleLowerCase('vi').includes(filter.trim().toLocaleLowerCase('vi')))

  function actions(item: Entry) {
    const label = item.kind === 'keywords' ? item.value.keywordText : item.value.name
    return <div className="row-actions">
      <button disabled={saving} type="button" className={'toggle ' + (item.value.isActive ? 'on' : '')} role="switch"
        aria-checked={item.value.isActive} aria-label={'Kích hoạt ' + label} onClick={() =>
          void commit({ ...item, value: { ...item.value, isActive: !item.value.isActive } } as Entry)}><span /></button>
      <button disabled={saving} className="icon-button" title="Chỉnh sửa" aria-label={'Chỉnh sửa ' + label} onClick={() => start(item)}><Pencil size={16} /></button>
      <button disabled={saving} className="icon-button delete" title="Xóa" aria-label={'Xóa ' + label} onClick={() => start(item, true)}><Trash2 size={16} /></button>
    </div>
  }

  return <>
    {error && !entry && !deleting && <ErrorMessage message={error} />}
    {recipientsOnly ? <section className="panel"><div className="panel-head"><div><h2>Danh sách người nhận</h2>
      <p>Gán người nhận vào từng nhóm từ khóa để nhận email tổng hợp.</p></div>
      <button className="button primary" onClick={() => start({ kind: 'recipients', value: recipientTemplate })}><Plus size={17} />Thêm người nhận</button></div>
      {!config.recipients.length ? <Empty title="Chưa có người nhận" /> :
        <div className="table-scroll"><table><thead><tr><th>Tên</th><th>Địa chỉ email</th><th>Nhóm nhận tin</th><th>Thao tác</th></tr></thead><tbody>
          {config.recipients.map(recipient => <tr key={recipient.id}><td className="inline-name"><Mail size={16} /> {recipient.name}</td>
            <td>{recipient.email}</td><td>{config.groups.filter(g => g.recipientIds.includes(recipient.id)).map(g => g.name).join(', ') || '—'}</td>
            <td>{actions({ kind: 'recipients', value: recipient })}</td></tr>)}
        </tbody></table></div>}
    </section> : <div className="config-layout">
      <section className="panel group-panel"><div className="panel-head"><h2>Nhóm từ khóa</h2>
        <button className="icon-button add-group" title="Thêm nhóm" aria-label="Thêm nhóm" onClick={() => start({ kind: 'groups', value: groupTemplate })}><Plus size={19} /></button>
      </div><div className="group-list">
        <button className={'group-select ' + (!currentGroup ? 'selected' : '')} onClick={() => setGroupId(0)}><FolderTree size={16} />Tất cả nhóm<span>{config.keywords.length}</span></button>
        {config.groups.map(group => <button className={'group-select ' + (currentGroup?.id === group.id ? 'selected' : '')}
          key={group.id} onClick={() => setGroupId(group.id)}><FolderTree size={16} /><span className="group-name">{group.name}</span>
          <span>{config.keywords.filter(k => k.groupId === group.id).length}</span></button>)}
      </div>
      {currentGroup && <div className="group-meta"><dl><div><dt>Điểm tối thiểu</dt><dd>{number(currentGroup.minScore)}</dd></div>
        <div><dt>Người nhận</dt><dd>{currentGroup.recipientIds.length}</dd></div></dl>
        {actions({ kind: 'groups', value: currentGroup })}</div>}
      </section>
      <section className="panel"><div className="panel-head"><div><h2>{currentGroup?.name ?? 'Danh sách từ khóa'}</h2>
        <p>{number(keywords.length)} từ khóa</p></div>
        <button className="button primary" disabled={!config.groups.length} onClick={() => start({
          kind: 'keywords', value: { ...keywordTemplate, groupId: currentGroup?.id ?? config.groups[0].id },
        })}><Plus size={17} />Thêm từ khóa</button></div>
        {!!config.keywords.length && <div className="panel-controls"><div className="search"><Search size={17} />
          <input aria-label="Lọc từ khóa" placeholder="Tìm từ khóa…" value={filter} onChange={e => setFilter(e.target.value)} /></div></div>}
        {!keywords.length ? <Empty title={filter ? 'Không tìm thấy từ khóa' : 'Chưa có từ khóa'}
          text={config.groups.length ? 'Thêm từ khóa vào nhóm để bắt đầu đối soát.' : 'Tạo nhóm trước khi thêm từ khóa.'} /> :
          <div className="table-scroll"><table><thead><tr><th>Từ khóa</th>{!currentGroup && <th>Nhóm</th>}<th>Kiểu khớp</th><th>Trọng số</th><th>Thao tác</th></tr></thead><tbody>
            {keywords.map(keyword => <tr key={keyword.id}><td><strong>{keyword.keywordText}</strong>
              <div className="cell-sub"><span>{keyword.searchScopes.map(scope => scopeNames[scope]).join(' · ')}</span></div></td>
              {!currentGroup && <td>{config.groups.find(g => g.id === keyword.groupId)?.name ?? '—'}</td>}
              <td>{modeNames[keyword.matchMode]}</td><td>{number(keyword.weightScore)}</td>
              <td>{actions({ kind: 'keywords', value: keyword })}</td></tr>)}
          </tbody></table></div>}
      </section>
    </div>}
    {entry && <Editor entry={entry} config={config} saving={saving} error={error} close={() => { if (!saving) { setEntry(undefined); setError('') } }} save={commit} />}
    {deleting && <Modal title="Xác nhận xóa" onClose={() => { if (!saving) { setDeleting(undefined); setError('') } }}>
      <div className="dialog-body"><p>Xóa <strong>{deleting.kind === 'keywords' ? deleting.value.keywordText : deleting.value.name}</strong>?
        {deleting.kind === 'groups' && ' Các từ khóa thuộc nhóm này cũng sẽ bị xóa.'}</p>
        {error && <ErrorMessage message={error} />}
      </div><div className="dialog-actions"><button className="button" disabled={saving} onClick={() => { setDeleting(undefined); setError('') }}>Hủy</button>
        <button className="button danger" disabled={saving} onClick={() => void commit(deleting, true)}>{saving ? 'Đang xóa…' : 'Xóa'}</button></div>
    </Modal>}
  </>
}

function Editor({ entry, config, saving, error, close, save }: {
  entry: Entry; config: Config; saving: boolean; error: string; close: () => void; save: (item: Entry) => void
}) {
  const [draft, setDraft] = useState(entry)
  const noun = { groups: 'nhóm từ khóa', recipients: 'người nhận', keywords: 'từ khóa' }[draft.kind]
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save(draft) }

  return <Modal title={(draft.value.id ? 'Chỉnh sửa ' : 'Thêm ') + noun} onClose={close}>
    <form onSubmit={submit}>
      <div className="dialog-body form-layout">
        {draft.kind === 'groups' && <><label>Tên nhóm<input required maxLength={250} defaultValue={draft.value.name}
          onChange={e => setDraft({ ...draft, value: { ...draft.value, name: e.target.value } })} /></label>
          <label>Điểm tối thiểu<input type="number" required min="0.01" step="0.01" max="100000" value={draft.value.minScore || ''}
            onChange={e => setDraft({ ...draft, value: { ...draft.value, minScore: Number(e.target.value) } })} /></label>
          <fieldset><legend>Trọng số vùng dữ liệu</legend><div className="form-grid">{scopes.map(scope => <label key={scope}>{scopeNames[scope]}
            <input type="number" required min="0" step="0.01" max="1000" value={draft.value.weights[scope]}
              onChange={e => setDraft({ ...draft, value: { ...draft.value, weights: { ...draft.value.weights, [scope]: Number(e.target.value) } } })} />
          </label>)}</div></fieldset>
          <fieldset><legend>Người nhận email</legend><div className="check-list">{config.recipients.length ? config.recipients.map(r =>
            <label key={r.id}><input type="checkbox" checked={draft.value.recipientIds.includes(r.id)}
              onChange={e => setDraft({ ...draft, value: { ...draft.value, recipientIds: e.target.checked
                ? [...draft.value.recipientIds, r.id] : draft.value.recipientIds.filter(id => id !== r.id) } })} />{r.name} <small>{r.email}</small></label>) :
            <small>Thêm người nhận ở mục Người nhận email.</small>}</div></fieldset></>}
        {draft.kind === 'keywords' && <>
          <label>Từ khóa<input required maxLength={250} value={draft.value.keywordText}
            onChange={e => setDraft({ ...draft, value: { ...draft.value, keywordText: e.target.value } })} /></label>
          <div className="form-grid"><label>Nhóm<select value={draft.value.groupId} onChange={e => setDraft({ ...draft, value: { ...draft.value, groupId: Number(e.target.value) } })}>
            {config.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
            <label>Kiểu khớp<select value={draft.value.matchMode} onChange={e => setDraft({ ...draft, value: { ...draft.value, matchMode: e.target.value as Mode } })}>
              {Object.entries(modeNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
          <div className="form-grid"><label>Bắt buộc có (AND)<textarea placeholder="Một cụm từ mỗi dòng" defaultValue={draft.value.requiredKeywords.join('\n')}
            onChange={e => setDraft({ ...draft, value: { ...draft.value, requiredKeywords: phrases(e.target.value) } })} /></label>
            <label>Loại trừ (NOT)<textarea placeholder="Một cụm từ mỗi dòng" defaultValue={draft.value.excludeKeywords.join('\n')}
              onChange={e => setDraft({ ...draft, value: { ...draft.value, excludeKeywords: phrases(e.target.value) } })} /></label></div>
          <fieldset><legend>Vùng tìm từ khóa</legend><div className="check-list compact">{scopes.map(scope => <label key={scope}>
            <input type="checkbox" checked={draft.value.searchScopes.includes(scope)}
              onChange={e => setDraft({ ...draft, value: { ...draft.value, searchScopes: e.target.checked
                ? [...draft.value.searchScopes, scope] : draft.value.searchScopes.filter(s => s !== scope) } })} />{scopeNames[scope]}</label>)}</div></fieldset>
          <label>Trọng số từ khóa<input type="number" required step="0.01" min="0.01" max="1000" value={draft.value.weightScore || ''}
            onChange={e => setDraft({ ...draft, value: { ...draft.value, weightScore: Number(e.target.value) } })} /></label></>}
        {draft.kind === 'recipients' && <>
          <label>Tên người nhận<input required maxLength={250} value={draft.value.name}
            onChange={e => setDraft({ ...draft, value: { ...draft.value, name: e.target.value } })} /></label>
          <label>Địa chỉ email<input required type="email" maxLength={254} placeholder="name@company.vn" value={draft.value.email}
            onChange={e => setDraft({ ...draft, value: { ...draft.value, email: e.target.value } })} /></label></>}
        <label className="check"><input type="checkbox" checked={draft.value.isActive} onChange={e =>
          setDraft({ ...draft, value: { ...draft.value, isActive: e.target.checked } } as Entry)} />Đang bật</label>
        {error && <ErrorMessage message={error} />}
      </div>
      <div className="dialog-actions"><button className="button" type="button" onClick={close} disabled={saving}>Hủy</button>
        <button className="button primary" type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div>
    </form>
  </Modal>
}


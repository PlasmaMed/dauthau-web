import feed from './demo/feed.json?raw'
import { RequestError, type Config, type Dashboard, type Evidence, type Group, type Keyword, type Match,
  type MatchedTender, type Notification, type Recipient, type Run, type Scope, type SmtpSettings, type Tender } from './api'

const tenders = (JSON.parse(feed) as Tender[]).map(tender => ({ ...tender, attachments: tender.attachments ?? [] }))
const defaultScopes: Scope[] = ['TITLE', 'SCOPE', 'PDF_CONTENT']
const documents: Record<string, Pick<Evidence, 'attachment' | 'page' | 'method' | 'snippet'>> = {
  'DEMO-260002': { attachment: tenders[1].attachments[0].name, page: 2, method: 'OCR',
    snippet: 'Thiết bị y tế · Bảng danh mục và yêu cầu kỹ thuật · Cung cấp và bàn giao tại bệnh viện.' },
  'DEMO-260003': { attachment: tenders[2].attachments[0].name, page: 2, method: 'TEXT',
    snippet: 'Tieu chuan bao mat he thong va ha tang mang noi bo.' },
}
const storageKey = 'dauthau-ui-preview-v1'
const vietnamDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' })
const normalize = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const phrase = (text: string, words: string) => Boolean(words) && (' ' + text + ' ').includes(' ' + words + ' ')

interface DemoState {
  config: Config
  results: MatchedTender[]
  runs: Run[]
  notifications: Notification[]
  nextId: number
  smtp?: SmtpSettings
  departmentActive?: boolean
}

const defaultSmtp: SmtpSettings = { enabled: true, host: 'mail.example.test', port: 1025, security: 'None',
  authMode: 'None', from: 'dauthau@example.test', username: '', tenantId: '', clientId: '', appBaseUrl: '', hasSecret: false, saved: false }

function scan(current: DemoState) {
  const now = new Date().toISOString()
  const id = (current.runs[0]?.id ?? 0) + 1
  current.results = tenders.flatMap((tender, index) => {
    const document = documents[tender.externalId]
    const regions = [
      { scope: 'TITLE' as const, snippet: tender.title },
      { scope: 'SCOPE' as const, snippet: tender.scope ?? '' },
      { scope: 'DESCRIPTION' as const, snippet: tender.description ?? '' },
      ...(document ? [{ scope: 'PDF_CONTENT' as const, ...document }] : []),
    ].map(region => ({ region, text: normalize(region.snippet) }))
    const matches: Match[] = []
    for (const group of current.config.groups.filter(group => group.isActive)) {
      const evidence: Evidence[] = []
      for (const keyword of current.config.keywords.filter(keyword => keyword.groupId === group.id && keyword.isActive)) {
        const expression = normalize(keyword.keywordText)
        const hasPhrase = (value: string) => regions.some(({ text }) => phrase(text, normalize(value)))
        if (!expression || !keyword.requiredKeywords.every(hasPhrase) || keyword.excludeKeywords.some(hasPhrase)) continue
        for (const { region, text } of regions) {
          if (!keyword.searchScopes.includes(region.scope) || !group.weights[region.scope]) continue
          const terms = expression.split(' ')
          const hit = keyword.matchMode === 'ALL_TOKENS' ? terms.every(token => phrase(text, token))
            : keyword.matchMode === 'ANY_TOKEN' ? terms.some(token => phrase(text, token)) : phrase(text, expression)
          if (hit) evidence.push({ ...region, keyword: keyword.keywordText, score: group.weights[region.scope] * keyword.weightScore })
        }
      }
      const score = evidence.reduce((sum, item) => sum + item.score, 0)
      if (evidence.length && score >= group.minScore) matches.push({ groupId: group.id, groupName: group.name, score, evidence })
    }
    return matches.length ? [{ packageId: index + 1, versionId: index + 1, tender, matches: matches.sort((a, b) => b.score - a.score) }] : []
  })

  for (const person of current.config.recipients.filter(person => person.isActive && (current.smtp ?? defaultSmtp).enabled)) {
    const digestId = crypto.randomUUID()
    for (const result of current.results) {
      if (!result.matches.some(match => current.config.groups.find(group => group.id === match.groupId)?.recipientIds.includes(person.id))) continue
      if (current.notifications.some(item => item.packageId === result.packageId && item.recipientEmail === person.email)) continue
      current.notifications.unshift({ packageId: result.packageId, recipientEmail: person.email, runId: id, digestId, status: 'SENT', updatedAt: now })
    }
  }
  current.runs.unshift({ id, startedAt: now, finishedAt: now, fetchedCount: tenders.length, newCount: id === 1 ? tenders.length : 0,
    matchedCount: current.results.length, status: 'SUCCESS' })
}

function seed(): DemoState {
  const weights = { TITLE: 6, SCOPE: 5, DESCRIPTION: 2, PDF_CONTENT: 4 }
  const groups: Group[] = ['Công nghệ thông tin', 'Thiết bị y tế'].map((name, index) =>
    ({ id: index + 1, name, minScore: 4, weights, isActive: true, recipientIds: [1] }))
  const keywords: Keyword[] = ['máy chủ', 'bảo mật mạng', 'camera giám sát', 'thiết bị y tế'].map((keywordText, index) => ({
    id: index + 1, groupId: index === 3 ? 2 : 1, keywordText, matchMode: index === 1 ? 'ALL_TOKENS' : 'EXACT_PHRASE',
    requiredKeywords: index === 2 ? ['lắp đặt'] : [], excludeKeywords: index === 0 ? ['thanh lý'] : [],
    searchScopes: defaultScopes, weightScore: 1, isActive: true,
  }))
  const recipients: Recipient[] = [
    { id: 1, name: 'Phòng Đấu thầu', email: 'phongthau@example.test', isActive: true },
    { id: 2, name: 'Nhóm Kỹ thuật', email: 'kythuat@example.test', isActive: false },
  ]
  const current: DemoState = { config: { groups, keywords, recipients, revision: 1 }, results: [], runs: [], notifications: [], nextId: 5 }
  scan(current)
  return current
}

function restore(): DemoState {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return JSON.parse(saved) as DemoState
  } catch { /* A private browser can still run the demo in memory. */ }
  return seed()
}

const state = restore()
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)) }
  catch { /* The current session remains usable. */ }
}
save()
let loggedIn = true

function changeConfig(bucket: 'groups' | 'keywords' | 'recipients', method: string, id: number, value: unknown) {
  const table: (Keyword | Group | Recipient)[] = state.config[bucket]
  const index = table.findIndex(item => item.id === id)
  if (method !== 'POST' && index < 0) throw new RequestError('Không tìm thấy cấu hình.', 404)
  if (method === 'DELETE') {
    table.splice(index, 1)
    if (bucket === 'groups') state.config.keywords = state.config.keywords.filter(keyword => keyword.groupId !== id)
    if (bucket === 'recipients') for (const group of state.config.groups) group.recipientIds = group.recipientIds.filter(recipientId => recipientId !== id)
  } else {
    const entry = structuredClone(value) as Group | Keyword | Recipient
    if ('email' in entry) {
      entry.email = entry.email.trim().toLowerCase()
      if (state.config.recipients.some(person => person.id !== id && person.email === entry.email))
        throw new RequestError('Email đã tồn tại.', 409)
    }
    if ('weights' in entry && state.config.groups.some(group => group.id !== id && group.name === entry.name.trim()))
      throw new RequestError('Tên nhóm đã tồn tại.', 409)
    if ('searchScopes' in entry && (!entry.searchScopes.length || !normalize(entry.keywordText)))
      throw new RequestError('Nhập từ khóa và chọn ít nhất một vùng tìm.', 400)
    if ('name' in entry) {
      entry.name = entry.name.trim()
      if (!entry.name) throw new RequestError('Vui lòng nhập tên.', 400)
    }
    entry.id = method === 'POST' ? state.nextId++ : id
    if (method === 'POST') table.push(entry)
    else table[index] = entry
    id = entry.id
  }
  state.config.revision++
  save()
  return { id }
}

function route(path: string, method: string, value: unknown) {
  const url = new URL(path, window.location.origin)
  const endpoint = url.pathname
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('pageSize')) || 12))
  const paginate = <T,>(items: T[]) => ({ total: items.length, items: items.slice((page - 1) * limit, page * limit) })
  if (endpoint === '/login' && method === 'POST') loggedIn = true
  if (!loggedIn) throw new RequestError('Vui lòng mở lại bản demo.', 401)
  if (endpoint === '/session' || endpoint === '/login') return { username: 'Demo', isAdmin: true }
  if (endpoint === '/logout' && method === 'POST') { loggedIn = false; return }
  if (endpoint === '/poll' && method === 'POST') { scan(state); save(); return }
  if (endpoint === '/configuration') return state.config
  if (endpoint === '/email-settings') {
    if (method === 'PUT') {
      const { secret, ...settings } = value as SmtpSettings & { secret?: string }
      state.smtp = { ...settings, hasSecret: settings.authMode !== 'None' && (Boolean(secret) || settings.hasSecret), saved: true }
      save()
    }
    return state.smtp ?? defaultSmtp
  }
  if (endpoint === '/email-settings/check' && method === 'POST') return
  if (endpoint === '/department-account') {
    if (method === 'PUT') { state.departmentActive = true; save(); return }
    return { username: 'phongdauthau', active: Boolean(state.departmentActive) }
  }
  const configPath = /^\/configuration\/(groups|keywords|recipients)(?:\/(\d+))?$/.exec(endpoint)
  if (configPath) return changeConfig(configPath[1] as 'groups' | 'keywords' | 'recipients', method, Number(configPath[2]), value)
  if (endpoint === '/runs') return paginate(state.runs)
  if (/^\/runs\/\d+\/errors$/.test(endpoint)) return []
  if (endpoint === '/notifications') return paginate(state.notifications)
  if (endpoint === '/matches') {
    const search = normalize(url.searchParams.get('q') ?? '')
    return paginate(state.results.filter(({ tender }) => normalize([tender.title, tender.externalId, tender.noticeNumber,
      tender.planNumber, tender.quotationRequestNumber, tender.buyer].join(' ')).includes(search)))
  }
  if (endpoint === '/dashboard') {
    const dashboard: Dashboard = {
      counts: {
        totalPackages: tenders.length, todayPackages: vietnamDate.format(new Date(state.runs.at(-1)!.startedAt)) === vietnamDate.format(new Date()) ? tenders.length : 0,
        matchedPackages: state.results.length, sentNotifications: state.notifications.length, pendingPackages: 0,
        activeKeywords: state.config.keywords.filter(keyword => keyword.isActive).length,
        activeRecipients: state.config.recipients.filter(person => person.isActive).length,
        activeGroups: state.config.groups.filter(group => group.isActive).length,
      },
      runs: state.runs.slice(0, 12), sourceMode: 'UiDemo', pollingEnabled: true, intervalSeconds: 0, smtpEnabled: (state.smtp ?? defaultSmtp).enabled,
    }
    return dashboard
  }
  throw new RequestError('Không tìm thấy thao tác trong bản demo.', 404)
}

export function demoRequest<T>(path: string, method: string, value: unknown): T {
  return structuredClone(route(path, method, value)) as T
}


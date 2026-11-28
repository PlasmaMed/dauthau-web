export type Scope = 'TITLE' | 'SCOPE' | 'DESCRIPTION' | 'PDF_CONTENT'
export const scopeNames: Record<Scope, string> = {
  TITLE: 'Tên gói thầu', SCOPE: 'Phạm vi', DESCRIPTION: 'Mô tả', PDF_CONTENT: 'Nội dung PDF',
}
export type Mode = 'EXACT_PHRASE' | 'ALL_TOKENS' | 'ANY_TOKEN'
export const modeNames: Record<Mode, string> = {
  EXACT_PHRASE: 'Cụm từ chính xác', ALL_TOKENS: 'Tất cả các từ', ANY_TOKEN: 'Bất kỳ từ nào',
}
export type Recipient = { id: number; name: string; email: string; isActive: boolean }
export type Group = { id: number; name: string; minScore: number; weights: Record<Scope, number>; isActive: boolean; recipientIds: number[] }
export type Keyword = { id: number; groupId: number; keywordText: string; matchMode: Mode; requiredKeywords: string[];
  excludeKeywords: string[]; searchScopes: Scope[]; weightScore: number; isActive: boolean }
export type Config = { revision: number; groups: Group[]; keywords: Keyword[]; recipients: Recipient[] }
export type Evidence = { keyword: string; scope: Scope; attachment?: string; page?: number; snippet: string;
  method?: 'TEXT' | 'OCR'; score: number }
export type Match = { groupId: number; groupName: string; score: number; evidence: Evidence[] }
export type Tender = { externalId: string; version: string; title: string; buyer: string; scope: string; description: string;
  publishedAt?: string; closesAt?: string; detailUrl?: string; attachments: { name: string; url: string }[];
  noticeNumber?: string; planNumber?: string; quotationRequestNumber?: string;
  investor?: string; bidPrice?: string | number; planBudget?: string; currency?: string; projectName?: string; location?: string }
export type MatchedTender = { packageId: number; versionId: number; tender: Tender; matches: Match[] }
export type Run = { id: number; startedAt: string; finishedAt?: string; fetchedCount: number; newCount: number;
  matchedCount: number; status: 'RUNNING' | 'SUCCESS' | 'PARTIAL' | 'FAILED' | 'INTERRUPTED'; errorMessage?: string }
export type SourceError = { id: number; rawPayload: string; error: string }
export type Notification = { packageId: number; recipientEmail: string; runId: number; digestId?: string;
  status: 'PENDING' | 'SENDING' | 'SENT' | 'UNCERTAIN' | 'CANCELLED'; updatedAt: string; errorMessage?: string }
export type Dashboard = { counts: { totalPackages: number; todayPackages: number; matchedPackages: number;
  sentNotifications: number; pendingPackages: number; activeKeywords: number; activeRecipients: number; activeGroups: number };
  runs: Run[]; sourceMode: string; pollingEnabled: boolean; scheduledPollingEnabled?: boolean; intervalSeconds: number; smtpEnabled: boolean }
export type Page<T> = { total: number; items: T[] }
export type SmtpSettings = {
  enabled: boolean; host: string; port: number; security: 'StartTls' | 'SslOnConnect' | 'None';
  authMode: 'Microsoft365' | 'Password' | 'None'; from: string; username: string;
  tenantId: string; clientId: string; appBaseUrl: string; hasSecret: boolean; saved: boolean;
}
export type DepartmentAccount = { username: string; active: boolean }

export class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

export const isUiDemo = import.meta.env.MODE === 'ui-demo'

export async function api<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  if (isUiDemo) {
    const { demoRequest } = await import('./demoApi')
    signal?.throwIfAborted()
    return demoRequest<T>(path, method, body)
  }
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET') headers['X-DauThau-Request'] = '1'
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch('/api' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal })
  if (!response.ok) {
    if (response.status === 401 && path !== '/login' && path !== '/session')
      window.dispatchEvent(new Event('dauthau:session-ended'))
    const details = await response.json().catch(() => null)
    const message = details?.message ?? ({
      401: 'Vui lòng đăng nhập để tiếp tục.',
      403: 'Tài khoản này không có quyền thực hiện yêu cầu.',
      429: 'Có quá nhiều lần thử. Hãy đợi một phút rồi thử lại.',
    }[response.status as 401 | 403 | 429] ?? 'Không thể thực hiện yêu cầu. Vui lòng thử lại.')
    throw new RequestError(message, response.status)
  }
  if (response.status === 204 || response.status === 202) return undefined as T
  return response.json()
}

export const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
const clock = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
export const time = (value?: string) => value ? dateTime.format(new Date(value)) : '—'
export const hour = (value: string) => clock.format(new Date(value))


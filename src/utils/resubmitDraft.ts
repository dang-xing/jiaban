import type { ApplicationFormModel } from '@/config/applicationForms'
import { parseLocalDateTime } from '@/utils/dateTime'

const RESUBMIT_DRAFT_PREFIX = 'jiabandata:resubmit:'

function storageKey(key: string) {
  return `${RESUBMIT_DRAFT_PREFIX}${key}`
}

export function buildResubmitKey(templateCode: string, sourceId: string | number) {
  return `${templateCode || 'workflow'}:${sourceId || Date.now()}`
}

export interface ResubmitDraft {
  templateCode?: string
  sourceId?: string | number
  detail?: Record<string, unknown>
  formData?: Record<string, unknown>
}

export function saveResubmitDraft(key: string, payload: ResubmitDraft) {
  if (!key) return
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(payload || {}))
  } catch {
    // 存储不可用时静默失败，重新发起仍可进入空白表单。
  }
}

export function loadResubmitDraft(key: string): ResubmitDraft | null {
  if (!key) return null
  try {
    const raw = localStorage.getItem(storageKey(key))
    return raw ? (JSON.parse(raw) as ResubmitDraft) : null
  } catch {
    return null
  }
}

export function clearResubmitDraft(key: string) {
  if (!key) return
  localStorage.removeItem(storageKey(key))
}

function normalizeResubmitSource(source: Record<string, unknown> | undefined) {
  const normalized: Record<string, unknown> = { ...(source || {}) }
  const firstItem = Array.isArray((source as { items?: unknown[] })?.items)
    ? (source as { items: unknown[] }).items[0]
    : null
  if (firstItem && typeof firstItem === 'object') {
    Object.assign(normalized, firstItem)
  }
  if (normalized.itemAmount === undefined && normalized.totalAmount !== undefined) {
    normalized.itemAmount = normalized.totalAmount
  }
  return normalized
}

export function buildResubmitForm(
  initialForm: ApplicationFormModel,
  draft: ResubmitDraft | null,
): ApplicationFormModel {
  const form = JSON.parse(JSON.stringify(initialForm || {})) as ApplicationFormModel
  const source = normalizeResubmitSource(
    (draft?.formData || draft?.detail || {}) as Record<string, unknown>,
  )
  Object.keys(form).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(source, key)) return
    if (key === 'startDate' || key === 'endDate') {
      const time = parseLocalDateTime(source[key])
      if (time !== null) form[key] = time as never
      return
    }
    if (key === 'overtimeHours' || key === 'leaveDays') {
      const num = Number(source[key])
      if (!Number.isNaN(num)) form[key] = num as never
      return
    }
    form[key] = source[key] as never
  })
  delete (form as Record<string, unknown>).attachmentIds
  return form
}

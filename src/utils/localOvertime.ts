import type { UserInfo } from '@/api/auth'
import type { LocalOvertimeRecord } from '@/db/localOvertime'
import { calculateOvertimeHours } from './overtimeHours'

export interface LocalOvertimeMonthSummary {
  month: string
  totalHours: number
  count: number
  averageHours: number
}

export function getLocalOvertimeOwnerKey(userInfo: UserInfo | null) {
  if (userInfo?.id !== undefined && userInfo.id !== null) return `id:${userInfo.id}`
  if (userInfo?.username) return `username:${userInfo.username}`
  const name = userInfo?.realName || userInfo?.name
  return name ? `name:${name}` : 'current-user'
}

export function calculateLocalOvertimeHours(startAt: number | null, endAt: number | null) {
  return calculateOvertimeHours(startAt, endAt)
}

export function findOverlappingLocalOvertime(
  records: LocalOvertimeRecord[],
  startAt: number,
  endAt: number,
  excludeId?: number | null,
) {
  return records.find((record) => (
    record.id !== excludeId
    && startAt < record.endAt
    && endAt > record.startAt
  ))
}

export function buildLocalOvertimeMonthSummaries(records: LocalOvertimeRecord[]) {
  const summaries = new Map<string, LocalOvertimeMonthSummary>()
  records.forEach((record) => {
    const month = getLocalMonth(record.startAt)
    if (!month || !Number.isFinite(record.hours) || record.hours <= 0) return
    const current = summaries.get(month) || { month, totalHours: 0, count: 0, averageHours: 0 }
    current.totalHours = addHours(current.totalHours, record.hours)
    current.count += 1
    current.averageHours = Number((current.totalHours / current.count).toFixed(2))
    summaries.set(month, current)
  })
  return Array.from(summaries.values()).sort((a, b) => b.month.localeCompare(a.month))
}

export function getLocalMonth(value: number) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function formatLocalOvertimeDate(value: number) {
  const date = new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatLocalOvertimeTime(value: number) {
  const date = new Date(value)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatLocalOvertimeDateTime(value: number) {
  return `${formatLocalOvertimeDate(value)} ${formatLocalOvertimeTime(value)}`
}

function addHours(current: number, addition: number) {
  return Math.round((current + addition) * 10) / 10
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

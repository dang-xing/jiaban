import type { OvertimeListItem } from '@/api/overtime'
import { parseLocalDateTime } from '@/utils/dateTime'

export interface SystemOvertimeSubmission {
  record: OvertimeListItem
  count: number
}

export function getOvertimeTimeRangeKey(startDate: unknown, endDate: unknown) {
  const startAt = parseLocalDateTime(startDate)
  const endAt = parseLocalDateTime(endDate)
  if (startAt === null || endAt === null) return ''
  return `${startAt}:${endAt}`
}

export function buildSystemOvertimeSubmissionMap(records: OvertimeListItem[]) {
  const result = new Map<string, SystemOvertimeSubmission>()
  records.forEach((record) => {
    const key = getOvertimeTimeRangeKey(record.startDate, record.endDate)
    if (!key) return
    const existing = result.get(key)
    if (!existing) {
      result.set(key, { record, count: 1 })
      return
    }
    result.set(key, {
      record: isNewerSubmission(record, existing.record) ? record : existing.record,
      count: existing.count + 1,
    })
  })
  return result
}

function isNewerSubmission(candidate: OvertimeListItem, current: OvertimeListItem) {
  return getCreatedTimestamp(candidate) >= getCreatedTimestamp(current)
}

function getCreatedTimestamp(record: OvertimeListItem) {
  return parseLocalDateTime(record.createdAt) || 0
}

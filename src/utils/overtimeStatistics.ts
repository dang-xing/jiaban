import type { OvertimeListItem } from '@/api/overtime'

export interface MonthlyOvertimeStatistics {
  month: string
  confirmedHours: number
  pendingHours: number
  excludedHours: number
  confirmedCount: number
  pendingCount: number
  excludedCount: number
  correctedCount: number
  invalidCount: number
}

export interface OvertimeRecordValidation {
  valid: boolean
  corrected: boolean
  submittedHours: number
  elapsedHours: number
  effectiveHours: number
  issue?: 'INVALID_HOURS' | 'INVALID_TIME' | 'END_BEFORE_START' | 'INVALID_STATUS' | 'HOURS_EXCEED_DURATION'
}

export interface OvertimeValidationSummary {
  correctedCount: number
  invalidCount: number
}

const CONFIRMED_STATUSES = new Set(['FINISHED', 'COMPLETED'])
const PENDING_STATUSES = new Set(['RUNNING', 'PENDING'])
const EXCLUDED_STATUSES = new Set(['REJECTED', 'CANCELLED', 'DRAFT', 'RETURNED'])
const KNOWN_STATUSES = new Set([...CONFIRMED_STATUSES, ...PENDING_STATUSES, ...EXCLUDED_STATUSES])

export function buildMonthlyOvertimeStatistics(records: OvertimeListItem[]) {
  const statistics = new Map<string, MonthlyOvertimeStatistics>()

  records.forEach((record) => {
    const month = getMonthKey(record.startDate)
    if (!month) return

    const current = statistics.get(month) || createEmptyMonth(month)
    const validation = validateOvertimeRecord(record)
    if (!validation.valid) {
      current.invalidCount += 1
      statistics.set(month, current)
      return
    }
    if (validation.corrected) current.correctedCount += 1

    const hours = validation.effectiveHours
    const status = String(record.bizStatus || '').toUpperCase()
    if (CONFIRMED_STATUSES.has(status)) {
      current.confirmedHours = addHours(current.confirmedHours, hours)
      current.confirmedCount += 1
    } else if (PENDING_STATUSES.has(status)) {
      current.pendingHours = addHours(current.pendingHours, hours)
      current.pendingCount += 1
    } else {
      current.excludedHours = addHours(current.excludedHours, hours)
      current.excludedCount += 1
    }
    statistics.set(month, current)
  })

  return Array.from(statistics.values()).sort((a, b) => b.month.localeCompare(a.month))
}

export function createEmptyMonth(month: string): MonthlyOvertimeStatistics {
  return {
    month,
    confirmedHours: 0,
    pendingHours: 0,
    excludedHours: 0,
    confirmedCount: 0,
    pendingCount: 0,
    excludedCount: 0,
    correctedCount: 0,
    invalidCount: 0,
  }
}

export function validateOvertimeRecord(record: OvertimeListItem): OvertimeRecordValidation {
  const submittedHours = Number(record.overtimeHours)
  if (!Number.isFinite(submittedHours) || submittedHours <= 0) {
    return invalidValidation('INVALID_HOURS', submittedHours)
  }
  if (!KNOWN_STATUSES.has(String(record.bizStatus || '').toUpperCase())) {
    return invalidValidation('INVALID_STATUS', submittedHours)
  }

  const startTime = parseTime(record.startDate)
  const endTime = parseTime(record.endDate)
  if (startTime === null || endTime === null) {
    return invalidValidation('INVALID_TIME', submittedHours)
  }
  if (endTime <= startTime) {
    return invalidValidation('END_BEFORE_START', submittedHours)
  }

  const elapsedHours = Math.round(((endTime - startTime) / 3600000) * 100) / 100
  if (submittedHours > elapsedHours + 0.01) {
    return {
      valid: true,
      corrected: true,
      submittedHours,
      elapsedHours,
      effectiveHours: elapsedHours,
      issue: 'HOURS_EXCEED_DURATION',
    }
  }

  return {
    valid: true,
    corrected: false,
    submittedHours,
    elapsedHours,
    effectiveHours: submittedHours,
  }
}

export function summarizeOvertimeValidation(records: OvertimeListItem[]): OvertimeValidationSummary {
  return records.reduce<OvertimeValidationSummary>((summary, record) => {
    const validation = validateOvertimeRecord(record)
    if (!validation.valid) summary.invalidCount += 1
    if (validation.corrected) summary.correctedCount += 1
    return summary
  }, { correctedCount: 0, invalidCount: 0 })
}

export function getCurrentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function formatMonth(month: string) {
  const [year, monthNumber] = month.split('-')
  return `${year}年${Number(monthNumber)}月`
}

export function formatHours(hours: number) {
  return Number(hours.toFixed(2)).toString()
}

function getMonthKey(value: string | number) {
  const raw = String(value || '')
  const matched = raw.match(/^(\d{4})-(\d{2})/)
  if (matched) return `${matched[1]}-${matched[2]}`

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function parseTime(value: string | number | undefined) {
  if (value === undefined || value === null || value === '') return null
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? null : timestamp
}

function invalidValidation(
  issue: 'INVALID_HOURS' | 'INVALID_TIME' | 'END_BEFORE_START' | 'INVALID_STATUS',
  submittedHours: number,
): OvertimeRecordValidation {
  return {
    valid: false,
    corrected: false,
    submittedHours,
    elapsedHours: 0,
    effectiveHours: 0,
    issue,
  }
}

function addHours(current: number, addition: number) {
  return Math.round((current + addition) * 100) / 100
}

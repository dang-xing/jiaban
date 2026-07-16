import type { OvertimeListItem } from '@/api/overtime'
import type { LocalOvertimeRecord } from '@/db/localOvertime'
import { validateOvertimeRecord } from './overtimeStatistics'

export type ComparisonStatus = 'MATCHED' | 'SYSTEM_ONLY' | 'LOCAL_ONLY' | 'MISMATCHED'

export interface ComparisonRow {
  key: string
  date: string
  systemRecord: OvertimeListItem | null
  localRecord: LocalOvertimeRecord | null
  systemHours: number
  localHours: number
  hoursDiff: number
  status: ComparisonStatus
}

export interface ComparisonSummary {
  total: number
  matched: number
  unmatched: number
  systemOnly: number
  localOnly: number
  mismatched: number
  systemHours: number
  localHours: number
  hoursDiff: number
}

export interface ComparisonInput {
  systemRecords: OvertimeListItem[]
  localRecords: LocalOvertimeRecord[]
  month?: string
}

const HOURS_DIFF_THRESHOLD = 0.1
const COUNTED_SYSTEM_STATUSES = new Set(['FINISHED', 'COMPLETED', 'PENDING', 'RUNNING'])

export function isCountedSystemOvertime(record: OvertimeListItem) {
  return COUNTED_SYSTEM_STATUSES.has(String(record.bizStatus || '').toUpperCase())
}

function toTimestamp(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === '') return null
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? null : timestamp
}

function getSystemMonth(record: OvertimeListItem): string {
  const timestamp = toTimestamp(record.startDate)
  if (timestamp === null) return ''
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function getLocalMonth(record: LocalOvertimeRecord): string {
  const date = new Date(record.startAt)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function getSystemHours(record: OvertimeListItem): number {
  const validation = validateOvertimeRecord(record)
  if (!validation.valid) return 0
  return validation.effectiveHours
}

function getLocalHours(record: LocalOvertimeRecord): number {
  if (!Number.isFinite(record.hours) || record.hours <= 0) return 0
  return record.hours
}

function roundHours(value: number): number {
  return Math.round(value * 100) / 100
}

function buildMonthGroups(
  systemRecords: OvertimeListItem[],
  localRecords: LocalOvertimeRecord[],
  month?: string,
) {
  const systemByMonth = new Map<string, OvertimeListItem[]>()
  const localByMonth = new Map<string, LocalOvertimeRecord[]>()

  systemRecords.forEach((record) => {
    const recordMonth = getSystemMonth(record)
    if (!recordMonth) return
    if (month && recordMonth !== month) return
    const group = systemByMonth.get(recordMonth) || []
    group.push(record)
    systemByMonth.set(recordMonth, group)
  })

  localRecords.forEach((record) => {
    const recordMonth = getLocalMonth(record)
    if (!recordMonth) return
    if (month && recordMonth !== month) return
    const group = localByMonth.get(recordMonth) || []
    group.push(record)
    localByMonth.set(recordMonth, group)
  })

  return { systemByMonth, localByMonth }
}

function matchMonthRecords(
  systemRecords: OvertimeListItem[],
  localRecords: LocalOvertimeRecord[],
): ComparisonRow[] {
  const rows: ComparisonRow[] = []
  const usedLocal = new Set<number>()

  systemRecords.forEach((systemRecord) => {
    const systemTimestamp = toTimestamp(systemRecord.startDate)
    const systemHours = getSystemHours(systemRecord)

    let matchedLocal: LocalOvertimeRecord | null = null
    let matchedIndex = -1
    for (let index = 0; index < localRecords.length; index += 1) {
      if (usedLocal.has(index)) continue
      const localRecord = localRecords[index]
      if (systemTimestamp !== null && systemTimestamp === localRecord.startAt) {
        matchedLocal = localRecord
        matchedIndex = index
        break
      }
    }

    if (matchedLocal && matchedIndex >= 0) {
      usedLocal.add(matchedIndex)
      const localHours = getLocalHours(matchedLocal)
      const hoursDiff = roundHours(localHours - systemHours)
      const status: ComparisonStatus = Math.abs(hoursDiff) <= HOURS_DIFF_THRESHOLD ? 'MATCHED' : 'MISMATCHED'
      rows.push({
        key: `sys-${systemRecord.id}`,
        date: systemTimestamp !== null ? formatDate(systemTimestamp) : formatDate(matchedLocal.startAt),
        systemRecord: systemRecord,
        localRecord: matchedLocal,
        systemHours,
        localHours,
        hoursDiff,
        status,
      })
    } else {
      rows.push({
        key: `sys-${systemRecord.id}`,
        date: systemTimestamp !== null ? formatDate(systemTimestamp) : '',
        systemRecord: systemRecord,
        localRecord: null,
        systemHours,
        localHours: 0,
        hoursDiff: roundHours(0 - systemHours),
        status: 'SYSTEM_ONLY',
      })
    }
  })

  for (let index = 0; index < localRecords.length; index += 1) {
    if (usedLocal.has(index)) continue
    const localRecord = localRecords[index]
    const localHours = getLocalHours(localRecord)
    rows.push({
      key: `local-${localRecord.id ?? index}`,
      date: formatDate(localRecord.startAt),
      systemRecord: null,
      localRecord,
      systemHours: 0,
      localHours,
      hoursDiff: roundHours(localHours - 0),
      status: 'LOCAL_ONLY',
    })
  }

  return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

export function compareOvertime(input: ComparisonInput): ComparisonRow[] {
  const { systemRecords, localRecords, month } = input
  const countedSystemRecords = systemRecords.filter(isCountedSystemOvertime)
  const { systemByMonth, localByMonth } = buildMonthGroups(countedSystemRecords, localRecords, month)

  const months = Array.from(new Set([...systemByMonth.keys(), ...localByMonth.keys()])).sort((a, b) => b.localeCompare(a))
  const rows: ComparisonRow[] = []
  months.forEach((currentMonth) => {
    rows.push(...matchMonthRecords(systemByMonth.get(currentMonth) || [], localByMonth.get(currentMonth) || []))
  })
  return rows
}

export function summarizeComparison(rows: ComparisonRow[]): ComparisonSummary {
  const summary: ComparisonSummary = {
    total: rows.length,
    matched: 0,
    unmatched: 0,
    systemOnly: 0,
    localOnly: 0,
    mismatched: 0,
    systemHours: 0,
    localHours: 0,
    hoursDiff: 0,
  }

  rows.forEach((row) => {
    summary.systemHours = roundHours(summary.systemHours + row.systemHours)
    summary.localHours = roundHours(summary.localHours + row.localHours)
    if (row.status === 'MATCHED') {
      summary.matched += 1
      return
    }

    summary.unmatched += 1
    if (row.status === 'SYSTEM_ONLY') summary.systemOnly += 1
    else if (row.status === 'LOCAL_ONLY') summary.localOnly += 1
    else if (row.status === 'MISMATCHED') summary.mismatched += 1
  })

  summary.hoursDiff = roundHours(summary.localHours - summary.systemHours)
  return summary
}

export function getComparisonMonthOptions(
  systemRecords: OvertimeListItem[],
  localRecords: LocalOvertimeRecord[],
): Array<{ label: string; value: string }> {
  const months = new Set<string>()
  systemRecords.filter(isCountedSystemOvertime).forEach((record) => {
    const month = getSystemMonth(record)
    if (month) months.add(month)
  })
  localRecords.forEach((record) => {
    const month = getLocalMonth(record)
    if (month) months.add(month)
  })

  return Array.from(months)
    .sort((a, b) => b.localeCompare(a))
    .map((month) => {
      const [year, monthNumber] = month.split('-')
      return { label: `${year}年${Number(monthNumber)}月`, value: month }
    })
}

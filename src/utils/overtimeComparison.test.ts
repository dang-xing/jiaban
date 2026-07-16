import { describe, expect, it } from 'vitest'
import { compareOvertime, getComparisonMonthOptions, summarizeComparison } from './overtimeComparison'

describe('overtimeComparison', () => {
  it('只统计审核成功和审批中的系统加班', () => {
    const systemRecords = [
      { id: 1, title: '已完成', startDate: '2026-07-01T18:00:00', endDate: '2026-07-01T20:00:00', overtimeHours: 2, bizStatus: 'FINISHED' },
      { id: 2, title: '审批中', startDate: '2026-07-02T18:00:00', endDate: '2026-07-02T21:00:00', overtimeHours: 3, bizStatus: 'RUNNING' },
      { id: 3, title: '已拒绝', startDate: '2026-07-03T18:00:00', endDate: '2026-07-03T22:00:00', overtimeHours: 4, bizStatus: 'REJECTED' },
      { id: 4, title: '已撤销', startDate: '2026-07-04T18:00:00', endDate: '2026-07-04T23:00:00', overtimeHours: 5, bizStatus: 'CANCELLED' },
    ]

    const rows = compareOvertime({ systemRecords, localRecords: [] })
    const summary = summarizeComparison(rows)

    expect(rows.map((row) => row.systemRecord?.id)).toEqual([2, 1])
    expect(summary.systemHours).toBe(5)
    expect(getComparisonMonthOptions(systemRecords, [])).toEqual([{ label: '2026年7月', value: '2026-07' }])
  })

  it('不符统计包含仅系统、仅本地和工时不符的所有差异记录', () => {
    const systemRecords = [
      { id: 1, title: '一致', startDate: '2026-07-01T18:00:00', endDate: '2026-07-01T20:00:00', overtimeHours: 2, bizStatus: 'FINISHED' },
      { id: 2, title: '工时不符', startDate: '2026-07-02T18:00:00', endDate: '2026-07-02T20:00:00', overtimeHours: 2, bizStatus: 'FINISHED' },
      { id: 3, title: '仅系统', startDate: '2026-07-03T18:00:00', endDate: '2026-07-03T20:00:00', overtimeHours: 2, bizStatus: 'FINISHED' },
    ]
    const localRecords = [
      { id: 1, ownerKey: 'user', startAt: new Date('2026-07-01T18:00:00').getTime(), endAt: new Date('2026-07-01T20:00:00').getTime(), hours: 2, reason: '一致', createdAt: 0, updatedAt: 0 },
      { id: 2, ownerKey: 'user', startAt: new Date('2026-07-02T18:00:00').getTime(), endAt: new Date('2026-07-02T21:00:00').getTime(), hours: 3, reason: '工时不符', createdAt: 0, updatedAt: 0 },
      { id: 3, ownerKey: 'user', startAt: new Date('2026-07-04T18:00:00').getTime(), endAt: new Date('2026-07-04T20:00:00').getTime(), hours: 2, reason: '仅本地', createdAt: 0, updatedAt: 0 },
    ]

    const summary = summarizeComparison(compareOvertime({ systemRecords, localRecords }))

    expect(summary).toMatchObject({
      matched: 1,
      unmatched: 3,
      mismatched: 1,
      systemOnly: 1,
      localOnly: 1,
    })
  })
})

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
})

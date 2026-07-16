import { describe, expect, it } from 'vitest'
import {
  buildMonthlyOvertimeStatistics,
  formatHours,
  summarizeOvertimeValidation,
  validateOvertimeRecord,
} from './overtimeStatistics'

describe('overtimeStatistics', () => {
  it('按实际加班月份和状态汇总工时', () => {
    const result = buildMonthlyOvertimeStatistics([
      { id: 1, title: 'A', startDate: '2026-07-01T18:00:00', endDate: '2026-07-01T20:30:00', overtimeHours: 2.5, bizStatus: 'FINISHED' },
      { id: 2, title: 'B', startDate: '2026-07-13T18:00:00', endDate: '2026-07-13T21:00:00', overtimeHours: 3, bizStatus: 'RUNNING' },
      { id: 3, title: 'C', startDate: '2026-07-20T18:00:00', endDate: '2026-07-20T22:00:00', overtimeHours: 4, bizStatus: 'REJECTED' },
      { id: 4, title: 'D', startDate: '2026-06-30T18:00:00', endDate: '2026-06-30T19:15:00', overtimeHours: 1.25, bizStatus: 'COMPLETED' },
      { id: 5, title: 'E', startDate: '2026-07-22T18:00:00', endDate: '2026-07-22T19:30:00', overtimeHours: 1.5, bizStatus: 'CANCELLED' },
    ])

    expect(result).toEqual([
      {
        month: '2026-07',
        confirmedHours: 2.5,
        pendingHours: 3,
        excludedHours: 5.5,
        confirmedCount: 1,
        pendingCount: 1,
        excludedCount: 2,
        correctedCount: 0,
        invalidCount: 0,
      },
      {
        month: '2026-06',
        confirmedHours: 1.25,
        pendingHours: 0,
        excludedHours: 0,
        confirmedCount: 1,
        pendingCount: 0,
        excludedCount: 0,
        correctedCount: 0,
        invalidCount: 0,
      },
    ])
  })

  it('忽略无效时间和非正数工时，并格式化小数', () => {
    const result = buildMonthlyOvertimeStatistics([
      { id: 1, title: 'A', startDate: 'invalid', overtimeHours: 3, bizStatus: 'FINISHED' },
      { id: 2, title: 'B', startDate: '2026-07-01', overtimeHours: 0, bizStatus: 'FINISHED' },
    ])

    expect(result).toEqual([{
      month: '2026-07',
      confirmedHours: 0,
      pendingHours: 0,
      excludedHours: 0,
      confirmedCount: 0,
      pendingCount: 0,
      excludedCount: 0,
      correctedCount: 0,
      invalidCount: 1,
    }])
    expect(formatHours(3)).toBe('3')
    expect(formatHours(3.5)).toBe('3.5')
  })

  it('发现 81 小时异常时按起止时间修正月度统计', () => {
    const records = [
      { id: 1, title: '7月12日', startDate: '2026-07-12T13:30:00', endDate: '2026-07-12T18:30:00', overtimeHours: 5, bizStatus: 'RUNNING' },
      { id: 2, title: '7月11日', startDate: '2026-07-11T10:30:00', endDate: '2026-07-11T18:00:00', overtimeHours: 7.5, bizStatus: 'RUNNING' },
      { id: 3, title: '7月9日', startDate: '2026-07-09T18:30:00', endDate: '2026-07-09T22:00:00', overtimeHours: 3.5, bizStatus: 'RUNNING' },
      { id: 4, title: '7月8日', startDate: '2026-07-08T18:30:00', endDate: '2026-07-08T22:00:00', overtimeHours: 3.5, bizStatus: 'RUNNING' },
      { id: 5, title: '7月4日', startDate: '2026-07-04T10:00:00', endDate: '2026-07-04T18:00:00', overtimeHours: 81, bizStatus: 'RUNNING' },
      { id: 6, title: '7月6日', startDate: '2026-07-06T18:30:00', endDate: '2026-07-06T22:00:00', overtimeHours: 3.5, bizStatus: 'RUNNING' },
      { id: 7, title: '7月7日', startDate: '2026-07-07T18:30:00', endDate: '2026-07-07T22:00:00', overtimeHours: 3.5, bizStatus: 'RUNNING' },
    ]

    const result = buildMonthlyOvertimeStatistics(records)

    expect(result[0]).toMatchObject({
      month: '2026-07',
      pendingHours: 34.5,
      pendingCount: 7,
      correctedCount: 1,
    })
    expect(validateOvertimeRecord(records[4])).toMatchObject({
      valid: true,
      corrected: true,
      submittedHours: 81,
      elapsedHours: 8,
      effectiveHours: 8,
      issue: 'HOURS_EXCEED_DURATION',
    })
  })

  it('排除时间和工时字段无效的记录', () => {
    const records = [
      { id: 1, title: '无结束时间', startDate: '2026-07-01T18:00:00', overtimeHours: 3, bizStatus: 'RUNNING' },
      { id: 2, title: '时间倒置', startDate: '2026-07-02T20:00:00', endDate: '2026-07-02T18:00:00', overtimeHours: 2, bizStatus: 'RUNNING' },
      { id: 3, title: '未知状态', startDate: '2026-07-03T18:00:00', endDate: '2026-07-03T20:00:00', overtimeHours: 2, bizStatus: 'UNKNOWN' },
    ]

    expect(buildMonthlyOvertimeStatistics(records)[0]).toMatchObject({
      pendingHours: 0,
      pendingCount: 0,
      invalidCount: 3,
    })
    expect(summarizeOvertimeValidation(records)).toEqual({ correctedCount: 0, invalidCount: 3 })
  })
})

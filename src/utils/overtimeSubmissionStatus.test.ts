import { describe, expect, it } from 'vitest'
import { buildSystemOvertimeSubmissionMap, getOvertimeTimeRangeKey } from './overtimeSubmissionStatus'

describe('overtimeSubmissionStatus', () => {
  it('仅将开始和结束时间都相同的记录识别为已提交', () => {
    expect(getOvertimeTimeRangeKey('2026-07-16T18:30:00', '2026-07-16T21:30:00'))
      .toBe(getOvertimeTimeRangeKey(
        new Date('2026-07-16T18:30:00').getTime(),
        new Date('2026-07-16T21:30:00').getTime(),
      ))
    expect(getOvertimeTimeRangeKey('2026-07-16T18:30:00', '2026-07-16T21:30:00'))
      .not.toBe(getOvertimeTimeRangeKey('2026-07-16T18:30:00', '2026-07-16T22:00:00'))
  })

  it('保留同一时间段最新的线上提交状态和提交次数', () => {
    const submissions = buildSystemOvertimeSubmissionMap([
      {
        id: 1, title: '旧申请', startDate: '2026-07-16T18:30:00', endDate: '2026-07-16T21:30:00',
        overtimeHours: 3, bizStatus: 'REJECTED', createdAt: '2026-07-16T17:00:00',
      },
      {
        id: 2, title: '新申请', startDate: '2026-07-16T18:30:00', endDate: '2026-07-16T21:30:00',
        overtimeHours: 3, bizStatus: 'RUNNING', createdAt: '2026-07-16T17:30:00',
      },
    ])

    expect(submissions.get(getOvertimeTimeRangeKey('2026-07-16T18:30:00', '2026-07-16T21:30:00')))
      .toMatchObject({ count: 2, record: { id: 2, bizStatus: 'RUNNING' } })
  })
})

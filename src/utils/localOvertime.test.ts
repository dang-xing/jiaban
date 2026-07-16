import { describe, expect, it } from 'vitest'
import type { LocalOvertimeRecord } from '@/db/localOvertime'
import {
  buildLocalOvertimeMonthSummaries,
  calculateLocalOvertimeHours,
  findOverlappingLocalOvertime,
  getLocalOvertimeOwnerKey,
} from './localOvertime'

function record(overrides: Partial<LocalOvertimeRecord> = {}): LocalOvertimeRecord {
  return {
    id: 1,
    ownerKey: 'id:10',
    startAt: new Date(2026, 6, 10, 18, 30).getTime(),
    endAt: new Date(2026, 6, 10, 22, 0).getTime(),
    hours: 3.5,
    reason: '版本发布',
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
}

describe('localOvertime', () => {
  it('根据起止时间自动计算工时', () => {
    expect(calculateLocalOvertimeHours(
      new Date(2026, 6, 10, 18, 30).getTime(),
      new Date(2026, 6, 10, 22, 0).getTime(),
    )).toBe(3.5)
  })

  it('检测时间重叠并在编辑时排除自身', () => {
    const records = [record()]
    expect(findOverlappingLocalOvertime(
      records,
      new Date(2026, 6, 10, 21, 0).getTime(),
      new Date(2026, 6, 10, 23, 0).getTime(),
    )?.id).toBe(1)
    expect(findOverlappingLocalOvertime(records, records[0].startAt, records[0].endAt, 1)).toBeUndefined()
  })

  it('按开始时间所在月份汇总工时', () => {
    const records = [
      record(),
      record({ id: 2, startAt: new Date(2026, 6, 12, 18, 0).getTime(), hours: 2.5 }),
      record({ id: 3, startAt: new Date(2026, 5, 30, 18, 0).getTime(), hours: 1.5 }),
    ]
    expect(buildLocalOvertimeMonthSummaries(records)).toEqual([
      { month: '2026-07', totalHours: 6, count: 2, averageHours: 3 },
      { month: '2026-06', totalHours: 1.5, count: 1, averageHours: 1.5 },
    ])
  })

  it('优先使用用户 ID 隔离本地数据', () => {
    expect(getLocalOvertimeOwnerKey({ id: 10, username: 'zhang' })).toBe('id:10')
    expect(getLocalOvertimeOwnerKey({ username: 'zhang' })).toBe('username:zhang')
  })
})

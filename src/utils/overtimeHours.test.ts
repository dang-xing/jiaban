import { describe, expect, it } from 'vitest'
import { calculateOvertimeHours } from './overtimeHours'

describe('calculateOvertimeHours', () => {
  it('计算带小数的加班时长', () => {
    const start = new Date(2026, 6, 13, 18, 30).getTime()
    const end = new Date(2026, 6, 13, 22, 0).getTime()
    expect(calculateOvertimeHours(start, end)).toBe(3.5)
  })

  it('支持跨日时间', () => {
    const start = new Date(2026, 6, 13, 22, 0).getTime()
    const end = new Date(2026, 6, 14, 1, 0).getTime()
    expect(calculateOvertimeHours(start, end)).toBe(3)
  })

  it('拒绝空值和倒序时间', () => {
    expect(calculateOvertimeHours(null, Date.now())).toBeNull()
    expect(calculateOvertimeHours(2000, 1000)).toBeNull()
  })
})

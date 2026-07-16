import { describe, expect, it } from 'vitest'
import { formatLocalDateTime } from './dateTime'

describe('formatLocalDateTime', () => {
  it('按本地时间输出后端格式', () => {
    const timestamp = new Date(2026, 6, 13, 18, 30, 0).getTime()
    expect(formatLocalDateTime(timestamp)).toBe('2026-07-13T18:30:00')
  })

  it('空值返回空字符串', () => {
    expect(formatLocalDateTime(null)).toBe('')
  })
})

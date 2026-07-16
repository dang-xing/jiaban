import { describe, expect, it } from 'vitest'
import { normalizeLoginSession } from './session'

describe('normalizeLoginSession', () => {
  it('兼容 accessToken 响应', () => {
    expect(normalizeLoginSession({
      code: 200,
      data: { accessToken: 'access-token', userInfo: { realName: '测试用户' } },
    })).toMatchObject({
      token: 'access-token',
      userInfo: { realName: '测试用户' },
    })
  })

  it('兼容 token 响应', () => {
    expect(normalizeLoginSession({ data: { token: 'legacy-token' } })).toMatchObject({
      token: 'legacy-token',
    })
  })

  it('缺少 token 时返回空字符串', () => {
    expect(normalizeLoginSession({ data: {} }).token).toBe('')
  })
})

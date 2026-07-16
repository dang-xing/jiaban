import type { ApiResponse } from '@/api/request'
import type { LoginData, UserInfo } from '@/api/auth'

export interface LoginSession {
  token: string
  refreshToken: string
  expiresIn: number
  userInfo: UserInfo | null
}

export function normalizeLoginSession(response: ApiResponse<LoginData> | LoginData): LoginSession {
  const data = 'data' in response ? response.data : response
  return {
    token: data?.accessToken || data?.token || '',
    refreshToken: data?.refreshToken || '',
    expiresIn: data?.expiresIn || 0,
    userInfo: data?.userInfo || null,
  }
}

export function getUserDisplayName(userInfo: UserInfo | null) {
  return userInfo?.realName || userInfo?.name || userInfo?.username || '当前用户'
}

import type { UserInfo } from '@/api/auth'

const TOKEN_KEY = 'jiabandata_token'
const USER_INFO_KEY = 'jiabandata_user_info'
const REMEMBERED_USERNAME_KEY = 'jiabandata_remembered_username'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getStoredUserInfo(): UserInfo | null {
  const raw = localStorage.getItem(USER_INFO_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as UserInfo
  } catch {
    localStorage.removeItem(USER_INFO_KEY)
    return null
  }
}

export function setStoredUserInfo(userInfo: UserInfo | null) {
  if (userInfo) {
    localStorage.setItem(USER_INFO_KEY, JSON.stringify(userInfo))
  } else {
    localStorage.removeItem(USER_INFO_KEY)
  }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_INFO_KEY)
}

export function getRememberedUsername() {
  return localStorage.getItem(REMEMBERED_USERNAME_KEY) || ''
}

export function setRememberedUsername(username: string) {
  if (username) {
    localStorage.setItem(REMEMBERED_USERNAME_KEY, username)
  } else {
    localStorage.removeItem(REMEMBERED_USERNAME_KEY)
  }
}

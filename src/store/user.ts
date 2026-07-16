import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { getUserInfo, login, logout as logoutApi, type LoginPayload, type UserInfo } from '@/api/auth'
import {
  clearSession,
  getStoredUserInfo,
  getToken,
  setStoredUserInfo,
  setToken,
} from '@/utils/auth'
import { normalizeLoginSession } from '@/utils/session'

export const useUserStore = defineStore('user', () => {
  const token = shallowRef(getToken())
  const userInfo = shallowRef<UserInfo | null>(getStoredUserInfo())
  const isLoggedIn = computed(() => Boolean(token.value))

  async function loginWithPassword(payload: LoginPayload) {
    const response = await login(payload)
    const session = normalizeLoginSession(response)
    if (!session.token) {
      throw new Error('登录失败，接口未返回 Token')
    }
    token.value = session.token
    userInfo.value = session.userInfo
    setToken(session.token)
    setStoredUserInfo(session.userInfo)
    return session
  }

  async function restoreUserInfo() {
    if (!token.value) return null
    try {
      const response = await getUserInfo()
      const info = response.data || null
      userInfo.value = info
      setStoredUserInfo(info)
      return info
    } catch (error) {
      clearLocalSession()
      throw error
    }
  }

  function clearLocalSession() {
    token.value = ''
    userInfo.value = null
    clearSession()
  }

  async function logout() {
    try {
      await logoutApi()
    } finally {
      clearLocalSession()
    }
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    loginWithPassword,
    restoreUserInfo,
    clearLocalSession,
    logout,
  }
})

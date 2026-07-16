import axios, { type AxiosError } from 'axios'
import router from '@/router'
import { clearSession, getToken } from '@/utils/auth'
import { notifyError } from '@/utils/feedback'

export interface ApiResponse<T = unknown> {
  code?: number | string
  message?: string
  msg?: string
  data: T
}

const service = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 30000,
})

service.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

service.interceptors.response.use(
  (response) => {
    const body = response.data
    const code = body?.code
    if (code !== undefined && ![0, 200].includes(Number(code))) {
      const message = body.message || body.msg || '请求失败，请稍后重试'
      notifyError(message)
      return Promise.reject(new Error(message))
    }
    return body
  },
  (error: AxiosError<{ message?: string; msg?: string }>) => {
    const status = error.response?.status
    const message = error.response?.data?.message || error.response?.data?.msg

    if (status === 401) {
      const currentRoute = router.currentRoute.value
      clearSession()
      if (currentRoute.path !== '/login') {
        router.replace({
          path: '/login',
          query: { redirect: currentRoute.fullPath },
        })
      }
      notifyError('登录已过期，请重新登录')
    } else if (status) {
      notifyError(message || `服务请求失败（${status}）`)
    } else {
      notifyError('网络连接失败，请检查网络后重试')
    }

    return Promise.reject(error)
  },
)

export default service

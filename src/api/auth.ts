import request, { type ApiResponse } from './request'

export interface LoginPayload {
  username: string
  password: string
}

export interface UserInfo {
  id?: number | string
  username?: string
  realName?: string
  name?: string
  deptName?: string
}

export interface LoginData {
  accessToken?: string
  token?: string
  refreshToken?: string
  expiresIn?: number
  userInfo?: UserInfo | null
}

export function login(data: LoginPayload) {
  return request.post<unknown, ApiResponse<LoginData>>('/auth/login', data)
}

export function getUserInfo() {
  return request.get<unknown, ApiResponse<UserInfo>>('/auth/me')
}

export function logout() {
  return request.post<unknown, ApiResponse<null>>('/auth/logout')
}

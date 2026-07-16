import request, { type ApiResponse } from './request'

export interface LeavePayload {
  title: string
  leaveType: string
  startDate: string
  endDate: string
  leaveDays: number
  reason: string
  attachmentIds: Array<number | string>
}

export interface ApplicationResult {
  id?: number | string
  workflowInstanceId?: number | string
}

export function createLeave(data: LeavePayload) {
  return request.post<unknown, ApiResponse<ApplicationResult>>('/biz/hr/leave', data)
}

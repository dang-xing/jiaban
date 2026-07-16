import request, { type ApiResponse } from './request'
import type { ApplicationResult } from './leave'
import { loadPagedRecords, type PagedData } from './paging'

export interface OvertimePayload {
  title: string
  startDate: string
  endDate: string
  overtimeHours: number
  content: string
  attachmentIds: Array<number | string>
}

export interface OvertimeListItem {
  id: number | string
  title: string
  startDate: string | number
  endDate?: string | number
  overtimeHours: number
  content?: string
  bizStatus?: string
  bizStatusName?: string
  workflowInstanceId?: number | string
  createdAt?: string | number
}

export function createOvertime(data: OvertimePayload) {
  return request.post<unknown, ApiResponse<ApplicationResult>>('/biz/hr/overtime', data)
}

export function getMyOvertimes(pageNum: number, pageSize: number) {
  return request.get<unknown, ApiResponse<PagedData<OvertimeListItem>>>('/biz/hr/overtime/mine', {
    params: { pageNum, pageSize },
  })
}

export function getAllMyOvertimes(limit = 1000) {
  return loadPagedRecords(getMyOvertimes, {
    limit,
    getKey: (item) => item.id,
  })
}

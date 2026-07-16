import request, { type ApiResponse } from './request'
import { loadPagedRecords } from './paging'

export interface InitiatedQuery {
  pageNum: number
  pageSize: number
  keyword?: string
}

export interface InitiatedRecord {
  id?: number | string
  instanceId?: number | string
  instanceNo?: string
  templateCode?: string
  templateName?: string
  bizId?: number | string
  bizType?: string
  instanceStatus?: string
  todoStatus?: string
  applicantActions?: string[]
  title?: string
  summary?: string
  startDate?: string | number
  endDate?: string | number
  sortTime?: string | number
  createdAt?: string | number
  actedAt?: string | number
  senderUserName?: string
  senderDeptName?: string
  applicantDeptName?: string
}

export interface PageResult<T> {
  total: number
  records: T[]
}

export function getInitiatedApplications(params: InitiatedQuery) {
  return request.get<unknown, ApiResponse<PageResult<InitiatedRecord>>>('/todo/initiated', { params })
}

export function getAllInitiatedApplications(limit = 1000) {
  return loadPagedRecords(
    (pageNum, pageSize) => getInitiatedApplications({ pageNum, pageSize }),
    {
      limit,
      getKey: (item) => item.instanceId || item.id,
    },
  )
}

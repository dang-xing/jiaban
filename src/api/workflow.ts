import request, { type ApiResponse } from './request'

export interface WorkflowAttachment {
  id: number | string
  fileName?: string
  name?: string
  fileSize?: number
  fileType?: string
  contentType?: string
}

export interface WorkflowAction {
  actorId?: number | string
  actorName?: string
  actionType?: string
  comment?: string
  actionAt?: string | number
  todoStatus?: string
}

export interface WorkflowTimelineNode {
  nodeName?: string
  actorName?: string
  actionType?: string
  comment?: string
  actedAt?: string | number
  enteredAt?: string | number
  actions?: WorkflowAction[]
}

export interface WorkflowDetail {
  id?: number | string
  instanceId?: number | string
  instanceNo?: string
  businessKey?: string
  bizId?: number | string
  title?: string
  instanceStatus?: string
  bizStatus?: string
  templateCode?: string
  templateName?: string
  applicantId?: number | string
  applicantName?: string
  applicantDeptName?: string
  currentNodeName?: string
  currentNodeCode?: string
  currentAssignee?: string
  startedAt?: string | number
  createdAt?: string | number
  formData?: Record<string, unknown>
  applicantActions?: string[]
  timeline?: WorkflowTimelineNode[]
  attachments?: WorkflowAttachment[]
}

export function getWorkflowDetail(id: number | string) {
  return request.get<unknown, ApiResponse<WorkflowDetail>>(`/workflow/instances/${id}`)
}

export function cancelWorkflow(id: number | string) {
  return request.post<unknown, ApiResponse<null>>(`/workflow/instances/${id}/cancel`, {
    comment: '发起人撤销申请',
  })
}

export function downloadAttachment(id: number | string) {
  return request.get<unknown, Blob>(`/attachments/${id}/download`, {
    responseType: 'blob',
    timeout: 300000,
  })
}

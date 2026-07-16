import type { ApiResponse } from '@/api/request'
import type { InitiatedRecord, PageResult } from '@/api/todo'
import type { WorkflowAction, WorkflowDetail, WorkflowTimelineNode } from '@/api/workflow'

const BUSINESS_TYPE_MAP: Record<string, string> = {
  FIN_EXPENSE_REPORT: '费用报备申请',
  FIN_REIMBURSEMENT: '对内财务报销',
  FIN_PAYMENT: '对外支付结算',
  FIN_SALARY: '员工薪资支付',
  FIN_RECONCILIATION: '公司对账',
  HR_ONBOARD: '入职申请',
  HR_LEAVE: '请假申请',
  HR_OVERTIME: '加班申请',
  HR_OFFBOARD: '离职申请',
  OFFICE_SEAL: '用章申请',
  OFFICE_PETITION: '请示',
  OFFICE_TICKET: '工单申请',
  OFFICE_COMPLAINT: '投诉建议',
  TASK_ASSIGN: '任务管理',
  TASK: '任务管理',
}

const FIELD_LABELS: Record<string, string> = {
  title: '标题事项',
  description: '事项说明',
  remark: '备注',
  reason: '申请说明',
  leaveType: '请假类型',
  startDate: '开始时间',
  endDate: '结束时间',
  leaveDays: '请假天数',
  days: '请假天数',
  overtimeHours: '加班小时数',
  expenseType: '费用类型',
  expenseDate: '费用日期',
  amount: '金额',
  purpose: '用途',
  reimbursementType: '报销类型',
  itemType: '费用类型',
  itemAmount: '报销金额',
  itemDate: '费用日期',
  noInvoiceAmount: '无票金额',
  invoiceAmount: '有票金额',
  urgencyLevel: '紧急程度',
  paymentTitle: '支付事项',
  paymentType: '支付类型',
  payeeName: '收款人',
  payeeAccount: '收款账号',
  payeeBank: '开户行',
  paymentPurpose: '支付说明',
  salaryTitle: '薪资事项',
  salaryPeriod: '薪资月份',
  totalAmount: '总金额',
  recipientCount: '发放人数',
  counterpartName: '对方单位',
  period: '期间',
  reconciliationType: '对账类型',
  employeeName: '员工姓名',
  idCardNo: '身份证号',
  phone: '联系电话',
  position: '岗位',
  onboardDate: '入职日期',
  offboardType: '离职类型',
  offboardDate: '离职日期',
  sealType: '印章类型',
  sealMaterialType: '材料类型',
  copyCount: '份数',
  petitionType: '请示类型',
  ticketType: '工单类型',
  complaintType: '事项类型',
  content: '事项内容',
  taskType: '任务类型',
  priority: '优先级',
  deliveryDate: '截止时间',
  receivers: '子任务',
}

const VALUE_LABELS: Record<string, Record<string, string>> = {
  leaveType: {
    ANNUAL: '年假', SICK: '病假', PERSONAL: '事假', MARRIAGE: '婚假', MATERNITY: '产假', OTHER: '其他',
  },
  urgencyLevel: { LOW: '较低', NORMAL: '普通', URGENT: '紧急' },
  expenseType: {
    BUSINESS_ENTERTAIN: '业务公关/应酬费', TRAVEL: '差旅报备', MARKETING: '市场活动',
    PROCUREMENT: '采购支出', CUSTOMER: '客户接待', OTHER: '其他费用',
  },
  reimbursementType: {
    TRAVEL: '差旅费', TRANSPORT: '交通费', MEAL: '餐饮费', OFFICE_SUPPLY: '办公用品',
    COMMUNICATION: '通讯费', BUSINESS_ENTERTAIN: '业务公关/应酬费', OTHER: '其他费用',
  },
  itemType: {
    TRAVEL: '差旅费', TRANSPORT: '交通费', MEAL: '餐饮费', ACCOMMODATION: '住宿费',
    OFFICE_SUPPLY: '办公用品', OTHER: '其他',
  },
  paymentType: { VENDOR: '供应商结算', SERVICE: '服务费支付', RENT: '租金支付', CONTRACT: '合同款支付', OTHER: '其他支付' },
  reconciliationType: { RECEIVABLE: '应收对账', PAYABLE: '应付对账', PROJECT: '项目结算', OTHER: '其他' },
  offboardType: { RESIGNATION: '主动离职', RETIREMENT: '退休', TERMINATION: '解除劳动关系', OTHER: '其他' },
  sealType: { COMPANY_SEAL: '公章', CONTRACT_SEAL: '合同章', FINANCE_SEAL: '财务章', LEGAL_SEAL: '法人章', INVOICE_SEAL: '发票专用章' },
  sealMaterialType: { CONTRACT: '合同', AGREEMENT: '协议', CERTIFICATE: '证明文件', LETTER: '函件', OTHER: '其他材料' },
  petitionType: {
    POLICY_RULE: '制度规范', EXTERNAL_COOPERATION: '对外合作', MARKET_EXPANSION: '市场拓展',
    TECH_SUPPORT: '技术支撑', EXPENSE_RELATED: '费用相关', HR_RELATED: '人事相关', OTHER: '其他',
  },
  ticketType: { SYSTEM_ISSUE: '系统问题', FEATURE_REQUEST: '功能需求' },
  complaintType: { COMPLAINT: '投诉', SUGGESTION: '建议', OTHER: '其他' },
  taskType: { COLLABORATION: '协作任务', DELIVERY: '交付任务', FOLLOW_UP: '跟进任务', GENERAL: '其他' },
  priority: { 0: '普通', 1: '重要', 2: '紧急' },
}

const TEMPLATE_FIELD_ORDER: Record<string, string[]> = {
  HR_LEAVE: ['leaveType', 'startDate', 'endDate', 'leaveDays', 'reason'],
  HR_OVERTIME: ['title', 'startDate', 'endDate', 'overtimeHours', 'content'],
  HR_ONBOARD: ['employeeName', 'idCardNo', 'phone', 'position', 'onboardDate', 'remark'],
  HR_OFFBOARD: ['employeeName', 'idCardNo', 'phone', 'offboardType', 'offboardDate', 'reason', 'remark'],
  FIN_EXPENSE_REPORT: ['expenseType', 'amount', 'expenseDate', 'purpose', 'remark'],
  FIN_REIMBURSEMENT: ['reimbursementType', 'itemType', 'itemAmount', 'itemDate', 'noInvoiceAmount', 'invoiceAmount', 'description', 'urgencyLevel'],
  FIN_PAYMENT: ['paymentTitle', 'paymentType', 'amount', 'payeeName', 'payeeAccount', 'payeeBank', 'paymentPurpose'],
  FIN_SALARY: ['salaryTitle', 'salaryPeriod', 'totalAmount', 'recipientCount', 'remark'],
  FIN_RECONCILIATION: ['counterpartName', 'period', 'amount', 'reconciliationType', 'remark'],
  OFFICE_SEAL: ['sealType', 'sealMaterialType', 'copyCount', 'purpose'],
  OFFICE_PETITION: ['petitionType', 'title', 'content'],
  OFFICE_TICKET: ['ticketType', 'urgencyLevel', 'title', 'description'],
  OFFICE_COMPLAINT: ['complaintType', 'title', 'content'],
  TASK_ASSIGN: ['title', 'taskType', 'urgencyLevel', 'priority', 'deliveryDate', 'description', 'receivers'],
  TASK: ['title', 'taskType', 'urgencyLevel', 'priority', 'deliveryDate', 'description', 'receivers'],
}

const HIDDEN_FIELDS = new Set([
  'attachmentIds', 'attachments', 'bizId', 'businessId', 'workflowInstanceId',
  'applicantIsDeptLeader', 'petitionEscalateToShareholder', 'startAt', 'endAt',
])

export type StatusTagType = 'default' | 'success' | 'warning' | 'error' | 'info'

export interface StatusMeta {
  label: string
  type: StatusTagType
}

export interface ApplicationListItem {
  id: number | string
  instanceId: number | string
  title: string
  businessType: string
  templateCode: string
  summary: string
  status: StatusMeta
  time: string
  startDate?: string | number
  endDate?: string | number
  submittedAt?: string | number
  applicantActions: string[]
  children?: ApplicationListItem[]
  submissionCount?: number
  isHistory?: boolean
}

export interface BusinessItem {
  key: string
  label: string
  value: string
  multiline: boolean
}

export interface TimelineEntry {
  key: string
  nodeName: string
  handler: string
  action: string
  opinion: string
  time: string
  type: StatusTagType
}

export function formatDateTime(value: unknown) {
  if (!value) return '--'
  if (typeof value === 'number' || /^\d{12,}$/.test(String(value))) {
    const date = new Date(Number(value))
    if (Number.isNaN(date.getTime())) return String(value)
    const pad = (part: number) => String(part).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  return String(value).replace('T', ' ').slice(0, 16)
}

export function getBusinessType(item: Pick<InitiatedRecord, 'templateCode' | 'templateName' | 'bizType'>) {
  if (item.templateName?.trim()) return item.templateName.trim()
  const code = String(item.templateCode || item.bizType || '').toUpperCase()
  return BUSINESS_TYPE_MAP[code] || item.bizType || item.templateCode || '业务申请'
}

export function getStatusMeta(status?: string): StatusMeta {
  const normalized = String(status || '').toUpperCase()
  const map: Record<string, StatusMeta> = {
    DRAFT: { label: '草稿', type: 'default' },
    PENDING: { label: '审批中', type: 'warning' },
    RUNNING: { label: '审批中', type: 'warning' },
    DONE: { label: '已完成', type: 'success' },
    FINISHED: { label: '已完成', type: 'success' },
    COMPLETED: { label: '已完成', type: 'success' },
    RETURNED: { label: '已退回', type: 'warning' },
    REJECTED: { label: '已拒绝', type: 'error' },
    CANCELLED: { label: '已撤销', type: 'default' },
  }
  return map[normalized] || { label: status || '处理中', type: 'info' }
}

export function normalizeInitiatedPage(response: ApiResponse<PageResult<InitiatedRecord>>) {
  const page = response.data || { records: [], total: 0 }
  return {
    total: Number(page.total || 0),
    records: (page.records || []).map(normalizeApplicationItem),
  }
}

export function normalizeApplicationItem(item: InitiatedRecord): ApplicationListItem {
  return {
    id: item.id || item.instanceId || '',
    instanceId: item.instanceId || item.id || '',
    title: item.title || '未命名申请',
    businessType: getBusinessType(item),
    templateCode: item.templateCode || '',
    summary: item.summary || '点击查看申请详情',
    status: getStatusMeta(item.instanceStatus || item.todoStatus),
    time: formatDateTime(item.sortTime || item.createdAt || item.actedAt),
    startDate: item.startDate,
    endDate: item.endDate,
    submittedAt: item.sortTime || item.createdAt || item.actedAt,
    applicantActions: Array.isArray(item.applicantActions) ? item.applicantActions : [],
  }
}

export function enrichApplicationTimeRanges(
  records: ApplicationListItem[],
  rangesByInstanceId: Map<string, { startDate?: string | number, endDate?: string | number }>,
) {
  return records.map((item) => {
    if (item.startDate && item.endDate) return item
    const range = rangesByInstanceId.get(String(item.instanceId))
    if (!range?.startDate || !range.endDate) return item
    return { ...item, startDate: item.startDate || range.startDate, endDate: item.endDate || range.endDate }
  })
}

export function formatApplicationOvertimeRange(item: Pick<ApplicationListItem, 'templateCode' | 'startDate' | 'endDate'>) {
  if (String(item.templateCode).toUpperCase() !== 'HR_OVERTIME') return '--'
  if (!item.startDate || !item.endDate) return '--'
  return `${formatDateTime(item.startDate)} 至 ${formatDateTime(item.endDate)}`
}

export function groupApplicationsByTimeRange(records: ApplicationListItem[]) {
  const groups = new Map<string, ApplicationListItem[]>()
  records.forEach((item) => {
    const key = getApplicationGroupKey(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  })

  return Array.from(groups.values())
    .map((group) => {
      const submissions = [...group].sort(compareApplicationSubmittedAt)
      const [latest, ...history] = submissions
      return {
        ...latest,
        submissionCount: submissions.length,
        children: history.length ? history.map((item) => ({ ...item, isHistory: true })) : undefined,
      }
    })
    .sort(compareApplicationSubmittedAt)
}

function getApplicationGroupKey(item: ApplicationListItem) {
  const start = normalizeComparableTime(item.startDate)
  const end = normalizeComparableTime(item.endDate)
  if (!start || !end) return `single:${item.instanceId}`
  return `${item.templateCode || item.businessType}:${start}:${end}`
}

function normalizeComparableTime(value: unknown) {
  if (!value) return ''
  if (typeof value === 'number' || /^\d{12,}$/.test(String(value))) {
    const timestamp = Number(value)
    return Number.isNaN(timestamp) ? '' : String(timestamp)
  }
  const timestamp = new Date(String(value).replace(' ', 'T')).getTime()
  return Number.isNaN(timestamp) ? '' : String(timestamp)
}

function compareApplicationSubmittedAt(left: ApplicationListItem, right: ApplicationListItem) {
  return getSubmittedTimestamp(right) - getSubmittedTimestamp(left)
}

function getSubmittedTimestamp(item: ApplicationListItem) {
  const timestamp = normalizeComparableTime(item.submittedAt || item.time)
  return timestamp ? Number(timestamp) : 0
}

export function getWorkflowBusinessItems(detail: WorkflowDetail): BusinessItem[] {
  const formData = detail.formData || {}
  const templateCode = String(detail.templateCode || '').toUpperCase()
  const preferredKeys = TEMPLATE_FIELD_ORDER[templateCode] || []
  const keys = Object.keys(formData)
  const orderedKeys = [...preferredKeys.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferredKeys.includes(key))]

  return orderedKeys
    .filter((key) => !HIDDEN_FIELDS.has(key))
    .filter((key) => !(key === 'title' && formData[key] === detail.title))
    .filter((key) => hasDisplayValue(formData[key]))
    .map((key) => ({
      key,
      label: FIELD_LABELS[key] || labelizeKey(key),
      value: formatBusinessValue(key, formData[key]),
      multiline: ['reason', 'description', 'remark', 'purpose', 'content'].includes(key) || typeof formData[key] === 'object',
    }))
}

export function mapTimeline(nodes: WorkflowTimelineNode[] = []): TimelineEntry[] {
  const result: TimelineEntry[] = []
  nodes.forEach((node, nodeIndex) => {
    if (node.actions?.length) {
      node.actions.forEach((action, actionIndex) => {
        result.push(mapAction(node, action, `${nodeIndex}-${actionIndex}`))
      })
      return
    }
    result.push({
      key: String(nodeIndex),
      nodeName: node.nodeName || '流程节点',
      handler: node.actorName || '待审批人确认',
      action: getActionLabel(node.actionType),
      opinion: node.comment || '',
      time: formatDateTime(node.actedAt || node.enteredAt),
      type: getActionType(node.actionType),
    })
  })
  return result
}

function mapAction(node: WorkflowTimelineNode, action: WorkflowAction, key: string): TimelineEntry {
  const unapproved = action.todoStatus === 'CANCELLED' && action.actionType === 'CANCELLED' && action.comment === '会签已关闭'
  return {
    key,
    nodeName: node.nodeName || '流程节点',
    handler: action.actorName || (action.actorId ? `用户 #${action.actorId}` : '待审批人确认'),
    action: unapproved ? '未审批' : getActionLabel(action.actionType),
    opinion: unapproved ? '' : action.comment || '',
    time: unapproved ? '--' : formatDateTime(action.actionAt),
    type: unapproved ? 'default' : getActionType(action.actionType),
  }
}

function getActionLabel(action?: string) {
  const map: Record<string, string> = {
    APPROVE: '同意通过', COUNTERSIGN_APPROVE: '会签同意', REJECT: '拒绝关闭',
    AUTO_REJECT: '系统超时拒绝', RETURN: '退回上一步', ESCALATE: '上升股东会签',
    ASSIGN_OWNER: '指派负责人', TRANSFER: '转办', TRANSFER_RD: '转研发经理',
    CONFIRM: '确认执行', CANCEL: '撤销申请', CANCELLED: '已关闭', PENDING: '待处理',
    ASSIGN: '指派负责人', RESOLVE: '提交处理结果', ACCEPT: '确认验收',
  }
  return map[action || ''] || action || '等待处理'
}

function getActionType(action?: string): StatusTagType {
  if (['REJECT', 'CANCEL', 'CANCELLED'].includes(action || '')) return 'error'
  if (['AUTO_REJECT', 'RETURN'].includes(action || '')) return 'warning'
  if (['APPROVE', 'COUNTERSIGN_APPROVE', 'CONFIRM', 'ASSIGN_OWNER', 'ASSIGN', 'RESOLVE', 'ACCEPT'].includes(action || '')) return 'success'
  return action === 'PENDING' ? 'default' : 'info'
}

function hasDisplayValue(value: unknown) {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (Array.isArray(value)) return value.length > 0
  return true
}

function labelizeKey(key: string) {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (char) => char.toUpperCase())
}

function formatBusinessValue(key: string, value: unknown): string {
  if (VALUE_LABELS[key]?.[String(value)]) return VALUE_LABELS[key][String(value)]
  if (key === 'receivers' && Array.isArray(value)) {
    return value.map((receiver, index) => {
      if (!receiver || typeof receiver !== 'object') return `${index + 1}. ${String(receiver)}`
      const item = receiver as Record<string, unknown>
      const title = item.subTaskTitle || item.title || `子任务 ${index + 1}`
      const description = item.subTaskDescription || item.description
      const deadline = item.deliveryDate ? `，截止 ${formatDateTime(item.deliveryDate)}` : ''
      return `${index + 1}. ${title}${description ? `：${description}` : ''}${deadline}`
    }).join('\n')
  }
  if (key === 'leaveDays' || key === 'days') return `${value} 天`
  if (key === 'overtimeHours') return `${value} 小时`
  if (/amount|Amount|totalAmount/.test(key)) {
    const number = Number(value)
    return Number.isNaN(number) ? String(value) : `¥${number.toFixed(2)}`
  }
  if (/Date|At|Time/.test(key)) return formatDateTime(value)
  if (Array.isArray(value)) return value.map((item) => typeof item === 'object' ? JSON.stringify(item) : String(item)).join('\n')
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}

import type { FormRules, SelectOption } from 'naive-ui'
import type { LeavePayload } from '@/api/leave'
import type { OvertimePayload } from '@/api/overtime'
import { formatLocalDateTime } from '@/utils/dateTime'

export type ApplicationKind = 'leave' | 'overtime'
export type FormValue = string | number | null
export type ApplicationFormModel = Record<string, FormValue>

export interface ApplicationField {
  key: string
  label: string
  type: 'text' | 'select' | 'datetime' | 'number' | 'textarea'
  placeholder: string
  span?: 1 | 2
  options?: SelectOption[]
  step?: number
  precision?: number
  help?: string
  maxlength?: number
}

export interface ApplicationFormConfig {
  kind: ApplicationKind
  templateCode: string
  eyebrow: string
  title: string
  description: string
  submitLabel: string
  fields: ApplicationField[]
  initialForm: ApplicationFormModel
  rules: FormRules
  validate: (form: ApplicationFormModel) => string | null
  buildPayload: (
    form: ApplicationFormModel,
    attachmentIds: Array<number | string>,
  ) => LeavePayload | OvertimePayload
}

const required = (message: string, trigger: Array<'blur' | 'change'> = ['blur', 'change']) => ({
  required: true,
  message,
  trigger,
})

const requiredNumber = (message: string, trigger: Array<'blur' | 'change'> = ['blur', 'change']) => ({
  ...required(message, trigger),
  type: 'number' as const,
})

const leaveTypeOptions: SelectOption[] = [
  { label: '年假', value: 'ANNUAL' },
  { label: '病假', value: 'SICK' },
  { label: '事假', value: 'PERSONAL' },
  { label: '婚假', value: 'MARRIAGE' },
  { label: '产假', value: 'MATERNITY' },
  { label: '其他', value: 'OTHER' },
]

function validateDateRange(form: ApplicationFormModel) {
  const startDate = Number(form.startDate)
  const endDate = Number(form.endDate)
  if (!startDate || !endDate) return '请选择完整的开始和结束时间'
  if (endDate <= startDate) return '结束时间必须晚于开始时间'
  return null
}

export const leaveFormConfig: ApplicationFormConfig = {
  kind: 'leave',
  templateCode: 'HR_LEAVE',
  eyebrow: '人事流程 / LEAVE',
  title: '请假申请',
  description: '填写请假时间与事由。5 天及以下进入人事记录，超过 5 天进入股东会签。',
  submitLabel: '提交请假申请',
  initialForm: {
    title: '',
    leaveType: null,
    startDate: null,
    endDate: null,
    leaveDays: null,
    reason: '',
  },
  fields: [
    { key: 'title', label: '标题事项', type: 'text', placeholder: '例如：7 月年假申请', span: 2, maxlength: 80 },
    { key: 'leaveType', label: '请假类型', type: 'select', placeholder: '请选择请假类型', options: leaveTypeOptions },
    { key: 'leaveDays', label: '请假天数', type: 'number', placeholder: '支持 0.5 天', step: 0.5, precision: 1, help: '请按实际工作日填写，支持半天。' },
    { key: 'startDate', label: '开始时间', type: 'datetime', placeholder: '请选择开始时间' },
    { key: 'endDate', label: '结束时间', type: 'datetime', placeholder: '请选择结束时间' },
    { key: 'reason', label: '请假说明', type: 'textarea', placeholder: '请说明请假原因及工作交接安排', span: 2, maxlength: 200 },
  ],
  rules: {
    title: required('请输入标题事项'),
    leaveType: required('请选择请假类型', ['change']),
    startDate: requiredNumber('请选择开始时间', ['change']),
    endDate: requiredNumber('请选择结束时间', ['change']),
    leaveDays: requiredNumber('请输入请假天数', ['blur', 'change']),
    reason: required('请输入请假说明'),
  },
  validate(form) {
    const dateError = validateDateRange(form)
    if (dateError) return dateError
    if (Number(form.leaveDays) <= 0) return '请假天数必须大于 0'
    return null
  },
  buildPayload(form, attachmentIds) {
    return {
      title: String(form.title).trim(),
      leaveType: String(form.leaveType),
      startDate: formatLocalDateTime(Number(form.startDate)),
      endDate: formatLocalDateTime(Number(form.endDate)),
      leaveDays: Number(form.leaveDays),
      reason: String(form.reason).trim(),
      attachmentIds,
    }
  },
}

export const overtimeFormConfig: ApplicationFormConfig = {
  kind: 'overtime',
  templateCode: 'HR_OVERTIME',
  eyebrow: '人事流程 / OVERTIME',
  title: '加班申请',
  description: '选择起止时间后系统自动核算小时数，可按实际情况修正，审批后进入人事备案。',
  submitLabel: '提交加班申请',
  initialForm: {
    title: '',
    startDate: null,
    endDate: null,
    overtimeHours: null,
    content: '',
  },
  fields: [
    { key: 'title', label: '标题事项', type: 'text', placeholder: '例如：项目上线加班申请', span: 2, maxlength: 80 },
    { key: 'startDate', label: '开始时间', type: 'datetime', placeholder: '请选择开始时间' },
    { key: 'endDate', label: '结束时间', type: 'datetime', placeholder: '请选择结束时间' },
    { key: 'overtimeHours', label: '加班小时数', type: 'number', placeholder: '选择时间后自动计算', span: 2, step: 0.1, precision: 1, help: '自动计算后仍可按实际考勤修改。' },
    { key: 'content', label: '加班内容', type: 'textarea', placeholder: '请说明加班事项与预期完成内容', span: 2, maxlength: 200 },
  ],
  rules: {
    title: required('请输入标题事项'),
    startDate: requiredNumber('请选择开始时间', ['change']),
    endDate: requiredNumber('请选择结束时间', ['change']),
    overtimeHours: requiredNumber('请选择有效的加班起止时间', ['blur', 'change']),
    content: required('请输入加班内容'),
  },
  validate(form) {
    const dateError = validateDateRange(form)
    if (dateError) return dateError
    if (Number(form.overtimeHours) <= 0) return '加班小时数必须大于 0'
    return null
  },
  buildPayload(form, attachmentIds) {
    return {
      title: String(form.title).trim(),
      startDate: formatLocalDateTime(Number(form.startDate)),
      endDate: formatLocalDateTime(Number(form.endDate)),
      overtimeHours: Number(form.overtimeHours),
      content: String(form.content).trim(),
      attachmentIds,
    }
  },
}

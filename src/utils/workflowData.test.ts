import { describe, expect, it } from 'vitest'
import {
  enrichApplicationTimeRanges,
  formatApplicationOvertimeRange,
  getStatusMeta,
  getWorkflowBusinessItems,
  groupApplicationsByTimeRange,
  mapTimeline,
  normalizeInitiatedPage,
} from './workflowData'

describe('workflowData', () => {
  it('规范化所有业务类型的我的申请分页数据', () => {
    const result = normalizeInitiatedPage({
      code: 200,
      data: {
        total: 2,
        records: [
          {
            id: 1,
            instanceId: 101,
            templateCode: 'FIN_REIMBURSEMENT',
            title: '差旅报销',
            instanceStatus: 'RUNNING',
            createdAt: '2026-07-13T10:30:00',
          },
          {
            id: 2,
            instanceId: 102,
            templateCode: 'OFFICE_SEAL',
            title: '合同用章',
            instanceStatus: 'COMPLETED',
          },
        ],
      },
    })

    expect(result.total).toBe(2)
    expect(result.records[0]).toMatchObject({
      instanceId: 101,
      businessType: '对内财务报销',
      status: { label: '审批中', type: 'warning' },
      time: '2026-07-13 10:30',
    })
    expect(result.records[1].businessType).toBe('用章申请')
    expect(result.records[1].status.label).toBe('已完成')
  })

  it('把通用 formData 转换为中文业务字段', () => {
    const items = getWorkflowBusinessItems({
      title: '年假申请',
      templateCode: 'HR_LEAVE',
      formData: {
        title: '年假申请',
        leaveType: 'ANNUAL',
        startDate: '2026-07-14T09:00:00',
        endDate: '2026-07-14T18:00:00',
        leaveDays: 1,
        reason: '个人事务',
        attachmentIds: [1],
      },
    })

    expect(items.map((item) => item.label)).toEqual([
      '请假类型', '开始时间', '结束时间', '请假天数', '申请说明',
    ])
    expect(items.map((item) => item.value)).toEqual([
      '年假', '2026-07-14 09:00', '2026-07-14 18:00', '1 天', '个人事务',
    ])
  })

  it('映射会签动作和未审批节点', () => {
    const timeline = mapTimeline([
      {
        nodeName: '部门审批',
        actions: [
          { actorName: '张三', actionType: 'APPROVE', actionAt: '2026-07-13T12:00:00' },
          { actorName: '李四', actionType: 'CANCELLED', todoStatus: 'CANCELLED', comment: '会签已关闭' },
        ],
      },
    ])

    expect(timeline[0]).toMatchObject({ handler: '张三', action: '同意通过', type: 'success' })
    expect(timeline[1]).toMatchObject({ handler: '李四', action: '未审批', type: 'default', time: '--' })
  })

  it('覆盖流程终态标签', () => {
    expect(getStatusMeta('REJECTED')).toEqual({ label: '已拒绝', type: 'error' })
    expect(getStatusMeta('CANCELLED')).toEqual({ label: '已撤销', type: 'default' })
  })

  it('合并相同类型和时间范围的重新提交记录，并保留历史记录', () => {
    const records = groupApplicationsByTimeRange([
      {
        id: 1, instanceId: 101, title: '7 月 15 日加班', businessType: '加班申请', templateCode: 'HR_OVERTIME',
        summary: '', status: getStatusMeta('REJECTED'), time: '2026-07-14 09:00',
        submittedAt: '2026-07-14T09:00:00', startDate: '2026-07-15T18:00:00', endDate: '2026-07-15T21:00:00', applicantActions: [],
      },
      {
        id: 2, instanceId: 102, title: '7 月 15 日加班', businessType: '加班申请', templateCode: 'HR_OVERTIME',
        summary: '', status: getStatusMeta('RUNNING'), time: '2026-07-14 10:00',
        submittedAt: '2026-07-14T10:00:00', startDate: '2026-07-15T18:00:00', endDate: '2026-07-15T21:00:00', applicantActions: [],
      },
      {
        id: 3, instanceId: 103, title: '另一段加班', businessType: '加班申请', templateCode: 'HR_OVERTIME',
        summary: '', status: getStatusMeta('RUNNING'), time: '2026-07-14 11:00',
        submittedAt: '2026-07-14T11:00:00', startDate: '2026-07-16T18:00:00', endDate: '2026-07-16T21:00:00', applicantActions: [],
      },
    ])

    expect(records).toHaveLength(2)
    const resubmitted = records.find((item) => item.instanceId === 102)
    expect(resubmitted).toMatchObject({ submissionCount: 2, status: { label: '审批中' } })
    expect(resubmitted?.children?.[0]).toMatchObject({ instanceId: 101, isHistory: true, status: { label: '已拒绝' } })
  })

  it('使用加班业务记录补齐流程申请的时间范围', () => {
    const [record] = enrichApplicationTimeRanges([
      {
        id: 1, instanceId: 101, title: '加班', businessType: '加班申请', templateCode: 'HR_OVERTIME',
        summary: '', status: getStatusMeta('RUNNING'), time: '2026-07-14 10:00', applicantActions: [],
      },
    ], new Map([['101', { startDate: '2026-07-15T18:00:00', endDate: '2026-07-15T21:00:00' }]]))

    expect(record).toMatchObject({ startDate: '2026-07-15T18:00:00', endDate: '2026-07-15T21:00:00' })
  })

  it('只为加班申请展示开始和结束时间', () => {
    expect(formatApplicationOvertimeRange({
      templateCode: 'HR_OVERTIME', startDate: '2026-07-16T18:30:00', endDate: '2026-07-16T21:30:00',
    })).toBe('2026-07-16 18:30 至 2026-07-16 21:30')
    expect(formatApplicationOvertimeRange({
      templateCode: 'HR_LEAVE', startDate: '2026-07-16T09:00:00', endDate: '2026-07-16T18:00:00',
    })).toBe('--')
  })

  it('覆盖用户端的全部业务类型', () => {
    const expectedTypes = {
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

    const result = normalizeInitiatedPage({
      code: 200,
      data: {
        total: Object.keys(expectedTypes).length,
        records: Object.keys(expectedTypes).map((templateCode, index) => ({
          instanceId: index + 1,
          templateCode,
          title: `${templateCode} 申请`,
        })),
      },
    })

    expect(Object.fromEntries(result.records.map((item) => [item.templateCode, item.businessType])))
      .toEqual(expectedTypes)
  })

  it('把任务子项转换为可读文本', () => {
    const items = getWorkflowBusinessItems({
      templateCode: 'TASK_ASSIGN',
      formData: {
        taskType: 'DELIVERY',
        priority: 1,
        deliveryDate: '2026-07-20T18:00:00',
        receivers: [
          { subTaskTitle: '整理验收清单', subTaskDescription: '覆盖关键流程' },
        ],
      },
    })

    expect(items.map((item) => item.value)).toEqual([
      '交付任务', '重要', '2026-07-20 18:00', '1. 整理验收清单：覆盖关键流程',
    ])
  })
})

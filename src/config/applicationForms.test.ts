import { describe, expect, it } from 'vitest'
import { leaveFormConfig, overtimeFormConfig } from './applicationForms'

describe('application form payloads', () => {
  it('数值型必填字段使用 number 规则', () => {
    expect(leaveFormConfig.rules.startDate).toMatchObject({ required: true, type: 'number' })
    expect(leaveFormConfig.rules.endDate).toMatchObject({ required: true, type: 'number' })
    expect(leaveFormConfig.rules.leaveDays).toMatchObject({ required: true, type: 'number' })
    expect(overtimeFormConfig.rules.startDate).toMatchObject({ required: true, type: 'number' })
    expect(overtimeFormConfig.rules.endDate).toMatchObject({ required: true, type: 'number' })
    expect(overtimeFormConfig.rules.overtimeHours).toMatchObject({ required: true, type: 'number' })
  })

  it('构建请假申请载荷并保留半天', () => {
    const payload = leaveFormConfig.buildPayload({
      title: ' 年假申请 ',
      leaveType: 'ANNUAL',
      startDate: new Date(2026, 6, 13, 9, 0).getTime(),
      endDate: new Date(2026, 6, 13, 13, 0).getTime(),
      leaveDays: 0.5,
      reason: ' 处理个人事务 ',
    }, [11])

    expect(payload).toEqual({
      title: '年假申请',
      leaveType: 'ANNUAL',
      startDate: '2026-07-13T09:00:00',
      endDate: '2026-07-13T13:00:00',
      leaveDays: 0.5,
      reason: '处理个人事务',
      attachmentIds: [11],
    })
  })

  it('构建加班申请载荷并转换小时数', () => {
    const payload = overtimeFormConfig.buildPayload({
      title: '上线支持',
      startDate: new Date(2026, 6, 13, 18, 30).getTime(),
      endDate: new Date(2026, 6, 13, 22, 0).getTime(),
      overtimeHours: '3.5',
      content: '生产上线保障',
    }, [])

    expect(payload).toMatchObject({
      overtimeHours: 3.5,
      attachmentIds: [],
    })
  })

  it('阻止非法时间范围', () => {
    expect(leaveFormConfig.validate({ startDate: 2000, endDate: 1000, leaveDays: 1 })).toBe('结束时间必须晚于开始时间')
  })
})

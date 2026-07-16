import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import {
  create,
  NButton,
  NConfigProvider,
  NDatePicker,
  NDialogProvider,
  NInput,
  NInputNumber,
  NMessageProvider,
  NForm,
  NFormItem,
  NIcon,
  NSelect,
  NTooltip,
  NUpload,
  NUploadDragger,
} from 'naive-ui'
import { describe, expect, it, vi } from 'vitest'
import { overtimeFormConfig } from '@/config/applicationForms'
import ApplicationForm from './ApplicationForm.vue'

describe('ApplicationForm', () => {
  it('accepts populated overtime date and number controls', async () => {
    const submit = vi.fn().mockResolvedValue({ data: { id: 1 } })
    const Host = defineComponent({
      setup: () => () => h(NConfigProvider, null, {
        default: () => h(NDialogProvider, null, {
          default: () => h(NMessageProvider, null, {
            default: () => h(ApplicationForm, { config: overtimeFormConfig, submit }),
          }),
        }),
      }),
    })
    const naive = create({ components: [
      NButton, NDatePicker, NForm, NFormItem, NIcon, NInput, NInputNumber,
      NSelect, NTooltip, NUpload, NUploadDragger,
    ] })
    const wrapper = mount(Host, { attachTo: document.body, global: { plugins: [naive] } })
    const inputs = wrapper.findAllComponents(NInput)
    const dates = wrapper.findAllComponents(NDatePicker)
    const hours = wrapper.findComponent(NInputNumber)

    const title = inputs.find((input) => input.props('placeholder') === '例如：项目上线加班申请')!
    const content = inputs.find((input) => input.props('placeholder') === '请说明加班事项与预期完成内容')!
    await title.vm.$emit('update:value', '加班')
    await dates[0].vm.$emit('update:value', new Date(2026, 6, 6, 18, 30).getTime())
    await dates[1].vm.$emit('update:value', new Date(2026, 6, 6, 22, 0).getTime())
    await content.vm.$emit('update:value', '客户端问题处理')
    await nextTick()

    expect(hours.props('value')).toBe(3.5)
    const button = wrapper.findAll('button').find((item) => item.text().includes('提交加班申请'))
    await button!.trigger('click')

    await nextTick()
    expect(wrapper.text()).not.toContain('请选择开始时间')
    expect(wrapper.text()).not.toContain('请选择结束时间')
    expect(wrapper.text()).not.toContain('请选择有效的加班起止时间')
    expect(wrapper.text()).not.toContain('请输入标题事项')
    expect(wrapper.text()).not.toContain('请输入加班内容')
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce())
    wrapper.unmount()
  })
})

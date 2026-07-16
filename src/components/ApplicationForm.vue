<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, shallowRef, watch } from 'vue'
import { CheckmarkCircleOutline, InformationCircleOutline, ShieldCheckmarkOutline } from '@vicons/ionicons5'
import { useDialog, useMessage, type FormInst } from 'naive-ui'
import type { ApiResponse } from '@/api/request'
import type { ApplicationResult } from '@/api/leave'
import type {
  ApplicationFormConfig,
  ApplicationFormModel,
} from '@/config/applicationForms'
import { useApplicationDraft } from '@/composables/useApplicationDraft'
import { calculateOvertimeHours } from '@/utils/overtimeHours'
import { buildResubmitForm, clearResubmitDraft, loadResubmitDraft } from '@/utils/resubmitDraft'
import AttachmentUpload from '@/components/AttachmentUpload.vue'

const props = defineProps<{
  config: ApplicationFormConfig
  submit: (payload: unknown) => Promise<ApiResponse<ApplicationResult>>
  resubmitKey?: string
}>()

const message = useMessage()
const dialog = useDialog()
const formRef = shallowRef<FormInst | null>(null)
const uploadRef = shallowRef<InstanceType<typeof AttachmentUpload> | null>(null)
const submitting = shallowRef(false)
const uploading = shallowRef(false)
const attachmentIds = shallowRef<Array<number | string>>([])
const initialForm = JSON.parse(JSON.stringify(props.config.initialForm)) as ApplicationFormModel
const form = reactive<ApplicationFormModel>(JSON.parse(JSON.stringify(initialForm)))
const draft = useApplicationDraft(props.config.templateCode, initialForm)
let saveTimer: ReturnType<typeof setTimeout> | null = null
let suspendDraft = false
let isResubmitting = false

watch(
  () => [form.startDate, form.endDate],
  ([startDate, endDate], previous) => {
    if (props.config.kind !== 'overtime') return
    if (previous && startDate === previous[0] && endDate === previous[1]) return
    form.overtimeHours = calculateOvertimeHours(Number(startDate) || null, Number(endDate) || null)
  },
)

watch(
  form,
  () => {
    if (suspendDraft) return
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => draft.saveDraft(form), 900)
  },
  { deep: true },
)

onMounted(() => {
  if (props.resubmitKey) {
    const resubmitDraft = loadResubmitDraft(props.resubmitKey)
    if (resubmitDraft) {
      Object.assign(form, buildResubmitForm(initialForm, resubmitDraft))
      isResubmitting = true
      return
    }
  }
  const savedDraft = draft.readDraft()
  if (!savedDraft?.formData) return
  dialog.warning({
    title: '发现未提交的草稿',
    content: '是否恢复上次填写的内容？附件需要重新选择。',
    positiveText: '恢复草稿',
    negativeText: '丢弃',
    onPositiveClick: () => Object.assign(form, savedDraft.formData),
    onNegativeClick: draft.clearDraft,
  })
})

onBeforeUnmount(() => {
  if (saveTimer) clearTimeout(saveTimer)
  if (!suspendDraft) draft.saveDraft(form)
})

function setAttachmentIds(ids: Array<number | string>) {
  attachmentIds.value = ids
}

async function resetForm() {
  suspendDraft = true
  Object.assign(form, JSON.parse(JSON.stringify(initialForm)))
  attachmentIds.value = []
  uploadRef.value?.clear()
  formRef.value?.restoreValidation()
  draft.clearDraft()
  await nextTick()
  suspendDraft = false
}

async function handleSubmit() {
  if (uploading.value) {
    message.warning('附件仍在上传，请完成后再提交')
    return
  }

  try {
    await formRef.value?.validate()
  } catch {
    message.warning('请完成所有必填项')
    return
  }

  const validationError = props.config.validate(form)
  if (validationError) {
    message.warning(validationError)
    return
  }

  submitting.value = true
  try {
    const response = await props.submit(props.config.buildPayload(form, attachmentIds.value))
    suspendDraft = true
    draft.clearDraft()
    if (props.resubmitKey) clearResubmitDraft(props.resubmitKey)
    const applicationId = response.data?.id || response.data?.workflowInstanceId
    dialog.success({
      title: '申请已提交',
      content: applicationId
        ? `系统已受理本次申请，编号：${applicationId}`
        : '系统已受理本次申请，可继续发起新的申请。',
      positiveText: '继续申请',
      icon: () => null,
      onPositiveClick: resetForm,
      onClose: resetForm,
    })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="application-page">
    <header class="application-heading">
      <div>
        <p class="application-eyebrow">{{ config.eyebrow }}</p>
        <h1>{{ config.title }}</h1>
        <p class="application-description">{{ config.description }}</p>
      </div>
      <div class="process-rail" aria-label="申请流程">
        <span class="rail-step is-active"><b>01</b> 填写</span>
        <i />
        <span class="rail-step"><b>02</b> 审批</span>
        <i />
        <span class="rail-step"><b>03</b> 归档</span>
      </div>
    </header>

    <n-form ref="formRef" :model="form" :rules="config.rules" label-placement="top" size="medium">
      <section class="form-section">
        <div class="section-heading">
          <div class="section-index">01</div>
          <div>
            <h2>基本信息</h2>
            <p>带星号的项目为必填内容</p>
          </div>
        </div>

        <div class="form-grid">
          <n-form-item
            v-for="field in config.fields"
            :key="field.key"
            :path="field.key"
            :label="field.label"
            :class="{ 'is-wide': field.span === 2 }"
          >
            <n-input
              v-if="field.type === 'text'"
              v-model:value="form[field.key]"
              :placeholder="field.placeholder"
              :maxlength="field.maxlength"
              clearable
            />
            <n-select
              v-else-if="field.type === 'select'"
              v-model:value="form[field.key]"
              :placeholder="field.placeholder"
              :options="field.options"
              clearable
            />
            <n-date-picker
              v-else-if="field.type === 'datetime'"
              v-model:value="form[field.key]"
              type="datetime"
              :placeholder="field.placeholder"
              format="yyyy-MM-dd HH:mm"
              clearable
              style="width: 100%"
            />
            <div v-else-if="field.type === 'number'" class="number-field">
              <n-input-number
                v-model:value="form[field.key]"
                :placeholder="field.placeholder"
                :step="field.step"
                :precision="field.precision"
                :min="0"
                clearable
                style="width: 100%"
              >
                <template #suffix>{{ config.kind === 'leave' ? '天' : '小时' }}</template>
              </n-input-number>
              <n-tooltip v-if="field.help" trigger="hover">
                <template #trigger>
                  <n-button quaternary circle size="small" aria-label="查看填写说明">
                    <template #icon><n-icon :component="InformationCircleOutline" /></template>
                  </n-button>
                </template>
                {{ field.help }}
              </n-tooltip>
            </div>
            <n-input
              v-else-if="field.type === 'textarea'"
              v-model:value="form[field.key]"
              type="textarea"
              :placeholder="field.placeholder"
              :maxlength="field.maxlength"
              :autosize="{ minRows: 4, maxRows: 7 }"
              show-count
            />
          </n-form-item>
        </div>
      </section>

      <section class="form-section attachment-section">
        <div class="section-heading">
          <div class="section-index">02</div>
          <div>
            <h2>支持材料 <span>选填</span></h2>
            <p>上传审批人需要查看的文件或图片</p>
          </div>
        </div>
        <AttachmentUpload
          ref="uploadRef"
          @change="setAttachmentIds"
          @uploading="uploading = $event"
        />
      </section>

      <footer class="form-actions">
        <div class="security-note">
          <n-icon :component="ShieldCheckmarkOutline" size="18" />
          <span>内容将通过加密连接提交至 OA 审批流程</span>
        </div>
        <n-button type="primary" size="large" :loading="submitting" @click="handleSubmit">
          <template #icon><n-icon :component="CheckmarkCircleOutline" /></template>
          {{ config.submitLabel }}
        </n-button>
      </footer>
    </n-form>
  </section>
</template>

<style scoped>
.application-page {
  width: 100%;
  padding: 18px 20px 40px;
}

.application-heading {
  min-height: 96px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 16px;
  padding: 18px 20px;
  border: 1px solid #dfe5ef;
  border-radius: 7px;
  background: #ffffff;
}

.application-eyebrow {
  display: none;
}

.application-heading h1 {
  margin: 0;
  color: #1f2937;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0;
}

.application-description {
  max-width: 650px;
  margin: 6px 0 0;
  color: #7b879a;
  font-size: 13px;
  line-height: 1.6;
}

.process-rail {
  min-width: 280px;
  display: flex;
  align-items: center;
  padding-bottom: 4px;
}

.process-rail i {
  height: 1px;
  flex: 1;
  margin: 0 9px;
  background: #d6dde4;
}

.rail-step {
  color: #98a1aa;
  font-size: 11px;
  white-space: nowrap;
}

.rail-step b {
  display: block;
  margin-bottom: 3px;
  font-size: 10px;
  font-weight: 700;
}

.rail-step.is-active {
  color: #3167f4;
  font-weight: 700;
}

.form-section {
  padding: 22px 24px 26px;
  border: 1px solid #dfe5ea;
  border-bottom: 0;
  background: #fff;
}

.form-section:first-child {
  border-radius: 7px 7px 0 0;
}

.attachment-section {
  border-top-color: #e7ebef;
}

.section-heading {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-bottom: 24px;
}

.section-index {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  color: #3167f4;
  border: 1px solid #c9d6fb;
  border-radius: 50%;
  background: #f3f6ff;
  font-size: 10px;
  font-weight: 750;
}

.section-heading h2 {
  margin: 0;
  color: #24303b;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
}

.section-heading h2 span {
  margin-left: 5px;
  color: #8b949e;
  font-size: 11px;
  font-weight: 500;
}

.section-heading p {
  margin: 4px 0 0;
  color: #8a949e;
  font-size: 12px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 24px;
}

.form-grid .is-wide {
  grid-column: 1 / -1;
}

.number-field {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 4px;
}

.form-actions {
  min-height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 16px 22px;
  border: 1px solid #dfe5ea;
  border-radius: 0 0 7px 7px;
  background: #f8fafb;
}

.security-note {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #75808b;
  font-size: 12px;
}

@media (max-width: 900px) {
  .application-page {
    padding: 14px 14px 36px;
  }

  .application-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .process-rail {
    width: 100%;
  }
}

@media (max-width: 680px) {
  .application-page {
    padding: 12px 12px 28px;
  }

  .application-heading {
    min-height: 0;
    gap: 18px;
    margin-bottom: 12px;
    padding: 18px 16px;
  }

  .application-heading h1 {
    font-size: 20px;
  }

  .process-rail {
    min-width: 0;
  }

  .process-rail i {
    margin: 0 7px;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }

  .form-grid .is-wide {
    grid-column: auto;
  }

  .form-section {
    padding: 20px 16px;
  }

  .form-actions {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
  }

  .form-actions :deep(.n-button) {
    width: 100%;
  }
}
</style>

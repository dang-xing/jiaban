<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDialog, useMessage } from 'naive-ui'
import {
  ArrowBackOutline,
  AttachOutline,
  DownloadOutline,
  RefreshOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import {
  cancelWorkflow,
  downloadAttachment,
  getWorkflowDetail,
  type WorkflowAttachment,
  type WorkflowDetail,
} from '@/api/workflow'
import {
  formatDateTime,
  getStatusMeta,
  getWorkflowBusinessItems,
  mapTimeline,
} from '@/utils/workflowData'
import { buildResubmitKey, saveResubmitDraft } from '@/utils/resubmitDraft'

const route = useRoute()
const router = useRouter()
const dialog = useDialog()
const message = useMessage()
const detail = shallowRef<WorkflowDetail | null>(null)
const loading = shallowRef(false)
const canceling = shallowRef(false)
const downloadingId = shallowRef<number | string | null>(null)

const instanceId = computed(() => String(route.params.id || ''))
const status = computed(() => getStatusMeta(detail.value?.instanceStatus || detail.value?.bizStatus))
const businessItems = computed(() => detail.value ? getWorkflowBusinessItems(detail.value) : [])
const timeline = computed(() => mapTimeline(detail.value?.timeline || []))
const attachments = computed(() => detail.value?.attachments || [])
const canCancel = computed(() => detail.value?.applicantActions?.includes('CANCEL') === true)
const canResubmit = computed(() => detail.value?.applicantActions?.includes('RESUBMIT') === true)
const resubmitPath = computed(() => {
  const templateCode = detail.value?.templateCode
  if (templateCode === 'HR_OVERTIME') return '/overtime'
  if (templateCode === 'HR_LEAVE') return '/leave'
  return ''
})

async function fetchDetail() {
  if (!instanceId.value) return
  loading.value = true
  try {
    const response = await getWorkflowDetail(instanceId.value)
    detail.value = response.data || null
  } catch {
    // 请求层已统一展示错误提示，保留当前详情便于用户重试。
  } finally {
    loading.value = false
  }
}

function handleCancel() {
  if (!detail.value || !canCancel.value) return
  dialog.warning({
    title: '撤销申请',
    content: '撤销后审批流程将关闭，确定撤销当前申请吗？',
    positiveText: '确认撤销',
    negativeText: '暂不撤销',
    onPositiveClick: async () => {
      canceling.value = true
      try {
        await cancelWorkflow(detail.value?.instanceId || instanceId.value)
        message.success('申请已撤销')
        await fetchDetail()
      } catch {
        // 请求层已统一展示错误提示。
      } finally {
        canceling.value = false
      }
    },
  })
}

function handleResubmit() {
  if (!detail.value || !canResubmit.value || !resubmitPath.value) {
    message.warning('未配置重新提交入口')
    return
  }
  const sourceId = detail.value.bizId || detail.value.instanceId || instanceId.value
  const key = buildResubmitKey(detail.value.templateCode || '', sourceId)
  saveResubmitDraft(key, {
    templateCode: detail.value.templateCode,
    sourceId,
    detail: detail.value as unknown as Record<string, unknown>,
    formData: detail.value.formData,
  })
  router.push({ path: resubmitPath.value, query: { resubmitKey: key } })
}

async function handleDownload(file: WorkflowAttachment) {
  downloadingId.value = file.id
  try {
    const blob = await downloadAttachment(file.id)
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = file.fileName || file.name || '附件'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(objectUrl)
  } finally {
    downloadingId.value = null
  }
}

function formatFileSize(size?: number) {
  if (!size) return '未知大小'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

onMounted(fetchDetail)
</script>

<template>
  <section class="detail-page">
    <div class="detail-topbar">
      <n-button quaternary @click="router.push('/applications')">
        <template #icon><n-icon :component="ArrowBackOutline" /></template>
        返回我的申请
      </n-button>
      <div class="topbar-actions">
        <n-button secondary :loading="loading" @click="fetchDetail">
          <template #icon><n-icon :component="RefreshOutline" /></template>
          刷新
        </n-button>
        <n-button v-if="canResubmit" type="primary" secondary @click="handleResubmit">
          <template #icon><n-icon :component="RefreshOutline" /></template>
          重新提交
        </n-button>
        <n-button v-if="canCancel" type="error" secondary :loading="canceling" @click="handleCancel">
          <template #icon><n-icon :component="TrashOutline" /></template>
          撤销申请
        </n-button>
      </div>
    </div>

    <n-spin :show="loading">
      <template v-if="detail">
        <header class="detail-heading">
          <div>
            <p class="detail-eyebrow">{{ detail.templateName || detail.templateCode || '业务申请' }}</p>
            <h1>{{ detail.title || detail.instanceNo || '流程详情' }}</h1>
            <p>提交于 {{ formatDateTime(detail.startedAt || detail.createdAt) }}</p>
          </div>
          <n-tag :type="status.type" size="large" :bordered="false">{{ status.label }}</n-tag>
        </header>

        <section class="detail-section overview-section">
          <div class="section-heading">
            <span>01</span>
            <div><h2>流程概览</h2><p>当前申请的流程位置与发起信息</p></div>
          </div>
          <n-descriptions bordered :column="3" label-placement="top">
            <n-descriptions-item label="申请人">{{ detail.applicantName || detail.applicantId || '--' }}</n-descriptions-item>
            <n-descriptions-item label="流程类型">{{ detail.templateName || detail.templateCode || '--' }}</n-descriptions-item>
            <n-descriptions-item label="当前节点">{{ detail.currentNodeName || detail.currentNodeCode || '--' }}</n-descriptions-item>
            <n-descriptions-item label="流程编号">{{ detail.instanceNo || detail.businessKey || detail.instanceId || '--' }}</n-descriptions-item>
            <n-descriptions-item label="当前处理人">{{ detail.currentAssignee || '--' }}</n-descriptions-item>
            <n-descriptions-item label="提交时间">{{ formatDateTime(detail.startedAt || detail.createdAt) }}</n-descriptions-item>
          </n-descriptions>
        </section>

        <section class="detail-section">
          <div class="section-heading">
            <span>02</span>
            <div><h2>申请内容</h2><p>根据业务类型整理的申请字段</p></div>
          </div>
          <div v-if="businessItems.length" class="business-grid">
            <div v-for="item in businessItems" :key="item.key" :class="{ 'is-wide': item.multiline }">
              <label>{{ item.label }}</label>
              <p>{{ item.value }}</p>
            </div>
          </div>
          <n-empty v-else description="该流程未返回可展示的业务字段" />
        </section>

        <section class="detail-section">
          <div class="section-heading">
            <span>03</span>
            <div><h2>附件</h2><p>申请人提交的支持材料</p></div>
          </div>
          <div v-if="attachments.length" class="attachment-list">
            <div v-for="file in attachments" :key="file.id" class="attachment-item">
              <div class="attachment-icon"><n-icon :component="AttachOutline" size="20" /></div>
              <div>
                <strong>{{ file.fileName || file.name || '附件' }}</strong>
                <span>{{ formatFileSize(file.fileSize) }}</span>
              </div>
              <n-button text type="primary" :loading="downloadingId === file.id" @click="handleDownload(file)">
                <template #icon><n-icon :component="DownloadOutline" /></template>
                下载
              </n-button>
            </div>
          </div>
          <n-empty v-else description="本次申请没有附件" />
        </section>

        <section class="detail-section">
          <div class="section-heading">
            <span>04</span>
            <div><h2>审批轨迹</h2><p>流程节点与处理记录</p></div>
          </div>
          <n-timeline v-if="timeline.length" class="workflow-timeline">
            <n-timeline-item
              v-for="entry in timeline"
              :key="entry.key"
              :type="entry.type === 'default' ? undefined : entry.type"
              :title="`${entry.handler} · ${entry.action}`"
              :content="entry.opinion || entry.nodeName"
              :time="entry.time"
            />
          </n-timeline>
          <n-empty v-else description="暂无审批轨迹" />
        </section>
      </template>

      <n-empty v-else-if="!loading" description="没有找到该申请记录" />
    </n-spin>
  </section>
</template>

<style scoped>
.detail-page {
  width: 100%;
  padding: 18px 20px 40px;
}

.detail-topbar {
  min-height: 54px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding: 9px 12px;
  border: 1px solid #dfe5ef;
  border-radius: 7px;
  background: #ffffff;
}

.topbar-actions {
  display: flex;
  gap: 10px;
}

.detail-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 22px 24px;
  color: #ffffff;
  border-radius: 7px 7px 0 0;
  background: #1b2a56;
}

.detail-eyebrow {
  margin: 0 0 8px;
  color: #9fb8ff;
  font-size: 11px;
  font-weight: 750;
  letter-spacing: 0.08em;
}

.detail-heading h1 {
  margin: 0;
  font-size: 22px;
  line-height: 1.3;
}

.detail-heading p:last-child {
  margin: 8px 0 0;
  color: #b7c3df;
  font-size: 12px;
}

.detail-section {
  padding: 22px 24px 26px;
  border: 1px solid #dfe5ea;
  border-top: 0;
  background: #fff;
}

.detail-section:last-child {
  border-radius: 0 0 7px 7px;
}

.section-heading {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-bottom: 22px;
}

.section-heading > span {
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
  line-height: 1.3;
}

.section-heading p {
  margin: 4px 0 0;
  color: #8a949e;
  font-size: 12px;
}

.business-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-top: 1px solid #e5e9ed;
  border-left: 1px solid #e5e9ed;
}

.business-grid > div {
  min-width: 0;
  padding: 14px 16px;
  border-right: 1px solid #e5e9ed;
  border-bottom: 1px solid #e5e9ed;
}

.business-grid > div.is-wide {
  grid-column: 1 / -1;
}

.business-grid label {
  display: block;
  margin-bottom: 6px;
  color: #858f99;
  font-size: 11px;
}

.business-grid p {
  margin: 0;
  color: #27323c;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

.attachment-list {
  border-top: 1px solid #e5e9ed;
}

.attachment-item {
  min-height: 62px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid #e5e9ed;
}

.attachment-icon {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  color: #3167f4;
  border-radius: 5px;
  background: #edf3ff;
}

.attachment-item > div:nth-child(2) {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
}

.attachment-item strong {
  overflow: hidden;
  color: #27323c;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attachment-item span {
  margin-top: 3px;
  color: #929ba4;
  font-size: 11px;
}

.workflow-timeline {
  padding: 4px 6px 0;
}

@media (max-width: 900px) {
  .detail-page {
    padding: 14px 14px 36px;
  }

  .overview-section :deep(.n-descriptions-table-content) {
    min-width: 680px;
  }

  .overview-section :deep(.n-descriptions) {
    overflow-x: auto;
  }
}

@media (max-width: 680px) {
  .detail-page {
    padding: 12px 12px 28px;
  }

  .detail-topbar,
  .detail-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .business-grid {
    grid-template-columns: 1fr;
  }

  .business-grid > div.is-wide {
    grid-column: auto;
  }

  .detail-section {
    padding: 20px 16px;
  }

  .detail-topbar {
    gap: 10px;
    padding: 9px 10px;
  }

  .topbar-actions {
    width: 100%;
  }

  .detail-heading {
    gap: 14px;
    padding: 20px 16px;
  }

  .detail-heading h1 {
    font-size: 20px;
  }
}
</style>

<script setup lang="ts">
import { computed, h, onMounted, reactive, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NTag, useDialog, useMessage, type DataTableColumns } from 'naive-ui'
import {
  AddOutline,
  CalendarOutline,
  CreateOutline,
  PaperPlaneOutline,
  RefreshOutline,
  TimeOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import {
  addLocalOvertimeRecord,
  deleteLocalOvertimeRecord,
  listLocalOvertimeRecords,
  updateLocalOvertimeRecord,
  type LocalOvertimeRecord,
} from '@/db/localOvertime'
import { useUserStore } from '@/store/user'
import {
  buildLocalOvertimeMonthSummaries,
  calculateLocalOvertimeHours,
  findOverlappingLocalOvertime,
  formatLocalOvertimeDate,
  formatLocalOvertimeDateTime,
  formatLocalOvertimeTime,
  getLocalOvertimeOwnerKey,
} from '@/utils/localOvertime'
import { formatHours, formatMonth, getCurrentMonth } from '@/utils/overtimeStatistics'
import { formatLocalDateTime } from '@/utils/dateTime'
import { createOvertime, getAllMyOvertimes, type OvertimeListItem, type OvertimePayload } from '@/api/overtime'
import { buildSystemOvertimeSubmissionMap, getOvertimeTimeRangeKey } from '@/utils/overtimeSubmissionStatus'
import { buildResubmitKey, saveResubmitDraft } from '@/utils/resubmitDraft'

interface LocalOvertimeForm {
  id: number | null
  startAt: number | null
  endAt: number | null
  reason: string
}

const userStore = useUserStore()
const router = useRouter()
const dialog = useDialog()
const message = useMessage()
const records = shallowRef<LocalOvertimeRecord[]>([])
const systemRecords = shallowRef<OvertimeListItem[]>([])
const ownerKey = shallowRef('')
const loading = shallowRef(false)
const submissionRefreshing = shallowRef(false)
const submissionCheckState = shallowRef<'loading' | 'ready' | 'error'>('loading')
const saving = shallowRef(false)
const submittingId = shallowRef<number | null>(null)
const modalVisible = shallowRef(false)
const selectedMonth = shallowRef(getCurrentMonth())
const page = shallowRef(1)
const pageSize = shallowRef(20)
const form = reactive<LocalOvertimeForm>({
  id: null,
  startAt: null,
  endAt: null,
  reason: '',
})

const calculatedHours = computed(() => calculateLocalOvertimeHours(form.startAt, form.endAt))
const monthSummaries = computed(() => buildLocalOvertimeMonthSummaries(records.value))
const monthOptions = computed(() => {
  const months = new Set([getCurrentMonth(), ...monthSummaries.value.map((item) => item.month)])
  return Array.from(months)
    .sort((a, b) => b.localeCompare(a))
    .map((month) => ({ label: formatMonth(month), value: month }))
})
const selectedSummary = computed(() => (
  monthSummaries.value.find((item) => item.month === selectedMonth.value)
  || { month: selectedMonth.value, totalHours: 0, count: 0, averageHours: 0 }
))
const allTimeHours = computed(() => Number(records.value.reduce((total, item) => total + item.hours, 0).toFixed(1)))
const paginatedRecords = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return records.value.slice(start, start + pageSize.value)
})
const modalTitle = computed(() => form.id ? '编辑本地加班' : '新增本地加班')
const systemSubmissionsByTimeRange = computed(() => buildSystemOvertimeSubmissionMap(systemRecords.value))

const columns: DataTableColumns<LocalOvertimeRecord> = [
  {
    title: '加班日期',
    key: 'date',
    width: 130,
    render: (row) => formatLocalOvertimeDate(row.startAt),
  },
  {
    title: '加班时间',
    key: 'time',
    width: 190,
    render: (row) => {
      const sameDate = formatLocalOvertimeDate(row.startAt) === formatLocalOvertimeDate(row.endAt)
      return sameDate
        ? `${formatLocalOvertimeTime(row.startAt)} - ${formatLocalOvertimeTime(row.endAt)}`
        : `${formatLocalOvertimeDateTime(row.startAt)} - ${formatLocalOvertimeDateTime(row.endAt)}`
    },
  },
  {
    title: '工时',
    key: 'hours',
    width: 100,
    render: (row) => h(NTag, { type: 'success', size: 'small', bordered: false }, {
      default: () => `${formatHours(row.hours)} 小时`,
    }),
  },
  {
    title: '提交状态',
    key: 'submissionStatus',
    width: 170,
    render: (row) => {
      const status = getSubmissionStatus(row)
      return h('div', { class: 'submission-status' }, [
        h(NTag, { type: status.type, size: 'small', bordered: false }, { default: () => status.label }),
        status.count > 1 ? h('span', `已提交 ${status.count} 次`) : null,
      ])
    },
  },
  {
    title: '加班事由',
    key: 'reason',
    minWidth: 140,
    ellipsis: { tooltip: true },
  },
  {
    title: '最后修改',
    key: 'updatedAt',
    width: 170,
    render: (row) => formatLocalOvertimeDateTime(row.updatedAt),
  },
  {
    title: '操作',
    key: 'actions',
    width: 300,
    fixed: 'right',
    render: (row) => {
      const action = getPrimaryAction(row)
      return h('div', { class: 'local-table-actions' }, [
      h(NButton, {
        text: true,
        type: 'primary',
        disabled: action.disabled,
        loading: action.kind === 'submit' && submittingId.value === row.id,
        onClick: action.handler,
      }, {
        icon: () => h(action.kind === 'resubmit' ? RefreshOutline : PaperPlaneOutline),
        default: () => action.label,
      }),
      h(NButton, { text: true, type: 'primary', onClick: () => openEdit(row) }, {
        icon: () => h(CreateOutline),
        default: () => '编辑',
      }),
      h(NButton, { text: true, type: 'error', onClick: () => handleDelete(row) }, {
        icon: () => h(TrashOutline),
        default: () => '删除',
      }),
      ])
    },
  },
]

function getSubmissionStatus(record: LocalOvertimeRecord): {
  label: string
  type: 'default' | 'success' | 'warning' | 'error' | 'info'
  count: number
} {
  if (submissionCheckState.value === 'loading') return { label: '核对中', type: 'default', count: 0 }
  if (submissionCheckState.value === 'error') return { label: '无法核对', type: 'default', count: 0 }
  const submission = getSystemSubmission(record)
  if (!submission) return { label: '未提交', type: 'warning', count: 0 }
  const status = getOnlineStatusMeta(submission.record.bizStatus)
  return { label: `已提交 · ${status.label}`, type: status.type, count: submission.count }
}

function getSystemSubmission(record: LocalOvertimeRecord) {
  const key = getOvertimeTimeRangeKey(record.startAt, record.endAt)
  return key ? systemSubmissionsByTimeRange.value.get(key) : undefined
}

function getPrimaryAction(record: LocalOvertimeRecord) {
  const submission = getSystemSubmission(record)
  if (!submission) {
    return { kind: 'submit', label: '一键发送申请', disabled: false, handler: () => handleSubmit(record) }
  }
  const status = String(submission.record.bizStatus || '').toUpperCase()
  if (['REJECTED', 'CANCELLED', 'RETURNED'].includes(status)) {
    return { kind: 'resubmit', label: '重新提交', disabled: false, handler: () => handleResubmit(record) }
  }
  return { kind: 'submitted', label: '已提交', disabled: true, handler: () => undefined }
}

function getOnlineStatusMeta(value?: string) {
  const status = String(value || '').toUpperCase()
  const map: Record<string, { label: string, type: 'success' | 'warning' | 'error' | 'info' }> = {
    PENDING: { label: '审批中', type: 'warning' },
    RUNNING: { label: '审批中', type: 'warning' },
    DONE: { label: '已通过', type: 'success' },
    FINISHED: { label: '已通过', type: 'success' },
    COMPLETED: { label: '已通过', type: 'success' },
    REJECTED: { label: '已拒绝', type: 'error' },
    CANCELLED: { label: '已撤销', type: 'error' },
    RETURNED: { label: '已退回', type: 'warning' },
  }
  return map[status] || { label: value || '状态未知', type: 'info' as const }
}

async function loadRecords() {
  if (!ownerKey.value) return
  loading.value = true
  try {
    records.value = await listLocalOvertimeRecords(ownerKey.value)
    const maxPage = Math.max(1, Math.ceil(records.value.length / pageSize.value))
    page.value = Math.min(page.value, maxPage)
  } catch {
    message.error('本地加班数据读取失败')
  } finally {
    loading.value = false
  }
}

async function loadSubmissionStatus(options: { silent?: boolean } = {}) {
  submissionRefreshing.value = true
  submissionCheckState.value = 'loading'
  try {
    systemRecords.value = (await getAllMyOvertimes()).records
    submissionCheckState.value = 'ready'
  } catch {
    systemRecords.value = []
    submissionCheckState.value = 'error'
    if (!options.silent) message.error('线上提交状态读取失败，请稍后重试')
  } finally {
    submissionRefreshing.value = false
  }
}

function openCreate() {
  const startAt = new Date()
  startAt.setHours(18, 30, 0, 0)
  const endAt = new Date(startAt)
  endAt.setHours(21, 30, 0, 0)
  Object.assign(form, {
    id: null,
    startAt: startAt.getTime(),
    endAt: endAt.getTime(),
    reason: '',
  })
  modalVisible.value = true
}

function openEdit(record: LocalOvertimeRecord) {
  Object.assign(form, {
    id: record.id || null,
    startAt: record.startAt,
    endAt: record.endAt,
    reason: record.reason,
  })
  modalVisible.value = true
}

async function handleSave() {
  const reason = form.reason.trim()
  if (!form.startAt || !form.endAt) {
    message.warning('请选择完整的加班起止时间')
    return
  }
  if (!calculatedHours.value) {
    message.warning('结束时间必须晚于开始时间')
    return
  }
  if (!reason) {
    message.warning('请输入加班事由')
    return
  }

  const overlapping = findOverlappingLocalOvertime(
    records.value,
    form.startAt,
    form.endAt,
    form.id,
  )
  if (overlapping) {
    message.warning(`与 ${formatLocalOvertimeDateTime(overlapping.startAt)} 的记录时间重叠`)
    return
  }

  saving.value = true
  try {
    const input = {
      startAt: form.startAt,
      endAt: form.endAt,
      hours: calculatedHours.value,
      reason,
    }
    if (form.id) {
      await updateLocalOvertimeRecord(ownerKey.value, form.id, input)
      message.success('本地加班记录已更新')
    } else {
      await addLocalOvertimeRecord(ownerKey.value, input)
      message.success('本地加班记录已保存')
    }
    modalVisible.value = false
    await loadRecords()
  } catch {
    message.error('本地加班记录保存失败')
  } finally {
    saving.value = false
  }
}

function handleDelete(record: LocalOvertimeRecord) {
  dialog.warning({
    title: '删除本地加班',
    content: `确定删除 ${formatLocalOvertimeDate(record.startAt)} 的 ${formatHours(record.hours)} 小时加班记录吗？`,
    positiveText: '确认删除',
    negativeText: '暂不删除',
    onPositiveClick: async () => {
      if (!record.id) return
      try {
        await deleteLocalOvertimeRecord(ownerKey.value, record.id)
        message.success('本地加班记录已删除')
        await loadRecords()
      } catch {
        message.error('本地加班记录删除失败')
      }
    },
  })
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
}

function buildOvertimePayload(record: LocalOvertimeRecord): OvertimePayload {
  const dateLabel = formatLocalOvertimeDate(record.startAt)
  return {
    title: `${dateLabel} 加班申请`,
    startDate: formatLocalDateTime(record.startAt),
    endDate: formatLocalDateTime(record.endAt),
    overtimeHours: record.hours,
    content: record.reason,
    attachmentIds: [],
  }
}

async function handleSubmit(record: LocalOvertimeRecord) {
  if (!record.id) return
  submittingId.value = record.id
  try {
    await createOvertime(buildOvertimePayload(record))
    await loadSubmissionStatus({ silent: true })
    message.success(`${formatLocalOvertimeDate(record.startAt)} 的加班申请已提交`)
  } catch {
    message.error('加班申请提交失败，请稍后重试')
  } finally {
    submittingId.value = null
  }
}

function handleResubmit(record: LocalOvertimeRecord) {
  const submission = getSystemSubmission(record)
  if (!submission) {
    message.warning('未找到对应的线上申请，请刷新提交状态后重试')
    return
  }
  const source = submission.record
  const sourceId = source.id
  const key = buildResubmitKey('HR_OVERTIME', sourceId)
  saveResubmitDraft(key, {
    templateCode: 'HR_OVERTIME',
    sourceId,
    formData: {
      title: source.title || `${formatLocalOvertimeDate(record.startAt)} 加班申请`,
      startDate: source.startDate,
      endDate: source.endDate,
      overtimeHours: source.overtimeHours,
      content: source.content || record.reason,
    },
  })
  router.push({ path: '/overtime', query: { resubmitKey: key } })
}

onMounted(async () => {
  if (!userStore.userInfo) {
    await userStore.restoreUserInfo().catch(() => undefined)
  }
  ownerKey.value = getLocalOvertimeOwnerKey(userStore.userInfo)
  await Promise.all([loadRecords(), loadSubmissionStatus({ silent: true })])
})
</script>

<template>
  <section class="local-overtime-page">
    <header class="page-heading">
      <div>
        <p class="page-eyebrow">个人记录 / LOCAL OVERTIME</p>
        <h1>本地加班</h1>
        <p>记录实际加班时间与月度工时。</p>
      </div>
      <div class="heading-actions">
        <n-button secondary :loading="submissionRefreshing" @click="loadSubmissionStatus()">
          <template #icon><n-icon :component="RefreshOutline" /></template>
          刷新提交状态
        </n-button>
        <n-button type="primary" @click="openCreate">
          <template #icon><n-icon :component="AddOutline" /></template>
          新增加班
        </n-button>
      </div>
    </header>

    <section class="summary-surface">
      <header class="summary-heading">
        <div>
          <span><n-icon :component="CalendarOutline" size="20" /></span>
          <div><h2>月度汇总</h2><p>{{ records.length }} 条本地记录</p></div>
        </div>
        <n-select v-model:value="selectedMonth" :options="monthOptions" class="month-select" />
      </header>

      <div class="summary-metrics">
        <div><span>本月工时</span><strong>{{ formatHours(selectedSummary.totalHours) }}<small>小时</small></strong></div>
        <div><span>本月记录</span><strong>{{ selectedSummary.count }}<small>笔</small></strong></div>
        <div><span>平均单次</span><strong>{{ formatHours(selectedSummary.averageHours) }}<small>小时</small></strong></div>
        <div><span>累计工时</span><strong>{{ formatHours(allTimeHours) }}<small>小时</small></strong></div>
      </div>

      <div v-if="monthSummaries.length" class="month-summary-list">
        <div class="month-summary-header"><span>月份</span><span>记录数</span><span>平均工时</span><span>总工时</span></div>
        <button
          v-for="item in monthSummaries"
          :key="item.month"
          type="button"
          class="month-summary-row"
          :class="{ 'is-selected': selectedMonth === item.month }"
          @click="selectedMonth = item.month"
        >
          <strong>{{ formatMonth(item.month) }}</strong>
          <span>{{ item.count }} 笔</span>
          <span>{{ formatHours(item.averageHours) }} h</span>
          <span>{{ formatHours(item.totalHours) }} h</span>
        </button>
      </div>
      <n-empty v-else description="还没有本地加班记录" />
    </section>

    <section class="list-surface">
      <header class="list-heading">
        <div><h2>加班记录</h2><p>共 {{ records.length }} 条</p></div>
        <n-icon :component="TimeOutline" size="21" color="#3167f4" />
      </header>
      <n-data-table
        :columns="columns"
        :data="paginatedRecords"
        :loading="loading"
        :row-key="(row: LocalOvertimeRecord) => row.id || `${row.startAt}-${row.endAt}`"
        :scroll-x="1250"
        :max-height="520"
        striped
      >
        <template #empty><n-empty description="还没有本地加班记录" /></template>
      </n-data-table>
      <div v-if="records.length" class="pagination-row">
        <n-pagination
          :page="page"
          :page-size="pageSize"
          :item-count="records.length"
          :page-sizes="[20, 50, 100]"
          show-size-picker
          show-quick-jumper
          @update:page="page = $event"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </section>

    <n-modal
      v-model:show="modalVisible"
      preset="card"
      :title="modalTitle"
      :mask-closable="false"
      class="local-overtime-modal"
      style="width: min(560px, calc(100vw - 32px))"
    >
      <n-form label-placement="top" :show-feedback="false">
        <div class="time-form-grid">
          <n-form-item label="开始时间" required>
            <n-date-picker v-model:value="form.startAt" type="datetime" clearable style="width: 100%" />
          </n-form-item>
          <n-form-item label="结束时间" required>
            <n-date-picker v-model:value="form.endAt" type="datetime" clearable style="width: 100%" />
          </n-form-item>
        </div>
        <n-form-item label="自动计算工时">
          <div class="calculated-hours" :class="{ 'is-invalid': form.startAt && form.endAt && !calculatedHours }">
            <strong>{{ calculatedHours ? formatHours(calculatedHours) : '0' }}</strong>
            <span>小时</span>
          </div>
        </n-form-item>
        <n-form-item label="加班事由" required>
          <n-input
            v-model:value="form.reason"
            type="textarea"
            :maxlength="300"
            :autosize="{ minRows: 4, maxRows: 7 }"
            show-count
            placeholder="请输入本次加班事由"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-actions">
          <n-button @click="modalVisible = false">取消</n-button>
          <n-button type="primary" :loading="saving" @click="handleSave">保存记录</n-button>
        </div>
      </template>
    </n-modal>
  </section>
</template>

<style scoped>
.local-overtime-page {
  width: 100%;
  padding: 18px 20px 40px;
}

.page-heading {
  min-height: 96px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 16px;
  padding: 18px 20px;
  border: 1px solid #dfe5ef;
  border-radius: 7px;
  background: #ffffff;
}

.page-eyebrow {
  display: none;
}

.page-heading h1 {
  margin: 0;
  color: #1f2937;
  font-size: 22px;
  line-height: 1.35;
}

.page-heading p:last-child {
  margin: 6px 0 0;
  color: #7b879a;
  font-size: 13px;
}

.heading-actions {
  display: flex;
  gap: 10px;
}

.summary-surface,
.list-surface {
  overflow: hidden;
  border: 1px solid #dfe5ea;
  border-radius: 7px;
  background: #fff;
}

.summary-surface {
  margin-bottom: 16px;
}

.summary-heading,
.list-heading {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e9ed;
  background: #fbfcfd;
}

.summary-heading > div,
.list-heading > div {
  display: flex;
  align-items: center;
  gap: 12px;
}

.summary-heading > div > span {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  color: #3167f4;
  border-radius: 5px;
  background: #edf3ff;
}

.summary-heading h2,
.list-heading h2 {
  margin: 0;
  color: #24303b;
  font-size: 16px;
}

.summary-heading p,
.list-heading p {
  margin: 4px 0 0;
  color: #8a949e;
  font-size: 11px;
}

.list-heading > div {
  display: block;
}

.month-select {
  width: 150px;
}

.summary-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid #e5e9ed;
}

.summary-metrics > div {
  padding: 18px;
  border-right: 1px solid #e5e9ed;
}

.summary-metrics > div:last-child {
  border-right: 0;
}

.summary-metrics span {
  color: #737f89;
  font-size: 12px;
  font-weight: 600;
}

.summary-metrics strong {
  display: block;
  margin-top: 7px;
  color: #3167f4;
  font-size: 27px;
  line-height: 1.15;
}

.summary-metrics small {
  margin-left: 5px;
  color: #858f99;
  font-size: 11px;
  font-weight: 500;
}

.month-summary-list {
  max-height: 260px;
  overflow: auto;
}

.month-summary-header,
.month-summary-row {
  display: grid;
  grid-template-columns: minmax(130px, 1.4fr) repeat(3, minmax(90px, 1fr));
  align-items: center;
  gap: 14px;
  padding: 10px 22px;
  text-align: right;
}

.month-summary-header {
  color: #929ba4;
  background: #fafbfc;
  font-size: 11px;
  font-weight: 600;
}

.month-summary-header span:first-child,
.month-summary-row strong {
  text-align: left;
}

.month-summary-row {
  width: 100%;
  min-height: 43px;
  color: #56616c;
  border: 0;
  border-top: 1px solid #edf0f2;
  background: #fff;
  font: inherit;
  cursor: pointer;
}

.month-summary-row:hover,
.month-summary-row.is-selected {
  background: #f2f6ff;
}

.month-summary-row strong,
.month-summary-row span {
  font-size: 12px;
}

.local-overtime-page :deep(.local-table-actions) {
  display: flex;
  align-items: center;
  gap: 14px;
}

.local-overtime-page :deep(.submission-status) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.local-overtime-page :deep(.submission-status span) {
  color: #7b879a;
  font-size: 11px;
}

.pagination-row {
  display: flex;
  justify-content: flex-end;
  padding: 16px 18px;
  border-top: 1px solid #e6eaee;
}

.time-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.calculated-hours {
  width: 100%;
  min-height: 58px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 12px 15px;
  color: #3167f4;
  border: 1px solid #cbd9ff;
  border-radius: 6px;
  background: #f3f6ff;
}

.calculated-hours.is-invalid {
  color: #c23b45;
  border-color: #edc5c8;
  background: #fff5f5;
}

.calculated-hours strong {
  font-size: 24px;
}

.calculated-hours span {
  font-size: 12px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 900px) {
  .local-overtime-page {
    padding: 14px 14px 36px;
  }
}

@media (max-width: 680px) {
  .local-overtime-page {
    padding: 12px 12px 28px;
  }

  .page-heading,
  .summary-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .month-select {
    width: 100%;
  }

  .page-heading {
    min-height: 0;
    gap: 16px;
    margin-bottom: 12px;
    padding: 18px 16px;
  }

  .page-heading h1 {
    font-size: 20px;
  }

  .heading-actions {
    width: 100%;
  }

  .heading-actions :deep(.n-button) {
    flex: 1;
  }

  .summary-heading,
  .list-heading {
    gap: 14px;
    padding: 14px 16px;
  }

  .summary-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .summary-metrics > div:nth-child(2) {
    border-right: 0;
  }

  .summary-metrics > div:nth-child(-n + 2) {
    border-bottom: 1px solid #e5e9ed;
  }

  .month-summary-header,
  .month-summary-row {
    min-width: 500px;
  }

  .time-form-grid {
    grid-template-columns: 1fr;
  }

  .pagination-row {
    justify-content: flex-start;
    overflow-x: auto;
    padding: 14px;
    -webkit-overflow-scrolling: touch;
  }

  .modal-actions :deep(.n-button) {
    flex: 1;
  }
}
</style>

<script setup lang="ts">
import { computed, h, onMounted, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NTag, useDialog, useMessage, type DataTableColumns } from 'naive-ui'
import {
  AddOutline,
  AlertCircleOutline,
  BarChartOutline,
  DocumentTextOutline,
  FlashOutline,
  RefreshOutline,
  SearchOutline,
} from '@vicons/ionicons5'
import { getAllInitiatedApplications } from '@/api/todo'
import { getAllMyOvertimes, type OvertimeListItem } from '@/api/overtime'
import { cancelWorkflow } from '@/api/workflow'
import {
  buildMonthlyOvertimeStatistics,
  createEmptyMonth,
  formatHours,
  formatMonth,
  getCurrentMonth,
  summarizeOvertimeValidation,
  type MonthlyOvertimeStatistics,
} from '@/utils/overtimeStatistics'
import {
  enrichApplicationTimeRanges,
  formatApplicationOvertimeRange,
  groupApplicationsByTimeRange,
  normalizeInitiatedPage,
  type ApplicationListItem,
} from '@/utils/workflowData'

const MAX_RECORDS = 1000
const router = useRouter()
const dialog = useDialog()
const message = useMessage()
const loading = shallowRef(false)
const statisticsLoading = shallowRef(false)
const refreshing = shallowRef(false)
const cancelingId = shallowRef<number | string | null>(null)
const keywordInput = shallowRef('')
const appliedKeyword = shallowRef('')
const records = shallowRef<ApplicationListItem[]>([])
const overtimeRecords = shallowRef<OvertimeListItem[]>([])
const serverTotal = shallowRef(0)
const overtimeServerTotal = shallowRef(0)
const page = shallowRef(1)
const pageSize = shallowRef(20)
const selectedMonth = shallowRef(getCurrentMonth())

const monthlyStatistics = computed(() => buildMonthlyOvertimeStatistics(overtimeRecords.value))
const monthOptions = computed(() => {
  const months = new Set([getCurrentMonth(), ...monthlyStatistics.value.map((item) => item.month)])
  return Array.from(months)
    .sort((a, b) => b.localeCompare(a))
    .map((month) => ({ label: formatMonth(month), value: month }))
})
const selectedStatistics = computed(() => (
  monthlyStatistics.value.find((item) => item.month === selectedMonth.value)
  || createEmptyMonth(selectedMonth.value)
))
const validationSummary = computed(() => summarizeOvertimeValidation(overtimeRecords.value))
const statisticsCaption = computed(() => {
  const loaded = overtimeServerTotal.value > overtimeRecords.value.length
    ? `已统计最近 ${overtimeRecords.value.length} / 共 ${overtimeServerTotal.value} 条加班记录`
    : `已统计 ${overtimeRecords.value.length} 条加班记录`
  const corrected = validationSummary.value.correctedCount
    ? `，自动校正 ${validationSummary.value.correctedCount} 条`
    : ''
  const invalid = validationSummary.value.invalidCount
    ? `，排除 ${validationSummary.value.invalidCount} 条无效记录`
    : ''
  return `${loaded}${corrected}${invalid}`
})
const selectedValidationText = computed(() => {
  const parts: string[] = []
  if (selectedStatistics.value.correctedCount) {
    parts.push(`已将 ${selectedStatistics.value.correctedCount} 条超出起止时间跨度的工时按实际跨度修正`)
  }
  if (selectedStatistics.value.invalidCount) {
    parts.push(`已排除 ${selectedStatistics.value.invalidCount} 条时间或工时无效的记录`)
  }
  return parts.join('；')
})

const filteredRecords = computed(() => {
  const keyword = appliedKeyword.value.trim().toLowerCase()
  const groupedRecords = groupApplicationsByTimeRange(records.value)
  if (!keyword) return groupedRecords
  return groupedRecords.filter((item) => [item, ...(item.children || [])].some((submission) => [
    submission.title,
    submission.summary,
    submission.businessType,
    submission.status.label,
    submission.time,
    formatApplicationOvertimeRange(submission),
  ].some((value) => value.toLowerCase().includes(keyword))))
})
const paginatedRecords = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredRecords.value.slice(start, start + pageSize.value)
})
const resultCaption = computed(() => {
  const groupedCount = filteredRecords.value.length
  const mergedSuffix = records.value.length > groupedCount ? `（合并前 ${records.value.length} 条）` : ''
  if (appliedKeyword.value) return `匹配 ${groupedCount} 条${mergedSuffix}`
  if (serverTotal.value > records.value.length) return `已加载最近 ${groupedCount} / 共 ${serverTotal.value} 条${mergedSuffix}`
  return records.value.length ? `已加载全部 ${groupedCount} 条${mergedSuffix}` : '暂无申请记录'
})

function openDetail(item: ApplicationListItem) {
  router.push({ name: 'application-detail', params: { id: item.instanceId } })
}

function goOvertime() {
  router.push({ name: 'overtime' })
}

function handleCancel(item: ApplicationListItem) {
  dialog.warning({
    title: '撤销申请',
    content: `确定撤销“${item.title}”吗？撤销后审批流程将关闭。`,
    positiveText: '确认撤销',
    negativeText: '暂不撤销',
    onPositiveClick: async () => {
      cancelingId.value = item.instanceId
      try {
        await cancelWorkflow(item.instanceId)
        message.success('申请已撤销')
        await fetchData()
      } catch {
        // 请求层已统一展示错误提示。
      } finally {
        cancelingId.value = null
      }
    },
  })
}

const columns: DataTableColumns<ApplicationListItem> = [
  {
    title: '申请事项',
    key: 'title',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (row) => h('div', { class: 'title-cell' }, [
      h('strong', row.title),
      h('span', row.summary),
      row.submissionCount && row.submissionCount > 1
        ? h('em', { class: 'submission-count' }, `已合并 ${row.submissionCount} 次提交`)
        : null,
    ]),
  },
  {
    title: '业务类型',
    key: 'businessType',
    width: 150,
    render: (row) => h(NTag, { size: 'small', bordered: false }, { default: () => row.businessType }),
  },
  {
    title: '加班时间',
    key: 'overtimeRange',
    width: 380,
    ellipsis: { tooltip: true },
    render: (row) => formatApplicationOvertimeRange(row),
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row) => h(NTag, {
      size: 'small',
      bordered: false,
      type: row.status.type,
    }, { default: () => row.status.label }),
  },
  {
    title: '提交时间',
    key: 'time',
    width: 170,
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row) => h('div', { class: 'table-actions' }, [
      h(NButton, {
        text: true,
        type: 'primary',
        onClick: () => openDetail(row),
      }, { default: () => row.isHistory ? '查看历史详情' : '查看详情' }),
      row.applicantActions.includes('CANCEL')
        ? h(NButton, {
          text: true,
          type: 'error',
          loading: cancelingId.value === row.instanceId,
          onClick: () => handleCancel(row),
        }, { default: () => '撤销' })
        : null,
    ]),
  },
]

async function fetchData(options: { refresh?: boolean } = {}) {
  if (options.refresh) refreshing.value = true
  loading.value = true
  statisticsLoading.value = true

  const [applicationsResult, overtimesResult] = await Promise.allSettled([
    getAllInitiatedApplications(MAX_RECORDS),
    getAllMyOvertimes(MAX_RECORDS),
  ])

  if (overtimesResult.status === 'fulfilled') {
    overtimeServerTotal.value = overtimesResult.value.total
    overtimeRecords.value = overtimesResult.value.records
  }
  if (applicationsResult.status === 'fulfilled') {
    serverTotal.value = applicationsResult.value.total
    const applications = normalizeInitiatedPage({ data: applicationsResult.value }).records
    const rangesByInstanceId = new Map(
      overtimeRecords.value
        .filter((item) => item.workflowInstanceId && item.startDate && item.endDate)
        .map((item) => [String(item.workflowInstanceId), {
          startDate: item.startDate,
          endDate: item.endDate,
        }]),
    )
    records.value = enrichApplicationTimeRanges(applications, rangesByInstanceId)
    const maxPage = Math.max(1, Math.ceil(filteredRecords.value.length / pageSize.value))
    page.value = Math.min(page.value, maxPage)
  }

  loading.value = false
  statisticsLoading.value = false
  refreshing.value = false
}

async function handleSearch() {
  appliedKeyword.value = keywordInput.value.trim()
  page.value = 1
  await fetchData({ refresh: true })
}

function handlePageChange(value: number) {
  page.value = value
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
}

function formatValidationStatus(item: MonthlyOvertimeStatistics) {
  const parts: string[] = []
  if (item.correctedCount) parts.push(`校正 ${item.correctedCount}`)
  if (item.invalidCount) parts.push(`排除 ${item.invalidCount}`)
  return parts.join(' / ') || '通过'
}

onMounted(fetchData)
</script>

<template>
  <section class="applications-page">
    <header class="page-heading">
      <div>
        <p class="page-eyebrow">工作事项 / APPLICATIONS</p>
        <h1>我的申请</h1>
        <p>查看由我发起的全部业务流程，以及当前审批状态。</p>
      </div>
      <div class="heading-actions">
        <n-button type="primary" @click="goOvertime">
          <template #icon><n-icon :component="FlashOutline" /></template>
          一键发起加班申请
        </n-button>
        <n-button secondary :loading="refreshing" @click="fetchData({ refresh: true })">
          <template #icon><n-icon :component="RefreshOutline" /></template>
          刷新
        </n-button>
      </div>
    </header>

    <section class="overtime-surface">
      <header class="overtime-heading">
        <div class="overtime-title">
          <span><n-icon :component="BarChartOutline" size="20" /></span>
          <div>
            <h2>加班工时统计</h2>
            <p>{{ statisticsCaption }}；拒绝和撤销不计入有效工时</p>
          </div>
        </div>
        <n-select
          v-model:value="selectedMonth"
          :options="monthOptions"
          class="month-select"
          placeholder="选择月份"
        />
      </header>

      <n-spin :show="statisticsLoading">
        <div class="overtime-metrics">
          <div class="metric metric-confirmed">
            <span>已确认工时</span>
            <strong>{{ formatHours(selectedStatistics.confirmedHours) }}<small>小时</small></strong>
            <p>已完成 {{ selectedStatistics.confirmedCount }} 笔</p>
          </div>
          <div class="metric metric-pending">
            <span>审批中工时</span>
            <strong>{{ formatHours(selectedStatistics.pendingHours) }}<small>小时</small></strong>
            <p>待确认 {{ selectedStatistics.pendingCount }} 笔</p>
          </div>
          <div class="metric metric-excluded">
            <span>未计入工时</span>
            <strong>{{ formatHours(selectedStatistics.excludedHours) }}<small>小时</small></strong>
            <p>拒绝或撤销 {{ selectedStatistics.excludedCount }} 笔</p>
          </div>
        </div>

        <div v-if="selectedValidationText" class="validation-notice">
          <n-icon :component="AlertCircleOutline" size="17" />
          <span>数据一致性校验：{{ selectedValidationText }}</span>
        </div>

        <div v-if="monthlyStatistics.length" class="month-ledger">
          <div class="month-ledger-header">
            <span>月份</span><span>已确认</span><span>审批中</span><span>未计入</span><span>数据校验</span>
          </div>
          <button
            v-for="item in monthlyStatistics"
            :key="item.month"
            type="button"
            class="month-ledger-row"
            :class="{ 'is-selected': item.month === selectedMonth }"
            @click="selectedMonth = item.month"
          >
            <strong>{{ formatMonth(item.month) }}</strong>
            <span>{{ formatHours(item.confirmedHours) }} h</span>
            <span>{{ formatHours(item.pendingHours) }} h</span>
            <span>{{ formatHours(item.excludedHours) }} h</span>
            <span class="validation-result" :class="{ 'has-issue': item.correctedCount || item.invalidCount }">
              {{ formatValidationStatus(item) }}
            </span>
          </button>
        </div>
        <n-empty v-else description="暂无可统计的加班记录" />
      </n-spin>
    </section>

    <section class="list-surface">
      <div class="list-toolbar">
        <n-input
          v-model:value="keywordInput"
          clearable
          placeholder="搜索标题、业务类型或事由"
          class="search-input"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        >
          <template #prefix><n-icon :component="SearchOutline" color="#7f8993" /></template>
        </n-input>
        <n-button type="primary" :loading="refreshing" @click="handleSearch">搜索</n-button>
        <span class="result-caption">{{ resultCaption }}</span>
      </div>

      <n-data-table
        :columns="columns"
        :data="paginatedRecords"
        :loading="loading"
        :row-key="(row: ApplicationListItem) => row.instanceId"
        :scroll-x="1260"
        :max-height="560"
        children-key="children"
        striped
      >
        <template #empty>
          <n-empty description="还没有找到申请记录">
            <template #icon><n-icon :component="DocumentTextOutline" /></template>
          </n-empty>
        </template>
      </n-data-table>

      <div v-if="filteredRecords.length > 0" class="pagination-row">
        <n-pagination
          :page="page"
          :page-size="pageSize"
          :item-count="filteredRecords.length"
          :page-sizes="[20, 50, 100]"
          show-size-picker
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </section>
  </section>
</template>

<style scoped>
.applications-page {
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

.heading-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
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

.overtime-surface,
.list-surface {
  overflow: hidden;
  border: 1px solid #dfe5ea;
  border-radius: 7px;
  background: #fff;
}

.overtime-surface {
  margin-bottom: 16px;
}

.overtime-heading {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e9ed;
  background: #fbfcfd;
}

.overtime-title {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
}

.overtime-title > span {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  color: #3167f4;
  border-radius: 5px;
  background: #edf3ff;
}

.overtime-title h2 {
  margin: 0;
  color: #24303b;
  font-size: 16px;
}

.overtime-title p {
  margin: 4px 0 0;
  color: #7f8993;
  font-size: 12px;
}

.month-select {
  width: 150px;
  flex: 0 0 auto;
}

.overtime-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid #e5e9ed;
}

.metric {
  min-width: 0;
  padding: 18px 18px 16px;
  border-right: 1px solid #e5e9ed;
}

.metric:last-child {
  border-right: 0;
}

.metric > span {
  color: #6f7a85;
  font-size: 12px;
  font-weight: 600;
}

.metric strong {
  display: block;
  margin-top: 7px;
  color: #1d2933;
  font-size: 27px;
  line-height: 1.15;
}

.metric strong small {
  margin-left: 5px;
  color: #7f8993;
  font-size: 11px;
  font-weight: 500;
}

.metric p {
  margin: 7px 0 0;
  color: #929ba4;
  font-size: 11px;
}

.metric-confirmed strong {
  color: #3167f4;
}

.metric-pending strong {
  color: #a55b13;
}

.metric-excluded strong {
  color: #7b858e;
}

.month-ledger {
  max-height: 248px;
  overflow: auto;
}

.validation-notice {
  min-height: 42px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px;
  color: #8b510f;
  border-bottom: 1px solid #edd9bf;
  background: #fff8ee;
  font-size: 12px;
  line-height: 1.5;
}

.month-ledger-header,
.month-ledger-row {
  display: grid;
  grid-template-columns: minmax(120px, 1.3fr) repeat(3, minmax(78px, 1fr)) minmax(82px, 0.8fr);
  align-items: center;
  column-gap: 14px;
  padding: 10px 22px;
  text-align: right;
}

.month-ledger-header {
  color: #929ba4;
  background: #fafbfc;
  font-size: 11px;
  font-weight: 600;
}

.month-ledger-header span:first-child,
.month-ledger-row strong {
  text-align: left;
}

.month-ledger-row {
  width: 100%;
  min-height: 43px;
  color: #4f5c67;
  border: 0;
  border-top: 1px solid #edf0f2;
  background: #fff;
  font: inherit;
  cursor: pointer;
}

.month-ledger-row:hover,
.month-ledger-row.is-selected {
  background: #f2f6ff;
}

.month-ledger-row strong {
  color: #25313b;
  font-size: 12px;
}

.month-ledger-row span {
  font-size: 12px;
}

.validation-result {
  color: #6d7882;
}

.validation-result.has-issue {
  color: #a55b13;
  font-weight: 650;
}

.list-toolbar {
  min-height: 64px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid #e6eaee;
  background: #fbfcfd;
}

.search-input {
  width: min(100%, 360px);
}

.result-caption {
  margin-left: auto;
  color: #87919b;
  font-size: 12px;
}

.applications-page :deep(.title-cell) {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.applications-page :deep(.title-cell strong) {
  overflow: hidden;
  color: #24303b;
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.applications-page :deep(.title-cell span) {
  overflow: hidden;
  color: #858f99;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.applications-page :deep(.submission-count) {
  align-self: flex-start;
  padding: 2px 6px;
  color: #176b87;
  font-size: 12px;
  font-style: normal;
  line-height: 1.35;
  border-radius: 3px;
  background: #e7f5fa;
}

.applications-page :deep(.table-actions) {
  display: flex;
  align-items: center;
  gap: 16px;
}

.pagination-row {
  display: flex;
  justify-content: flex-end;
  padding: 16px 18px;
  border-top: 1px solid #e6eaee;
}

@media (max-width: 900px) {
  .applications-page {
    padding: 14px 14px 36px;
  }
}

@media (max-width: 680px) {
  .applications-page {
    padding: 12px 12px 28px;
  }

  .page-heading,
  .overtime-heading {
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

  .overtime-heading {
    gap: 14px;
    padding: 14px 16px;
  }

  .overtime-metrics {
    grid-template-columns: 1fr;
  }

  .metric {
    border-right: 0;
    border-bottom: 1px solid #e5e9ed;
  }

  .metric:last-child {
    border-bottom: 0;
  }

  .month-ledger-header,
  .month-ledger-row {
    min-width: 560px;
    grid-template-columns: minmax(96px, 1.2fr) repeat(3, minmax(66px, 1fr)) minmax(76px, 0.8fr);
    padding-right: 14px;
    padding-left: 14px;
  }

  .list-toolbar {
    align-items: stretch;
    flex-wrap: wrap;
    padding: 12px 14px;
  }

  .search-input {
    width: calc(100% - 74px);
  }

  .result-caption {
    width: 100%;
    margin-left: 0;
  }

  .pagination-row {
    justify-content: flex-start;
    overflow-x: auto;
    padding: 14px;
    -webkit-overflow-scrolling: touch;
  }
}
</style>

<script setup lang="ts">
import { computed, h, onMounted, shallowRef } from 'vue'
import {
  NButton,
  NEmpty,
  NIcon,
  NSelect,
  NTag,
  NDataTable,
  NPagination,
  useMessage,
  type DataTableColumns,
} from 'naive-ui'
import {
  GitCompareOutline,
  RefreshOutline,
  TimeOutline,
} from '@vicons/ionicons5'
import { getAllMyOvertimes, type OvertimeListItem } from '@/api/overtime'
import type { PagedData } from '@/api/paging'
import {
  listLocalOvertimeRecords,
  type LocalOvertimeRecord,
} from '@/db/localOvertime'
import { useUserStore } from '@/store/user'
import { getLocalOvertimeOwnerKey } from '@/utils/localOvertime'
import { formatHours, formatMonth } from '@/utils/overtimeStatistics'
import {
  compareOvertime,
  getComparisonMonthOptions,
  summarizeComparison,
  type ComparisonRow,
  type ComparisonStatus,
} from '@/utils/overtimeComparison'

const userStore = useUserStore()
const message = useMessage()

const loading = shallowRef(false)
const systemRecords = shallowRef<PagedData<OvertimeListItem>>({ total: 0, records: [] })
const localRecords = shallowRef<LocalOvertimeRecord[]>([])
const ownerKey = shallowRef('')
const selectedMonth = shallowRef<string | null>(null)
const page = shallowRef(1)
const pageSize = shallowRef(20)

const monthOptions = computed(() => getComparisonMonthOptions(systemRecords.value.records, localRecords.value))

const comparisonRows = computed<ComparisonRow[]>(() => compareOvertime({
  systemRecords: systemRecords.value.records,
  localRecords: localRecords.value,
  month: selectedMonth.value || undefined,
}))

const summary = computed(() => summarizeComparison(comparisonRows.value))

const paginatedRows = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return comparisonRows.value.slice(start, start + pageSize.value)
})

const statusMeta: Record<ComparisonStatus, { label: string; type: 'success' | 'warning' | 'error' | 'info' }> = {
  MATCHED: { label: '一致', type: 'success' },
  SYSTEM_ONLY: { label: '仅系统', type: 'info' },
  LOCAL_ONLY: { label: '仅本地', type: 'warning' },
  MISMATCHED: { label: '工时不符', type: 'error' },
}

const columns: DataTableColumns<ComparisonRow> = [
  {
    title: '日期',
    key: 'date',
    width: 130,
    fixed: 'left',
  },
  {
    title: '系统工时',
    key: 'systemHours',
    width: 120,
    render: (row) => h(NTag, { type: 'info', size: 'small', bordered: false }, {
      default: () => `${formatHours(row.systemHours)} 小时`,
    }),
  },
  {
    title: '本地工时',
    key: 'localHours',
    width: 120,
    render: (row) => h(NTag, { type: 'success', size: 'small', bordered: false }, {
      default: () => `${formatHours(row.localHours)} 小时`,
    }),
  },
  {
    title: '差异',
    key: 'hoursDiff',
    width: 120,
    render: (row) => {
      const diff = row.hoursDiff
      const type = diff === 0 ? 'default' : diff > 0 ? 'success' : 'error'
      const sign = diff > 0 ? '+' : ''
      return h(NTag, { type, size: 'small', bordered: false }, {
        default: () => `${sign}${formatHours(diff)} 小时`,
      })
    },
  },
  {
    title: '对比结果',
    key: 'status',
    width: 130,
    render: (row) => {
      const meta = statusMeta[row.status]
      return h(NTag, { type: meta.type, size: 'small', bordered: false }, {
        default: () => meta.label,
      })
    },
  },
  {
    title: '系统事由',
    key: 'systemReason',
    minWidth: 240,
    ellipsis: { tooltip: true },
    render: (row) => row.systemRecord?.content || row.systemRecord?.title || '—',
  },
  {
    title: '本地事由',
    key: 'localReason',
    minWidth: 240,
    ellipsis: { tooltip: true },
    render: (row) => row.localRecord?.reason || '—',
  },
]

async function loadData() {
  if (!ownerKey.value) return
  loading.value = true
  try {
    const [system, local] = await Promise.all([
      getAllMyOvertimes(),
      listLocalOvertimeRecords(ownerKey.value),
    ])
    systemRecords.value = system
    localRecords.value = local
    const maxPage = Math.max(1, Math.ceil(comparisonRows.value.length / pageSize.value))
    page.value = Math.min(page.value, maxPage)
  } catch {
    message.error('加班数据读取失败')
  } finally {
    loading.value = false
  }
}

function handleMonthChange(value: string | null) {
  selectedMonth.value = value
  page.value = 1
}

function handlePageSizeChange(value: number) {
  pageSize.value = value
  page.value = 1
}

onMounted(async () => {
  if (!userStore.userInfo) {
    await userStore.restoreUserInfo().catch(() => undefined)
  }
  ownerKey.value = getLocalOvertimeOwnerKey(userStore.userInfo)
  await loadData()
})
</script>

<template>
  <section class="overtime-comparison-page">
    <header class="page-heading">
      <div>
        <p class="page-eyebrow">数据核对 / OVERTIME COMPARISON</p>
        <h1>加班对比</h1>
        <p>核对系统加班申请与实际本地加班记录，定位差异。</p>
      </div>
      <n-button type="primary" :loading="loading" @click="loadData">
        <template #icon><n-icon :component="RefreshOutline" /></template>
        刷新数据
      </n-button>
    </header>

    <section class="summary-surface">
      <header class="summary-heading">
        <div>
          <span><n-icon :component="GitCompareOutline" size="20" /></span>
          <div><h2>对比概览</h2><p>{{ comparisonRows.length }} 条对比记录</p></div>
        </div>
        <n-select
          v-model:value="selectedMonth"
          :options="monthOptions"
          placeholder="全部月份"
          clearable
          class="month-select"
          @update:value="handleMonthChange"
        />
      </header>

      <div class="summary-metrics">
          <div><span>系统工时（已通过+审批中）</span><strong>{{ formatHours(summary.systemHours) }}<small>小时</small></strong></div>
        <div><span>本地工时</span><strong>{{ formatHours(summary.localHours) }}<small>小时</small></strong></div>
        <div><span>工时差异</span><strong :class="{ 'is-positive': summary.hoursDiff > 0, 'is-negative': summary.hoursDiff < 0 }">{{ summary.hoursDiff > 0 ? '+' : '' }}{{ formatHours(summary.hoursDiff) }}<small>小时</small></strong></div>
        <div><span>一致 / 不符</span><strong>{{ summary.matched }}<small>/ {{ summary.mismatched }} 笔</small></strong></div>
      </div>

      <div class="status-legend">
        <span class="legend-item"><i class="dot dot-matched" />一致 {{ summary.matched }}</span>
        <span class="legend-item"><i class="dot dot-system" />仅系统 {{ summary.systemOnly }}</span>
        <span class="legend-item"><i class="dot dot-local" />仅本地 {{ summary.localOnly }}</span>
        <span class="legend-item"><i class="dot dot-mismatch" />工时不符 {{ summary.mismatched }}</span>
      </div>
    </section>

    <section class="list-surface">
      <header class="list-heading">
        <div><h2>对比明细</h2><p>共 {{ comparisonRows.length }} 条</p></div>
        <n-icon :component="TimeOutline" size="21" color="#3167f4" />
      </header>
      <n-data-table
        :columns="columns"
        :data="paginatedRows"
        :loading="loading"
        :row-key="(row: ComparisonRow) => row.key"
        :scroll-x="1060"
        :max-height="520"
        striped
      >
        <template #empty><n-empty description="暂无对比数据" /></template>
      </n-data-table>
      <div v-if="comparisonRows.length" class="pagination-row">
        <n-pagination
          :page="page"
          :page-size="pageSize"
          :item-count="comparisonRows.length"
          :page-sizes="[20, 50, 100]"
          show-size-picker
          show-quick-jumper
          @update:page="page = $event"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </section>
  </section>
</template>

<style scoped>
.overtime-comparison-page {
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
  width: 160px;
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

.summary-metrics strong.is-positive {
  color: #2f9e57;
}

.summary-metrics strong.is-negative {
  color: #c23b45;
}

.summary-metrics small {
  margin-left: 5px;
  color: #858f99;
  font-size: 11px;
  font-weight: 500;
}

.status-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  padding: 14px 18px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #56616c;
  font-size: 12px;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.dot-matched { background: #42d392; }
.dot-system { background: #5b8def; }
.dot-local { background: #f0a020; }
.dot-mismatch { background: #e05a5a; }

.pagination-row {
  display: flex;
  justify-content: flex-end;
  padding: 16px 18px;
  border-top: 1px solid #e6eaee;
}

@media (max-width: 900px) {
  .overtime-comparison-page {
    padding: 14px 14px 36px;
  }
}

@media (max-width: 680px) {
  .overtime-comparison-page {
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

  .pagination-row {
    justify-content: flex-start;
    overflow-x: auto;
    padding: 14px;
    -webkit-overflow-scrolling: touch;
  }
}
</style>

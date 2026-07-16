import { describe, expect, it, vi } from 'vitest'
import { loadPagedRecords } from './paging'

describe('loadPagedRecords', () => {
  it('按后端上限分批加载并合并 1000 条记录', async () => {
    const fetchPage = vi.fn(async (pageNum: number, pageSize: number) => ({
      code: 200,
      data: {
        total: 1200,
        records: Array.from({ length: pageSize }, (_, index) => ({ id: (pageNum - 1) * pageSize + index + 1 })),
      },
    }))

    const result = await loadPagedRecords(fetchPage, { limit: 1000, getKey: (item) => item.id })

    expect(fetchPage).toHaveBeenCalledTimes(5)
    expect(fetchPage).toHaveBeenNthCalledWith(1, 1, 200)
    expect(result.total).toBe(1200)
    expect(result.records).toHaveLength(1000)
    expect(result.records.at(-1)?.id).toBe(1000)
  })

  it('数据不足一页时只请求一次', async () => {
    const fetchPage = vi.fn(async () => ({
      code: 200,
      data: { total: 2, records: [{ id: 1 }, { id: 2 }] },
    }))

    const result = await loadPagedRecords(fetchPage)

    expect(fetchPage).toHaveBeenCalledOnce()
    expect(result.records).toHaveLength(2)
  })
})

import type { ApiResponse } from './request'

export interface PagedData<T> {
  total: number
  records: T[]
}

interface LoadPagedOptions<T> {
  limit?: number
  pageSize?: number
  getKey?: (item: T) => number | string | undefined
}

export async function loadPagedRecords<T>(
  fetchPage: (pageNum: number, pageSize: number) => Promise<ApiResponse<PagedData<T>>>,
  options: LoadPagedOptions<T> = {},
): Promise<PagedData<T>> {
  const limit = Math.max(1, options.limit || 1000)
  const pageSize = Math.min(200, Math.max(1, options.pageSize || 200), limit)
  const firstPage = await fetchPage(1, pageSize)
  const total = Number(firstPage.data?.total || 0)
  const pageCount = Math.min(Math.ceil(total / pageSize), Math.ceil(limit / pageSize))
  const remainingPages = pageCount > 1
    ? await Promise.all(
      Array.from({ length: pageCount - 1 }, (_, index) => fetchPage(index + 2, pageSize)),
    )
    : []

  const records = [firstPage, ...remainingPages].flatMap((response) => response.data?.records || [])
  if (!options.getKey) {
    return { total, records: records.slice(0, limit) }
  }

  const uniqueRecords: T[] = []
  const seen = new Set<number | string>()
  for (const record of records) {
    const key = options.getKey(record)
    if (key === undefined || !seen.has(key)) {
      uniqueRecords.push(record)
      if (key !== undefined) seen.add(key)
    }
    if (uniqueRecords.length >= limit) break
  }

  return { total, records: uniqueRecords }
}

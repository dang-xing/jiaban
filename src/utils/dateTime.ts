export function formatLocalDateTime(value: number | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return [
    date.getFullYear(),
    '-',
    pad(date.getMonth() + 1),
    '-',
    pad(date.getDate()),
    'T',
    pad(date.getHours()),
    ':',
    pad(date.getMinutes()),
    ':',
    pad(date.getSeconds()),
  ].join('')
}

export function parseLocalDateTime(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') {
    return Number.isNaN(value) ? null : value
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^\d+$/.test(trimmed)) {
      const time = Number(trimmed)
      return Number.isNaN(time) ? null : time
    }
    const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T')
    const time = new Date(normalized).getTime()
    return Number.isNaN(time) ? null : time
  }
  return null
}

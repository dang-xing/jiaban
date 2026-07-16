export function calculateOvertimeHours(startDate: number | null, endDate: number | null) {
  if (!startDate || !endDate || endDate <= startDate) return null
  const hours = (endDate - startDate) / 3600000
  return Number(hours.toFixed(1))
}

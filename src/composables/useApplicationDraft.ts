import { computed, shallowRef } from 'vue'
import { getToken } from '@/utils/auth'
import type { ApplicationFormModel } from '@/config/applicationForms'

interface DraftRecord {
  formData: ApplicationFormModel
  savedAt: number
}

function cloneForm(form: ApplicationFormModel) {
  return JSON.parse(JSON.stringify(form)) as ApplicationFormModel
}

function normalize(value: unknown): unknown {
  if (value === null || value === undefined || value === '') return undefined
  if (Array.isArray(value)) {
    const result = value.map(normalize).filter((item) => item !== undefined)
    return result.length ? result : undefined
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {}
    Object.entries(value).forEach(([key, item]) => {
      const normalized = normalize(item)
      if (normalized !== undefined) result[key] = normalized
    })
    return Object.keys(result).length ? result : undefined
  }
  return typeof value === 'string' ? value.trim() || undefined : value
}

export function useApplicationDraft(templateCode: string, initialForm: ApplicationFormModel) {
  const tokenSuffix = getToken().slice(-16) || 'anonymous'
  const key = `jiabandata:draft:${templateCode}:${tokenSuffix}`
  const hasDraft = shallowRef(false)

  function readDraft() {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return null
      const draft = JSON.parse(raw) as DraftRecord
      hasDraft.value = Boolean(draft.formData)
      return draft
    } catch {
      clearDraft()
      return null
    }
  }

  function saveDraft(formData: ApplicationFormModel) {
    if (JSON.stringify(normalize(formData)) === JSON.stringify(normalize(initialForm))) {
      clearDraft()
      return
    }
    localStorage.setItem(key, JSON.stringify({ formData: cloneForm(formData), savedAt: Date.now() }))
    hasDraft.value = true
  }

  function clearDraft() {
    localStorage.removeItem(key)
    hasDraft.value = false
  }

  return {
    hasDraft: computed(() => hasDraft.value),
    readDraft,
    saveDraft,
    clearDraft,
  }
}

import type { DialogApi, MessageApi } from 'naive-ui'

interface FeedbackApi {
  message: MessageApi
  dialog: DialogApi
}

let feedbackApi: FeedbackApi | null = null

export function setFeedbackApi(api: FeedbackApi) {
  feedbackApi = api
}

export function clearFeedbackApi() {
  feedbackApi = null
}

export function notifyError(content: string) {
  feedbackApi?.message.error(content)
}

export function notifySuccess(content: string) {
  feedbackApi?.message.success(content)
}

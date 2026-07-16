import type { AxiosProgressEvent } from 'axios'
import request, { type ApiResponse } from './request'

interface AttachmentData {
  id?: number | string
  attachmentId?: number | string
}

export async function uploadAttachment(file: File, onProgress?: (percent: number) => void) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await request.post<unknown, ApiResponse<AttachmentData>>(
    '/attachments/upload',
    formData,
    {
      timeout: 300000,
      onUploadProgress: (event: AxiosProgressEvent) => {
        if (!event.total) return
        onProgress?.(Math.round((event.loaded / event.total) * 100))
      },
    },
  )

  const attachmentId = response.data?.id || response.data?.attachmentId
  if (!attachmentId) {
    throw new Error('上传成功，但接口未返回附件 ID')
  }
  return attachmentId
}

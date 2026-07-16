<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
  ArchiveOutline,
  CloudUploadOutline,
  DocumentAttachOutline,
} from '@vicons/ionicons5'
import type {
  UploadCustomRequestOptions,
  UploadFileInfo,
  UploadInst,
  UploadOnRemove,
} from 'naive-ui'
import { uploadAttachment } from '@/api/attachments'
import { notifyError } from '@/utils/feedback'

const emit = defineEmits<{
  change: [ids: Array<number | string>]
  uploading: [value: boolean]
}>()

const uploadRef = shallowRef<UploadInst | null>(null)
const fileList = shallowRef<UploadFileInfo[]>([])
const attachmentIds = new Map<string, number | string>()
const maxCount = 5
const maxSize = 200 * 1024 * 1024

const isUploading = computed(() =>
  fileList.value.some((file) => file.status === 'pending' || file.status === 'uploading'),
)

function syncState(list: UploadFileInfo[]) {
  fileList.value = list
  emit('uploading', isUploading.value)
}

function emitIds() {
  emit('change', Array.from(attachmentIds.values()))
}

function beforeUpload({ file }: { file: UploadFileInfo }) {
  if (!file.file) return false
  if (file.file.size > maxSize) {
    notifyError('单个附件不能超过 200MB')
    return false
  }
  return true
}

async function customRequest(options: UploadCustomRequestOptions) {
  const rawFile = options.file.file
  if (!rawFile) {
    options.onError()
    return
  }

  try {
    const id = await uploadAttachment(rawFile, (percent) => options.onProgress({ percent }))
    attachmentIds.set(options.file.id, id)
    options.onFinish()
    emitIds()
  } catch (error) {
    options.onError()
    notifyError(error instanceof Error ? error.message : '附件上传失败，请重试')
  }
}

const handleRemove: UploadOnRemove = ({ file }) => {
  attachmentIds.delete(file.id)
  emitIds()
  return true
}

function clear() {
  uploadRef.value?.clear()
  fileList.value = []
  attachmentIds.clear()
  emitIds()
  emit('uploading', false)
}

defineExpose({ clear })
</script>

<template>
  <div class="attachment-upload">
    <n-upload
      ref="uploadRef"
      v-model:file-list="fileList"
      multiple
      directory-dnd
      :max="maxCount"
      :custom-request="customRequest"
      :on-before-upload="beforeUpload"
      :on-remove="handleRemove"
      accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.7z,.png,.jpg,.jpeg,.webp"
      @update:file-list="syncState"
    >
      <n-upload-dragger>
        <div class="upload-symbol">
          <n-icon :component="CloudUploadOutline" size="25" />
        </div>
        <p class="upload-title">拖放文件到此处，或点击选择</p>
        <p class="upload-caption">最多 5 个文件，单个不超过 200MB</p>
        <div class="upload-types" aria-label="支持的附件类型">
          <span><n-icon :component="DocumentAttachOutline" /> PDF / Office / 图片</span>
          <span><n-icon :component="ArchiveOutline" /> ZIP / RAR / 7Z</span>
        </div>
      </n-upload-dragger>
    </n-upload>
  </div>
</template>

<style scoped>
.attachment-upload :deep(.n-upload-dragger) {
  padding: 28px 24px;
  border-radius: 6px;
  border-color: #cbd5df;
  background: #f8fafb;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.attachment-upload :deep(.n-upload-dragger:hover) {
  border-color: #3167f4;
  background: #f3fbf9;
}

.upload-symbol {
  width: 44px;
  height: 44px;
  margin: 0 auto 12px;
  display: grid;
  place-items: center;
  color: #3167f4;
  border: 1px solid #b8d9d4;
  border-radius: 50%;
  background: #fff;
}

.upload-title {
  margin: 0;
  color: #1f2933;
  font-size: 14px;
  font-weight: 650;
}

.upload-caption {
  margin: 6px 0 14px;
  color: #74808c;
  font-size: 12px;
}

.upload-types {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 18px;
  color: #66727e;
  font-size: 12px;
}

.upload-types span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

@media (max-width: 680px) {
  .attachment-upload :deep(.n-upload-dragger) {
    padding: 24px 14px;
  }

  .upload-title {
    font-size: 13px;
  }
}
</style>

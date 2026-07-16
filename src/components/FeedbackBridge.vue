<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { clearFeedbackApi, setFeedbackApi } from '@/utils/feedback'

setFeedbackApi({
  message: useMessage(),
  dialog: useDialog(),
})

onBeforeUnmount(clearFeedbackApi)
</script>

<template>
  <span class="feedback-bridge" aria-hidden="true" />
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import ApplicationForm from '@/components/ApplicationForm.vue'
import { overtimeFormConfig } from '@/config/applicationForms'
import { createOvertime, type OvertimePayload } from '@/api/overtime'

const route = useRoute()
const resubmitKey = route.query.resubmitKey ? String(route.query.resubmitKey) : undefined
const submit = (payload: unknown) => createOvertime(payload as OvertimePayload)
</script>

<template>
  <ApplicationForm :config="overtimeFormConfig" :submit="submit" :resubmit-key="resubmitKey" />
</template>

<script setup lang="ts">
import ApplicationForm from '@/components/ApplicationForm.vue'
import { leaveFormConfig } from '@/config/applicationForms'
import { createLeave, type LeavePayload } from '@/api/leave'

const submit = (payload: unknown) => createLeave(payload as LeavePayload)
</script>

<template>
  <ApplicationForm :config="leaveFormConfig" :submit="submit" />
</template>

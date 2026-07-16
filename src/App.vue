<script setup lang="ts">
import { dateZhCN, zhCN, type GlobalThemeOverrides } from 'naive-ui'
import FeedbackBridge from '@/components/FeedbackBridge.vue'

const themeOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#3167f4',
    primaryColorHover: '#4b7bfa',
    primaryColorPressed: '#2456d8',
    primaryColorSuppl: '#4b7bfa',
    infoColor: '#3167f4',
    successColor: '#16845b',
    warningColor: '#b66a17',
    errorColor: '#c23b45',
    borderRadius: '6px',
    fontFamily: "'Inter', 'PingFang SC', 'Microsoft YaHei', sans-serif",
  },
  Button: {
    heightMedium: '34px',
    borderRadiusMedium: '4px',
    fontWeight: '600',
  },
  Input: {
    heightMedium: '36px',
    borderRadius: '4px',
  },
  Select: {
    peers: {
      InternalSelection: {
        heightMedium: '36px',
        borderRadius: '4px',
      },
    },
  },
  DatePicker: {
    itemBorderRadius: '4px',
  },
}
</script>

<template>
  <n-config-provider :locale="zhCN" :date-locale="dateZhCN" :theme-overrides="themeOverrides">
    <n-message-provider>
      <n-dialog-provider>
        <n-notification-provider>
          <FeedbackBridge />
          <router-view />
        </n-notification-provider>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

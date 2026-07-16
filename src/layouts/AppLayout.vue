<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NIcon, type MenuOption } from 'naive-ui'
import {
  CalendarClearOutline,
  ChevronDownOutline,
  DocumentTextOutline,
  GitCompareOutline,
  LogOutOutline,
  MenuOutline,
  MoonOutline,
  TimerOutline,
} from '@vicons/ionicons5'
import { useUserStore } from '@/store/user'
import { getUserDisplayName } from '@/utils/session'
import { notifySuccess } from '@/utils/feedback'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const collapsed = shallowRef(false)
const isMobile = shallowRef(false)
const mobileNavOpen = shallowRef(false)
const loggingOut = shallowRef(false)

function renderIcon(icon: typeof CalendarClearOutline) {
  return () => h(NIcon, null, { default: () => h(icon) })
}

const menuOptions: MenuOption[] = [
  {
    label: '我的申请',
    key: 'applications',
    icon: renderIcon(DocumentTextOutline),
  },
  {
    label: '请假申请',
    key: 'leave',
    icon: renderIcon(CalendarClearOutline),
  },
  {
    label: '加班申请',
    key: 'overtime',
    icon: renderIcon(MoonOutline),
  },
  {
    label: '本地加班',
    key: 'local-overtime',
    icon: renderIcon(TimerOutline),
  },
  {
    label: '加班对比',
    key: 'overtime-comparison',
    icon: renderIcon(GitCompareOutline),
  },
]

const activeKey = computed(() => route.name === 'application-detail' ? 'applications' : String(route.name || 'leave'))
const displayName = computed(() => getUserDisplayName(userStore.userInfo))
const department = computed(() => userStore.userInfo?.deptName || '上合智办用户')
const userInitial = computed(() => displayName.value.slice(-1).toUpperCase())

function handleMenuSelect(key: string) {
  mobileNavOpen.value = false
  router.push({ name: key })
}

function updateViewport() {
  isMobile.value = window.innerWidth <= 760
  if (!isMobile.value) mobileNavOpen.value = false
}

function handleNavigationToggle() {
  if (isMobile.value) {
    mobileNavOpen.value = true
    return
  }
  collapsed.value = !collapsed.value
}

async function handleUserAction(key: string) {
  if (key !== 'logout' || loggingOut.value) return
  loggingOut.value = true
  try {
    await userStore.logout()
    notifySuccess('已退出登录')
    await router.replace('/login')
  } finally {
    loggingOut.value = false
  }
}

onMounted(() => {
  updateViewport()
  collapsed.value = window.innerWidth < 1100 && !isMobile.value
  window.addEventListener('resize', updateViewport, { passive: true })
  if (!userStore.userInfo) {
    userStore.restoreUserInfo().catch(() => undefined)
  }
})

onBeforeUnmount(() => window.removeEventListener('resize', updateViewport))
</script>

<template>
  <n-layout class="workspace" :has-sider="!isMobile">
    <n-layout-sider
      v-if="!isMobile"
      class="workspace-sidebar"
      bordered
      collapse-mode="width"
      :collapsed="collapsed"
      :collapsed-width="60"
      :width="160"
      :native-scrollbar="false"
    >
      <div class="brand" :class="{ 'is-collapsed': collapsed }">
        <img src="/logo.png" alt="上合智办" />
        <div v-if="!collapsed">
          <strong>上合智办</strong>
          <span>申请中心</span>
        </div>
      </div>

      <div v-if="!collapsed" class="nav-caption">工作事项</div>
      <n-menu
        inverted
        :value="activeKey"
        :collapsed="collapsed"
        :collapsed-width="60"
        :collapsed-icon-size="19"
        :options="menuOptions"
        @update:value="handleMenuSelect"
      />

      <div class="sidebar-foot" :class="{ 'is-collapsed': collapsed }">
        <span class="connection-dot" />
        <span v-if="!collapsed">OA 服务已连接</span>
      </div>
    </n-layout-sider>

    <n-layout class="workspace-main">
      <header class="workspace-header">
        <n-button
          quaternary
          circle
          :aria-label="isMobile ? '打开导航菜单' : '收起或展开导航'"
          @click="handleNavigationToggle"
        >
          <template #icon><n-icon :component="MenuOutline" size="20" /></template>
        </n-button>

        <strong v-if="isMobile" class="mobile-page-title">{{ route.meta.title || '申请中心' }}</strong>

        <n-dropdown
          trigger="click"
          :options="[{ label: '退出登录', key: 'logout', icon: renderIcon(LogOutOutline) }]"
          @select="handleUserAction"
        >
          <button class="user-trigger" type="button">
            <n-avatar round size="small" color="#3167f4" text-color="#ffffff">
              {{ userInitial }}
            </n-avatar>
            <span class="user-copy">
              <strong>{{ displayName }}</strong>
              <small>{{ department }}</small>
            </span>
            <n-icon :component="ChevronDownOutline" size="14" />
          </button>
        </n-dropdown>
      </header>

      <n-layout-content class="workspace-content" :native-scrollbar="false">
        <router-view />
      </n-layout-content>
    </n-layout>
  </n-layout>

  <n-drawer v-if="isMobile" v-model:show="mobileNavOpen" placement="left" :width="280">
    <div class="mobile-navigation">
      <div class="brand">
        <img src="/logo.png" alt="上合智办" />
        <div>
          <strong>上合智办</strong>
          <span>申请中心</span>
        </div>
      </div>
      <div class="nav-caption">工作事项</div>
      <n-menu
        inverted
        :value="activeKey"
        :options="menuOptions"
        @update:value="handleMenuSelect"
      />
      <div class="sidebar-foot">
        <span class="connection-dot" />
        <span>OA 服务已连接</span>
      </div>
    </div>
  </n-drawer>
</template>

<style scoped>
.workspace {
  height: 100dvh;
  background: #f2f5fa;
}

.workspace-sidebar {
  position: relative;
  background: #111a3a;
}

.brand {
  height: 60px;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 16px;
  border-bottom: 1px solid #23305a;
  overflow: hidden;
}

.brand.is-collapsed {
  justify-content: center;
  padding: 0;
}

.brand img {
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  border-radius: 8px;
}

.brand div {
  display: flex;
  flex-direction: column;
  white-space: nowrap;
}

.brand strong {
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.25;
}

.brand span {
  margin-top: 2px;
  color: #8190bc;
  font-size: 10px;
}

.nav-caption {
  padding: 18px 20px 8px;
  color: #6f7da9;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.workspace-sidebar :deep(.n-menu) {
  padding: 0;
}

.workspace-sidebar :deep(.n-menu-item-content) {
  height: 42px;
  padding-left: 20px !important;
  border-radius: 0;
}

.workspace-sidebar :deep(.n-menu-item-content--selected::before) {
  right: 0;
  left: 0;
  border-radius: 0;
  background: #3167f4;
}

.workspace-sidebar :deep(.n-menu-item-content__icon),
.workspace-sidebar :deep(.n-menu-item-content-header) {
  color: #aeb9d7;
}

.workspace-sidebar :deep(.n-menu-item-content--selected .n-menu-item-content__icon),
.workspace-sidebar :deep(.n-menu-item-content--selected .n-menu-item-content-header) {
  color: #ffffff;
}

.sidebar-foot {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 44px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 21px;
  color: #7f8db7;
  border-top: 1px solid #23305a;
  font-size: 11px;
}

.sidebar-foot.is-collapsed {
  justify-content: center;
  padding: 0;
}

.connection-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #42d392;
  box-shadow: 0 0 0 3px rgba(66, 211, 146, 0.14);
}

.workspace-main {
  min-width: 0;
}

.workspace-header {
  height: 60px;
  display: flex;
  align-items: center;
  padding: 0 18px;
  border-bottom: 1px solid #dfe5ef;
  background: #ffffff;
}

.mobile-page-title {
  min-width: 0;
  margin-left: 10px;
  overflow: hidden;
  color: #27323c;
  font-size: 15px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-trigger {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 7px 5px 5px;
  color: #5f6974;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}

.user-trigger:hover {
  background: #f3f5f7;
}

.user-copy {
  min-width: 84px;
  display: flex;
  align-items: flex-start;
  flex-direction: column;
}

.user-copy strong {
  max-width: 130px;
  overflow: hidden;
  color: #27323c;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-copy small {
  display: none;
}

.workspace-content {
  height: calc(100dvh - 60px);
  background: #f2f5fa;
}

.mobile-navigation {
  position: relative;
  height: 100%;
  overflow: hidden;
  background: #111a3a;
}

.mobile-navigation :deep(.n-menu) {
  padding: 0;
}

.mobile-navigation :deep(.n-menu-item-content) {
  height: 46px;
  padding-left: 24px !important;
  border-radius: 0;
}

.mobile-navigation :deep(.n-menu-item-content--selected::before) {
  right: 0;
  left: 0;
  border-radius: 0;
  background: #3167f4;
}

.mobile-navigation :deep(.n-menu-item-content__icon),
.mobile-navigation :deep(.n-menu-item-content-header) {
  color: #aeb9d7;
}

.mobile-navigation :deep(.n-menu-item-content--selected .n-menu-item-content__icon),
.mobile-navigation :deep(.n-menu-item-content--selected .n-menu-item-content-header) {
  color: #ffffff;
}

@media (max-width: 760px) {
  .user-copy {
    display: none;
  }

  .workspace-header {
    height: 56px;
    padding: 0 12px;
  }

  .workspace-content {
    height: calc(100dvh - 56px);
  }

  .user-trigger {
    padding-right: 0;
  }
}
</style>

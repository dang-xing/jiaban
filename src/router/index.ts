import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { getToken } from '@/utils/auth'

const isGitHubPages = import.meta.env.VITE_DEPLOY_TARGET === 'github-pages'

const router = createRouter({
  history: isGitHubPages
    ? createWebHashHistory(import.meta.env.BASE_URL)
    : createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/login/index.vue'),
      meta: { public: true, title: '账号登录' },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      redirect: '/applications',
      children: [
        {
          path: 'applications',
          name: 'applications',
          component: () => import('@/views/applications/index.vue'),
          meta: { title: '我的申请' },
        },
        {
          path: 'applications/:id',
          name: 'application-detail',
          component: () => import('@/views/applications/detail.vue'),
          meta: { title: '申请详情' },
        },
        {
          path: 'leave',
          name: 'leave',
          component: () => import('@/views/leave/index.vue'),
          meta: { title: '请假申请' },
        },
        {
          path: 'overtime',
          name: 'overtime',
          component: () => import('@/views/overtime/index.vue'),
          meta: { title: '加班申请' },
        },
        {
          path: 'local-overtime',
          name: 'local-overtime',
          component: () => import('@/views/local-overtime/index.vue'),
          meta: { title: '本地加班' },
        },
        {
          path: 'overtime-comparison',
          name: 'overtime-comparison',
          component: () => import('@/views/overtime-comparison/index.vue'),
          meta: { title: '加班对比' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.beforeEach((to) => {
  const token = getToken()

  if (!to.meta.public && !token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  if (to.name === 'login' && token) {
    return typeof to.query.redirect === 'string' ? to.query.redirect : '/applications'
  }

  document.title = `${String(to.meta.title || '申请中心')} · 上合智办`
  return true
})

export default router

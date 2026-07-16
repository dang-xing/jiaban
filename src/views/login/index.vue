<script setup lang="ts">
import { onMounted, reactive, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMessage, type FormInst, type FormRules } from 'naive-ui'
import {
  CheckmarkCircleOutline,
  EyeOffOutline,
  EyeOutline,
  KeyOutline,
  LockClosedOutline,
  PersonOutline,
  ShieldCheckmarkOutline,
} from '@vicons/ionicons5'
import { useUserStore } from '@/store/user'
import { getRememberedUsername, setRememberedUsername } from '@/utils/auth'

const router = useRouter()
const route = useRoute()
const message = useMessage()
const userStore = useUserStore()
const formRef = shallowRef<FormInst | null>(null)
const loading = shallowRef(false)
const showPassword = shallowRef(false)
const rememberUsername = shallowRef(false)
const form = reactive({ username: '', password: '' })

const rules: FormRules = {
  username: { required: true, message: '请输入手机号或工号', trigger: ['blur', 'input'] },
  password: { required: true, message: '请输入密码', trigger: ['blur', 'input'] },
}

async function handleLogin() {
  try {
    await formRef.value?.validate()
  } catch {
    return
  }

  loading.value = true
  try {
    await userStore.loginWithPassword({ username: form.username.trim(), password: form.password })
    setRememberedUsername(rememberUsername.value ? form.username.trim() : '')
    message.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/applications'
    await router.replace(redirect)
  } catch (error) {
    if (error instanceof Error && error.message.includes('Token')) {
      message.error(error.message)
    }
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  const remembered = getRememberedUsername()
  if (remembered) {
    form.username = remembered
    rememberUsername.value = true
  }
})
</script>

<template>
  <main class="login-page">
    <section class="brand-panel">
      <div class="brand-lockup">
        <img src="/logo.png" alt="上合智办" />
        <div>
          <strong>上合智办</strong>
          <span>SHANGHE OFFICE</span>
        </div>
      </div>

      <div class="brand-statement">
        <p>申请中心</p>
        <h1>每一次申请，<br />都有清晰的去向。</h1>
        <div class="brand-rule" />
        <span>请假与加班事项统一提交，自动进入企业审批流程。</span>
      </div>

      <div class="flow-proof" aria-label="申请处理流程">
        <div><b>01</b><span>填写事项</span></div>
        <i />
        <div><b>02</b><span>流程审批</span></div>
        <i />
        <div><b>03</b><span>人事归档</span></div>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-box">
        <div class="login-heading">
          <span class="login-symbol"><n-icon :component="KeyOutline" size="22" /></span>
          <div>
            <p>欢迎回来</p>
            <h2>登录企业账号</h2>
          </div>
        </div>
        <p class="login-intro">使用与上合智办用户端相同的手机号、工号和密码。</p>

        <n-form ref="formRef" :model="form" :rules="rules" label-placement="top" size="large">
          <n-form-item label="手机号或工号" path="username">
            <n-input v-model:value="form.username" placeholder="请输入手机号或工号" clearable @keyup.enter="handleLogin">
              <template #prefix><n-icon :component="PersonOutline" color="#7b8792" /></template>
            </n-input>
          </n-form-item>
          <n-form-item label="密码" path="password">
            <n-input
              v-model:value="form.password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              @keyup.enter="handleLogin"
            >
              <template #prefix><n-icon :component="LockClosedOutline" color="#7b8792" /></template>
              <template #suffix>
                <n-button quaternary circle size="small" :aria-label="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword">
                  <template #icon><n-icon :component="showPassword ? EyeOffOutline : EyeOutline" /></template>
                </n-button>
              </template>
            </n-input>
          </n-form-item>

          <div class="login-options">
            <n-checkbox v-model:checked="rememberUsername">记住账号</n-checkbox>
            <span><n-icon :component="ShieldCheckmarkOutline" /> 加密传输</span>
          </div>

          <n-button class="login-submit" type="primary" size="large" block :loading="loading" @click="handleLogin">
            <template #icon><n-icon :component="CheckmarkCircleOutline" /></template>
            安全登录
          </n-button>
        </n-form>

        <footer class="login-footer">
          <span>上合智办企业内部系统</span>
          <b>·</b>
          <span>操作可追溯</span>
        </footer>
      </div>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(420px, 0.92fr) minmax(520px, 1.08fr);
  background: #f7f9fa;
}

.brand-panel {
  position: relative;
  min-height: 100vh;
  display: flex;
  justify-content: space-between;
  flex-direction: column;
  padding: 42px 54px 48px;
  color: #eaf6f3;
  overflow: hidden;
  background: #113c42;
}

.brand-panel::after {
  content: '';
  position: absolute;
  right: -140px;
  bottom: 80px;
  width: 390px;
  height: 390px;
  border: 1px solid rgba(130, 211, 195, 0.16);
  border-radius: 50%;
  box-shadow: 0 0 0 54px rgba(130, 211, 195, 0.04), 0 0 0 108px rgba(130, 211, 195, 0.025);
}

.brand-lockup {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-lockup img {
  width: 44px;
  height: 44px;
  border-radius: 10px;
}

.brand-lockup div {
  display: flex;
  flex-direction: column;
}

.brand-lockup strong {
  font-family: 'STSong', 'Songti SC', serif;
  font-size: 20px;
  line-height: 1.2;
}

.brand-lockup span {
  margin-top: 3px;
  color: #91b7b5;
  font-size: 9px;
  letter-spacing: 0.14em;
}

.brand-statement {
  position: relative;
  z-index: 1;
  max-width: 520px;
  margin: auto 0;
}

.brand-statement > p {
  margin: 0 0 18px;
  color: #73c8ba;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.brand-statement h1 {
  margin: 0;
  font-family: 'STSong', 'Songti SC', serif;
  font-size: clamp(38px, 4vw, 58px);
  font-weight: 600;
  line-height: 1.32;
  letter-spacing: 0;
}

.brand-rule {
  width: 48px;
  height: 2px;
  margin: 28px 0 20px;
  background: #57b8a9;
}

.brand-statement span {
  display: block;
  max-width: 410px;
  color: #a9c5c4;
  font-size: 14px;
  line-height: 1.8;
}

.flow-proof {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  max-width: 430px;
}

.flow-proof div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.flow-proof b {
  color: #5fc1b2;
  font-size: 10px;
}

.flow-proof span {
  color: #b8cecd;
  font-size: 11px;
  white-space: nowrap;
}

.flow-proof i {
  height: 1px;
  flex: 1;
  margin: 0 14px;
  background: rgba(157, 195, 192, 0.28);
}

.login-panel {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 40px;
  background: #f7f9fa;
}

.login-box {
  width: min(100%, 430px);
}

.login-heading {
  display: flex;
  align-items: center;
  gap: 14px;
}

.login-symbol {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  color: #087f73;
  border: 1px solid #bfdbd6;
  border-radius: 50%;
  background: #edf8f5;
}

.login-heading p {
  margin: 0 0 2px;
  color: #087f73;
  font-size: 11px;
  font-weight: 700;
}

.login-heading h2 {
  margin: 0;
  color: #1d2832;
  font-family: 'STSong', 'Songti SC', serif;
  font-size: 28px;
  line-height: 1.25;
}

.login-intro {
  margin: 18px 0 30px;
  color: #78838e;
  font-size: 13px;
}

.login-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: -2px 0 24px;
}

.login-options span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #7d8791;
  font-size: 11px;
}

.login-submit {
  height: 46px;
}

.login-footer {
  display: flex;
  justify-content: center;
  gap: 7px;
  margin-top: 28px;
  color: #9aa2aa;
  font-size: 11px;
}

.login-footer b {
  font-weight: 400;
}

@media (max-width: 940px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .brand-panel {
    min-height: 260px;
    padding: 28px 34px;
  }

  .brand-statement {
    margin: 36px 0 18px;
  }

  .brand-statement h1 {
    font-size: 34px;
  }

  .brand-rule,
  .brand-statement span,
  .flow-proof {
    display: none;
  }

  .login-panel {
    min-height: calc(100vh - 260px);
    padding: 40px 24px;
  }
}

@media (max-width: 520px) {
  .brand-panel {
    min-height: 210px;
    padding: 22px 20px;
  }

  .brand-panel::after {
    right: -180px;
    bottom: -110px;
    width: 320px;
    height: 320px;
  }

  .brand-statement {
    margin: 28px 0 0;
  }

  .brand-statement > p {
    margin-bottom: 8px;
    font-size: 10px;
  }

  .brand-statement h1 {
    font-size: 28px;
  }

  .login-panel {
    min-height: calc(100vh - 210px);
    padding: 32px 18px;
  }

  .login-heading h2 {
    font-size: 25px;
  }

  .login-intro {
    margin: 16px 0 26px;
  }
}
</style>

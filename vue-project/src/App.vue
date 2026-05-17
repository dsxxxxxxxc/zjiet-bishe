<script setup>
import { ref, onMounted, nextTick, computed } from 'vue'
import axios from 'axios'
import * as echarts from 'echarts' // 👈 引入图表库

const tasks = ref([])
const currentUserId = ref(null)
const currentUserName = ref('')
const currentUserRole = ref('')
// 控制顶部导航栏，新增了 'dashboard' (数据中心)
const currentTab = ref('hall') 
const currentView = ref('hall') 
const activeTask = ref(null)
const annotationInput = ref('')
const chartRef = ref(null) // 图表的挂载点
const statusTab = ref('pending')
const showRegister = ref(false)
const showLogin = ref(false)
const showAssign = ref(false)
const showReassign = ref(false)
const showActionConfirm = ref(false)
const registerForm = ref({ username: '', email: '', password: '' })
const registerLoading = ref(false)
const registerError = ref('')
const registerSuccess = ref('')
const loginForm = ref({ account: '', password: '' })
const loginLoading = ref(false)
const loginError = ref('')
const users = ref([])
const assignTaskId = ref(null)
const assignUserId = ref('')
const assignError = ref('')
const reassignTaskId = ref(null)
const reassignUserId = ref('')
const reassignError = ref('')
const actionTaskId = ref(null)
const actionType = ref('')
const actionError = ref('')

const getWeekStart = (date) => {
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const start = new Date(date)
  start.setDate(date.getDate() + diff)
  start.setHours(0, 0, 0, 0)
  return start
}

const weeklyCompletedCount = computed(() => {
  if (!currentUserId.value) return 0
  const weekStart = getWeekStart(new Date())
  return tasks.value.filter(task => {
    if (task.status !== 'completed') return false
    if (task.assignee?.id !== currentUserId.value) return false
    if (!task.updatedAt) return false
    return new Date(task.updatedAt) >= weekStart
  }).length
})

const filteredTasks = computed(() => {
  const isSupervisor = currentUserRole.value === 'supervisor'
  const isLoggedIn = Boolean(currentUserId.value)
  const isMine = (task) => task.assignee?.id === currentUserId.value

  if (statusTab.value === 'in_progress') {
    return tasks.value.filter(task => task.status === 'in_progress' && (isSupervisor || (isLoggedIn && isMine(task))))
  }
  if (statusTab.value === 'completed') {
    return tasks.value.filter(task => task.status === 'completed' && (isSupervisor || (isLoggedIn && isMine(task))))
  }
  return tasks.value.filter(task => {
    if (task.status === 'pending') return true
    if (!isLoggedIn) return false
    return !isSupervisor && isMine(task)
  })
})

// --- 网络请求与核心逻辑 (保持不变) ---
const fetchTasks = async () => {
  try {
    const response = await axios.get('http://localhost:3000/tasks')
    tasks.value = response.data
    // 每次拉取完数据后，如果当前在数据中心，就刷新图表
    if (currentTab.value === 'dashboard') {
      nextTick(() => renderChart())
    }
  } catch (error) {
    console.error('获取任务失败:', error)
  }
}

const claimTask = async (taskId) => {
  if (!currentUserId.value) {
    showLogin.value = true
    return
  }
  try {
    await axios.post(`http://localhost:3000/tasks/${taskId}/claim`, { userId: currentUserId.value })
    alert('🎉 抢单成功！')
    statusTab.value = 'in_progress'
    fetchTasks()
  } catch (error) {
    alert(`❌ 抢单失败: ${error.response?.data?.message || '错误'}`)
  }
}

const fetchUsers = async () => {
  try {
    const response = await axios.get('http://localhost:3000/users')
    users.value = response.data
  } catch (error) {
    console.error('获取用户失败:', error)
  }
}

const openAssign = async (taskId) => {
  assignTaskId.value = taskId
  assignUserId.value = ''
  assignError.value = ''
  showAssign.value = true
  await fetchUsers()
}

const openReassign = async (taskId) => {
  reassignTaskId.value = taskId
  reassignUserId.value = ''
  reassignError.value = ''
  showReassign.value = true
  await fetchUsers()
}

const submitReassign = async () => {
  reassignError.value = ''
  if (!reassignTaskId.value || !reassignUserId.value) {
    reassignError.value = '请选择要改派的用户'
    return
  }

  try {
    await axios.post(`http://localhost:3000/tasks/${reassignTaskId.value}/reassign`, {
      supervisorId: currentUserId.value,
      assigneeId: Number(reassignUserId.value)
    })
    showReassign.value = false
    fetchTasks()
  } catch (error) {
    reassignError.value = error.response?.data?.message || '改派失败'
  }
}

const openActionConfirm = (taskId, type) => {
  actionTaskId.value = taskId
  actionType.value = type
  actionError.value = ''
  showActionConfirm.value = true
}

const submitActionConfirm = async () => {
  actionError.value = ''
  if (!actionTaskId.value || !actionType.value) return

  try {
    const endpoint = actionType.value === 'force'
      ? 'force-complete'
      : actionType.value === 'reopen'
        ? 'reopen'
        : 'reset'
    await axios.post(`http://localhost:3000/tasks/${actionTaskId.value}/${endpoint}`, {
      supervisorId: currentUserId.value,
    })
    showActionConfirm.value = false
    fetchTasks()
  } catch (error) {
    actionError.value = error.response?.data?.message || '操作失败'
  }
}

const submitAssign = async () => {
  assignError.value = ''
  if (!assignTaskId.value || !assignUserId.value) {
    assignError.value = '请选择要分配的用户'
    return
  }

  try {
    await axios.post(`http://localhost:3000/tasks/${assignTaskId.value}/assign`, {
      supervisorId: currentUserId.value,
      assigneeId: Number(assignUserId.value)
    })
    showAssign.value = false
    statusTab.value = 'in_progress'
    fetchTasks()
  } catch (error) {
    assignError.value = error.response?.data?.message || '分配失败'
  }
}

const submitTask = async () => {
  if (!annotationInput.value) return alert('请先填写标注结果再提交！')
  try {
    await axios.post(`http://localhost:3000/tasks/${activeTask.value.id}/submit`, {
      annotationResult: annotationInput.value
    })
    alert('✅ 提交成功！')
    annotationInput.value = ''
    switchTab('hall')
  } catch (error) {
    alert(`❌ 提交失败: ${error.response?.data?.message}`)
  }
}

const submitRegister = async () => {
  registerError.value = ''
  registerSuccess.value = ''

  const username = registerForm.value.username.trim()
  const email = registerForm.value.email.trim()
  const password = registerForm.value.password

  if (!username || !email || !password) {
    registerError.value = '请完整填写用户名、邮箱、密码'
    return
  }

  registerLoading.value = true

  try {
    await axios.post('http://localhost:3000/users/register', {
      username,
      email,
      password,
    })
    registerSuccess.value = '注册成功，请使用新账号登录。'
    registerForm.value = { username: '', email: '', password: '' }
  } catch (error) {
    registerError.value = error.response?.data?.message || '注册失败'
  } finally {
    registerLoading.value = false
  }
}

const submitLogin = async () => {
  loginError.value = ''
  const account = loginForm.value.account.trim()
  const password = loginForm.value.password

  if (!account || !password) {
    loginError.value = '请填写账号和密码'
    return
  }

  loginLoading.value = true

  try {
    const response = await axios.post('http://localhost:3000/users/login', {
      account,
      password,
    })
    currentUserId.value = response.data.id
    currentUserName.value = response.data.username
    currentUserRole.value = response.data.role || ''
    localStorage.setItem('currentUserId', String(response.data.id))
    localStorage.setItem('currentUserName', response.data.username)
    localStorage.setItem('currentUserRole', response.data.role || '')
    showLogin.value = false
    loginForm.value = { account: '', password: '' }
  } catch (error) {
    loginError.value = error.response?.data?.message || '登录失败'
  } finally {
    loginLoading.value = false
  }
}

const logout = () => {
  currentUserId.value = null
  currentUserName.value = ''
  currentUserRole.value = ''
  localStorage.removeItem('currentUserId')
  localStorage.removeItem('currentUserName')
  localStorage.removeItem('currentUserRole')
}

const openWorkspace = (task) => {
  activeTask.value = task
  currentView.value = 'workspace'
}

// --- 导航与视图切换 ---
const switchTab = (tab) => {
  currentTab.value = tab
  if (tab === 'hall') {
    currentView.value = 'hall'
    activeTask.value = null
    if (myChart) {
      myChart.dispose()
      myChart = null
    }
  } else if (tab === 'dashboard') {
    currentView.value = 'dashboard'
    // 等待 DOM 渲染完成后再画图
    nextTick(() => {
      renderChart()
      if (myChart) {
        myChart.resize()
      }
    })
  } else if (tab === 'admin') {
    currentView.value = 'admin'
  }
  fetchTasks()
}

// --- 📊 ECharts 图表渲染逻辑 ---
let myChart = null
const renderChart = () => {
  if (!chartRef.value) return
  if (!myChart) {
    myChart = echarts.init(chartRef.value)
  }

  // 自动统计各项任务的数量
  const pending = tasks.value.filter(t => t.status === 'pending').length
  const inProgress = tasks.value.filter(t => t.status === 'in_progress').length
  const completed = tasks.value.filter(t => t.status === 'completed').length

  const option = {
    title: { text: '团队项目整体完成度', left: 'center' },
    tooltip: { trigger: 'item', formatter: '{b}: {c} 个 ({d}%)' },
    legend: { bottom: '0', left: 'center' },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'], // 变成好看的圆环图
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
        data: [
          { value: pending, name: '待领取 (Pending)', itemStyle: { color: '#ef5350' } },
          { value: inProgress, name: '标注中 (In Progress)', itemStyle: { color: '#42a5f5' } },
          { value: completed, name: '已完成 (Completed)', itemStyle: { color: '#66bb6a' } }
        ]
      }
    ]
  }
  myChart.setOption(option)
}

onMounted(() => {
  const savedId = localStorage.getItem('currentUserId')
  const savedName = localStorage.getItem('currentUserName')
  const savedRole = localStorage.getItem('currentUserRole')
  if (savedId) {
    currentUserId.value = Number(savedId)
    currentUserName.value = savedName || ''
    currentUserRole.value = savedRole || ''
  }
  fetchTasks()
})
</script>

<template>
  <div class="app-container">
    <aside class="side-nav">
        <div class="brand">
          <div class="brand-mark"></div>
          <span>数据服务</span>
        </div>
      <button
        :class="['side-link', currentTab === 'dashboard' ? 'active' : '']"
        @click="switchTab('dashboard')"
      >
        <span class="icon-dot"></span>
        仪表盘
      </button>
      <button
        :class="['side-link', currentTab === 'hall' ? 'active' : '']"
        @click="switchTab('hall')"
      >
        <span class="icon-dot"></span>
        数据服务
      </button>
      <button
        :class="['side-link', currentTab === 'admin' ? 'active' : '']"
        @click="switchTab('admin')"
      >
        <span class="icon-dot"></span>
        任务流转
      </button>
    </aside>

    <div class="page-shell">
      <header class="top-bar">
        <div class="title-block">
          <h1>{{ currentTab === 'hall' ? '数据服务' : currentTab === 'admin' ? '任务流转' : '仪表盘' }}</h1>
          <p>任务流转与进度追踪</p>
        </div>
        <div class="top-actions">
          <div class="search-box">
            <span class="search-icon"></span>
            <input type="text" placeholder="按任务名搜索" />
          </div>
          <div v-if="currentUserId" class="user-badge">
            已登录：{{ currentUserName || '用户' }}
            <button class="ghost-btn alt" @click="logout">退出</button>
          </div>
          <button v-else class="ghost-btn alt" @click="showLogin = true">登录</button>
          <button class="ghost-btn" @click="showRegister = true">注册</button>
        </div>
      </header>

      <div class="main-content">
        <!-- 任务大厅 -->
        <div v-if="currentTab === 'hall'">
          <div class="pill-tabs">
            <button
              class="pill-tab"
              :class="statusTab === 'pending' ? 'active' : ''"
              @click="statusTab = 'pending'"
            >
              新任务
            </button>
            <button
              class="pill-tab"
              :class="statusTab === 'in_progress' ? 'active' : ''"
              @click="statusTab = 'in_progress'"
            >
              进行中
            </button>
            <button
              class="pill-tab"
              :class="statusTab === 'completed' ? 'active' : ''"
              @click="statusTab = 'completed'"
            >
              已关闭
            </button>
          </div>

          <div v-if="currentView === 'hall'" class="task-grid">
            <div v-for="task in filteredTasks" :key="task.id" class="task-card">
              <div class="task-header">
                <h3>{{ task.title }}</h3>
                <span :class="['status-badge', task.status]">
                  {{ task.status === 'pending' ? '待领取' : task.status === 'in_progress' ? '标注中' : '已完成' }}
                </span>
              </div>
              <p class="time">创建于: {{ new Date(task.createdAt).toLocaleString() }}</p>

              <button v-if="task.status === 'pending'" @click="claimTask(task.id)" class="btn claim-btn">✋ 抢单认领</button>
              <button v-else-if="task.status === 'in_progress' && task.assignee?.id === currentUserId" @click="openWorkspace(task)" class="btn work-btn">💻 进入工作台</button>
              <button v-else disabled class="btn disabled-btn">不可操作</button>
            </div>
          </div>

          <div v-else-if="currentView === 'workspace'" class="workspace">
            <div class="ws-header">
              <h2>🛠️ 工作台：{{ activeTask.title }}</h2>
              <button @click="switchTab('hall')" class="btn back-btn">返回大厅</button>
            </div>
            <div class="ws-content">
              <div class="data-box">{{ activeTask.rawData }}</div>
              <div class="action-box">
                <textarea v-model="annotationInput" placeholder="请输入标注结果 (JSON)" rows="6"></textarea>
                <button @click="submitTask" class="btn submit-btn">🚀 提交结果</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 任务流转（主管） -->
        <div v-else-if="currentTab === 'admin'" class="admin-panel">
          <div v-if="currentUserRole === 'supervisor'" class="admin-body">
            <p class="admin-tip">仅显示待分配任务，点击任务卡片里的“分配任务”进行指派。</p>
            <div class="task-grid">
              <div v-for="task in tasks.filter(t => t.status === 'pending')" :key="task.id" class="task-card">
                <div class="task-header">
                  <h3>{{ task.title }}</h3>
                  <span class="status-badge pending">待领取</span>
                </div>
                <p class="time">创建于: {{ new Date(task.createdAt).toLocaleString() }}</p>
                <button class="btn assign-btn" @click="openAssign(task.id)">🧭 分配任务</button>
              </div>
            </div>
            <p class="admin-tip">进行中任务：可改派、强制完成或撤回。</p>
            <div class="task-grid">
              <div v-for="task in tasks.filter(t => t.status === 'in_progress')" :key="task.id" class="task-card">
                <div class="task-header">
                  <h3>{{ task.title }}</h3>
                  <span class="status-badge in_progress">标注中</span>
                </div>
                <p class="time">当前标注员: {{ task.assignee?.username || '未知' }}</p>
                <button class="btn assign-btn" @click="openReassign(task.id)">🔁 改派用户</button>
                <button class="btn force-btn" @click="openActionConfirm(task.id, 'force')">✅ 强制完成</button>
                <button class="btn reset-btn" @click="openActionConfirm(task.id, 'reset')">↩️ 撤回待领取</button>
              </div>
            </div>
            <p class="admin-tip">已关闭任务：可改派、重新打开或撤回。</p>
            <div class="task-grid">
              <div v-for="task in tasks.filter(t => t.status === 'completed')" :key="task.id" class="task-card">
                <div class="task-header">
                  <h3>{{ task.title }}</h3>
                  <span class="status-badge completed">已完成</span>
                </div>
                <p class="time">完成标注员: {{ task.assignee?.username || '未知' }}</p>
                <button class="btn assign-btn" @click="openReassign(task.id)">🔁 改派用户</button>
                <button class="btn reopen-btn" @click="openActionConfirm(task.id, 'reopen')">♻️ 重新打开</button>
                <button class="btn reset-btn" @click="openActionConfirm(task.id, 'reset')">↩️ 撤回待领取</button>
              </div>
            </div>
          </div>
          <div v-else class="admin-locked">
            <h3>权限不足</h3>
            <p>该页面仅主管可操作，请使用主管账号登录。</p>
          </div>
        </div>

        <!-- 数据报表中心 -->
        <div v-else-if="currentTab === 'dashboard'" class="dashboard">
          <div class="stat-cards">
            <div class="stat-card">
              <h4>总任务数</h4>
              <div class="number">{{ tasks.length }}</div>
            </div>
            <div class="stat-card">
              <h4>我的产出 (本周完成)</h4>
              <div class="number text-green">{{ weeklyCompletedCount }}</div>
            </div>
          </div>

          <div class="chart-container" ref="chartRef"></div>
        </div>
      </div>
    </div>

    <div v-if="showRegister" class="modal-backdrop" @click.self="showRegister = false">
      <div class="modal-card">
        <div class="modal-header">
          <h3>创建账号</h3>
          <button class="icon-close" @click="showRegister = false">×</button>
        </div>
        <div class="modal-body">
          <label class="field">
            <span>用户名</span>
            <input v-model="registerForm.username" type="text" placeholder="请输入用户名" />
          </label>
          <label class="field">
            <span>邮箱</span>
            <input v-model="registerForm.email" type="email" placeholder="请输入邮箱" />
          </label>
          <label class="field">
            <span>密码</span>
            <input v-model="registerForm.password" type="password" placeholder="请输入密码" />
          </label>
          <button class="btn submit-btn" @click="submitRegister" :disabled="registerLoading">
            {{ registerLoading ? '提交中...' : '注册' }}
          </button>
          <p v-if="registerError" class="form-error">{{ registerError }}</p>
          <p v-if="registerSuccess" class="form-success">{{ registerSuccess }}</p>
        </div>
      </div>
    </div>

    <div v-if="showLogin" class="modal-backdrop" @click.self="showLogin = false">
      <div class="modal-card">
        <div class="modal-header">
          <h3>登录</h3>
          <button class="icon-close" @click="showLogin = false">×</button>
        </div>
        <div class="modal-body">
          <label class="field">
            <span>账号 (用户名或邮箱)</span>
            <input v-model="loginForm.account" type="text" placeholder="请输入用户名或邮箱" />
          </label>
          <label class="field">
            <span>密码</span>
            <input v-model="loginForm.password" type="password" placeholder="请输入密码" />
          </label>
          <button class="btn submit-btn" @click="submitLogin" :disabled="loginLoading">
            {{ loginLoading ? '登录中...' : '登录' }}
          </button>
          <p v-if="loginError" class="form-error">{{ loginError }}</p>
        </div>
      </div>
    </div>

    <div v-if="showAssign" class="modal-backdrop" @click.self="showAssign = false">
      <div class="modal-card">
        <div class="modal-header">
          <h3>分配任务</h3>
          <button class="icon-close" @click="showAssign = false">×</button>
        </div>
        <div class="modal-body">
          <label class="field">
            <span>选择标注员</span>
            <select v-model="assignUserId">
              <option value="">请选择用户</option>
              <option
                v-for="user in users.filter(u => u.role === 'annotator')"
                :key="user.id"
                :value="String(user.id)"
              >
                {{ user.username }}
              </option>
            </select>
          </label>
          <button class="btn submit-btn" @click="submitAssign">确认分配</button>
          <p v-if="assignError" class="form-error">{{ assignError }}</p>
        </div>
      </div>
    </div>

    <div v-if="showReassign" class="modal-backdrop" @click.self="showReassign = false">
      <div class="modal-card">
        <div class="modal-header">
          <h3>改派任务</h3>
          <button class="icon-close" @click="showReassign = false">×</button>
        </div>
        <div class="modal-body">
          <label class="field">
            <span>选择新标注员</span>
            <select v-model="reassignUserId">
              <option value="">请选择用户</option>
              <option
                v-for="user in users.filter(u => u.role === 'annotator')"
                :key="user.id"
                :value="String(user.id)"
              >
                {{ user.username }}
              </option>
            </select>
          </label>
          <button class="btn submit-btn" @click="submitReassign">确认改派</button>
          <p v-if="reassignError" class="form-error">{{ reassignError }}</p>
        </div>
      </div>
    </div>

    <div v-if="showActionConfirm" class="modal-backdrop" @click.self="showActionConfirm = false">
      <div class="modal-card">
        <div class="modal-header">
          <h3>{{ actionType === 'force' ? '强制完成' : '撤回待领取' }}</h3>
          <button class="icon-close" @click="showActionConfirm = false">×</button>
        </div>
        <div class="modal-body">
          <p class="admin-tip">
            {{
              actionType === 'force'
                ? '确认将该任务标记为完成吗？'
                : actionType === 'reopen'
                  ? '确认将该任务重新打开为进行中吗？'
                  : '确认撤回为待领取状态吗？'
            }}
          </p>
          <button class="btn submit-btn" @click="submitActionConfirm">确认</button>
          <p v-if="actionError" class="form-error">{{ actionError }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap');

:root {
  --bg: #171a1d;
  --panel: #1f2327;
  --panel-soft: #23282d;
  --stroke: #2d3238;
  --text: #f2f4f6;
  --muted: #9aa3ad;
  --accent: #f4d35e;
  --accent-strong: #f0b429;
}

.app-container {
  font-family: 'IBM Plex Sans', 'Segoe UI', sans-serif;
  background: radial-gradient(900px 500px at 20% -20%, rgba(244, 211, 94, 0.1), transparent 60%),
              radial-gradient(700px 400px at 90% 10%, rgba(86, 132, 255, 0.14), transparent 60%),
              var(--bg);
  min-height: 100vh;
  width: 100vw;
  display: grid;
  grid-template-columns: 220px 1fr;
  color: var(--text);
}

.side-nav {
  padding: 28px 18px;
  border-right: 1px solid var(--stroke);
  background: linear-gradient(180deg, rgba(31, 35, 39, 0.92) 0%, rgba(23, 26, 29, 0.98) 100%);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  letter-spacing: 0.4px;
}
.brand-mark {
  width: 28px;
  height: 28px;
  background: conic-gradient(from 120deg, var(--accent-strong), #f2e6a2, var(--accent));
  clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
}
.side-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  font-weight: 600;
  transition: color 0.2s ease, background 0.2s ease, border-color 0.2s ease;
}
.side-link.active {
  background: rgba(244, 211, 94, 0.12);
  border-color: rgba(244, 211, 94, 0.35);
  color: var(--text);
}
.side-link.ghost { opacity: 0.6; }
.icon-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 10px rgba(244, 211, 94, 0.6);
}

.page-shell { display: flex; flex-direction: column; min-height: 100vh; }

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 26px 32px 10px;
}
.title-block h1 {
  margin: 0;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 2em;
}
.title-block p {
  margin: 6px 0 0;
  color: var(--muted);
}
.top-actions { display: flex; align-items: center; gap: 14px; }
.user-badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 12px;
  background: #1b2432;
  border: 1px solid var(--stroke);
  color: var(--text);
  font-size: 0.9em;
}
.ghost-btn {
  background: transparent;
  border: 1px solid var(--stroke);
  color: var(--text);
  padding: 8px 14px;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
}
.ghost-btn.alt {
  border-color: #3a4a63;
  color: #c5d0e0;
}
.assign-btn {
  background: linear-gradient(135deg, #f4d35e 0%, #f0b429 100%);
  color: #1a1a1a;
  margin-top: 10px;
}
.force-btn {
  background: linear-gradient(135deg, #7df3b3 0%, #3ecf8e 100%);
  color: #0b2b1a;
  margin-top: 10px;
}
.reset-btn {
  background: linear-gradient(135deg, #8ab4ff 0%, #5b8def 100%);
  color: #0b1c3a;
  margin-top: 10px;
}
.reopen-btn {
  background: linear-gradient(135deg, #ffd6a5 0%, #ff9f1c 100%);
  color: #3a1e00;
  margin-top: 10px;
}
.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--panel);
  border: 1px solid var(--stroke);
  border-radius: 12px;
  padding: 8px 12px;
}
.search-box input {
  background: transparent;
  border: none;
  color: var(--text);
  outline: none;
}
.search-icon {
  width: 12px;
  height: 12px;
  border: 2px solid var(--muted);
  border-radius: 50%;
  position: relative;
}
.search-icon::after {
  content: '';
  position: absolute;
  width: 6px;
  height: 2px;
  background: var(--muted);
  right: -6px;
  bottom: -2px;
  transform: rotate(45deg);
}
.pill {
  background: var(--panel-soft);
  color: var(--accent);
  border: 1px solid var(--stroke);
  border-radius: 999px;
  padding: 8px 14px;
  font-weight: 600;
}

.main-content {
  padding: 0 32px 40px;
  width: 100%;
  box-sizing: border-box;
}

/* 任务卡片样式 */
.pill-tabs { display: inline-flex; background: var(--panel); padding: 6px; border-radius: 12px; border: 1px solid var(--stroke); }
.pill-tab {
  background: transparent;
  border: none;
  color: var(--muted);
  padding: 8px 16px;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
}
.pill-tab.active { background: rgba(244, 211, 94, 0.2); color: var(--text); }

.filters {
  margin: 16px 0 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.filter-chip {
  background: var(--panel);
  border: 1px solid var(--stroke);
  color: var(--muted);
  padding: 8px 14px;
  border-radius: 12px;
  cursor: pointer;
}
.reset-link {
  background: transparent;
  border: none;
  color: var(--text);
  font-weight: 600;
  cursor: pointer;
}
.sort-pill {
  margin-left: auto;
  padding: 8px 12px;
  background: var(--panel);
  border: 1px solid var(--stroke);
  border-radius: 12px;
  color: var(--muted);
}
.sort-pill strong { color: var(--text); }

.task-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; }
.task-card {
  background: var(--panel);
  border-radius: 16px;
  padding: 20px;
  border: 1px solid var(--stroke);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  animation: rise-in 0.4s ease both;
}
.task-card:hover { transform: translateY(-4px); box-shadow: 0 16px 32px rgba(0, 0, 0, 0.35); }
.task-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
h3 { margin: 0; font-size: 1.05em; font-family: 'Space Grotesk', sans-serif; color: var(--text); }
.status-badge { padding: 4px 10px; border-radius: 999px; font-size: 0.75em; font-weight: 600; }
.status-badge.pending { background: rgba(244, 211, 94, 0.15); color: var(--accent); }
.status-badge.in_progress { background: rgba(90, 145, 255, 0.2); color: #a9c7ff; }
.status-badge.completed { background: rgba(94, 220, 157, 0.2); color: #8ee9b7; }
.time { color: var(--muted); font-size: 0.85em; margin-bottom: 15px; }

/* 按钮通用 */
.btn {
  border: none;
  padding: 12px 14px;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
  width: 100%;
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}
.claim-btn { background: linear-gradient(135deg, #f4d35e 0%, #f0b429 100%); color: #1a1a1a; }
.work-btn { background: linear-gradient(135deg, #4cc9f0 0%, #4895ef 100%); color: #071b2b; }
.submit-btn { background: linear-gradient(135deg, #f4d35e 0%, #f0b429 100%); color: #1a1a1a; margin-top: 10px; }
.back-btn { background: var(--panel-soft); color: var(--text); width: auto; }
.disabled-btn { background: #2c3136; color: #6c757d; cursor: not-allowed; }
.btn:hover:not(.disabled-btn) { transform: translateY(-2px); box-shadow: 0 10px 16px rgba(0, 0, 0, 0.35); }

/* 工作台 */
.ws-header { display: flex; justify-content: space-between; margin-bottom: 20px; }
.ws-content {
  display: flex;
  gap: 20px;
  background: var(--panel);
  padding: 22px;
  border-radius: 16px;
  border: 1px solid var(--stroke);
  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.3);
}
.data-box {
  flex: 2;
  background: #191c20;
  padding: 16px;
  border-radius: 10px;
  border-left: 4px solid var(--accent);
  color: var(--text);
}
.action-box { flex: 1; }
textarea {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--stroke);
  border-radius: 10px;
  box-sizing: border-box;
  resize: vertical;
  background: #191c20;
  font-family: 'IBM Plex Sans', sans-serif;
  color: var(--text);
}

/* 报表大屏 */
.dashboard {
  background: var(--panel);
  padding: 30px;
  border-radius: 18px;
  border: 1px solid var(--stroke);
  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.35);
}
.stat-cards { display: flex; gap: 20px; margin-bottom: 30px; }
.stat-card {
  flex: 1;
  background: linear-gradient(140deg, rgba(244, 211, 94, 0.18) 0%, rgba(31, 35, 39, 0.9) 70%);
  padding: 22px;
  border-radius: 14px;
  text-align: center;
  border: 1px solid rgba(244, 211, 94, 0.18);
}
.stat-card h4 { margin: 0 0 10px 0; color: var(--muted); font-weight: 600; }
.number { font-size: 2.4em; font-weight: 700; color: var(--text); }
.text-green { color: #7df3b3; }
.chart-container {
  width: 100%;
  height: 400px;
  background: #191c20;
  border-radius: 16px;
  border: 1px solid var(--stroke);
  padding-top: 10px;
}

.admin-panel {
  background: var(--panel);
  padding: 24px;
  border-radius: 18px;
  border: 1px solid var(--stroke);
  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.35);
}
.admin-tip {
  color: var(--muted);
  margin: 0 0 16px 0;
}
.admin-locked {
  padding: 32px;
  text-align: center;
  border-radius: 16px;
  border: 1px dashed var(--stroke);
  color: var(--muted);
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(11, 14, 18, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}
.modal-card {
  background: #24324a;
  border: 1px solid #3a4a63;
  border-radius: 16px;
  width: 360px;
  padding: 18px;
  box-shadow: 0 24px 40px rgba(3, 6, 12, 0.65);
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.modal-header h3 { margin: 0; }
.icon-close {
  background: transparent;
  border: none;
  color: var(--text);
  font-size: 20px;
  cursor: pointer;
}
.modal-body { display: grid; gap: 12px; }
.field { display: grid; gap: 6px; font-size: 0.9em; color: var(--muted); }
.field input {
  background: #1a2536;
  border: 1px solid #3a4a63;
  border-radius: 10px;
  padding: 10px;
  color: var(--text);
}
.field select {
  background: #1a2536;
  border: 1px solid #3a4a63;
  border-radius: 10px;
  padding: 10px;
  color: var(--text);
}
.form-error { color: #ff6b6b; margin: 0; }
.form-success { color: #7df3b3; margin: 0; }

@keyframes rise-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 900px) {
  .app-container { grid-template-columns: 1fr; }
  .side-nav { flex-direction: row; align-items: center; flex-wrap: wrap; }
  .page-shell { min-height: auto; }
  .ws-content { flex-direction: column; }
  .stat-cards { flex-direction: column; }
  .filters { flex-direction: column; align-items: flex-start; }
  .sort-pill { margin-left: 0; }
}

:global(html),
:global(body),
:global(#app) {
  width: 100%;
  margin: 0;
  padding: 0;
}

.page-shell { width: 100%; }
</style>
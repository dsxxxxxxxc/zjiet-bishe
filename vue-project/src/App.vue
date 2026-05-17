<script setup>
import { ref, onMounted, nextTick, computed } from 'vue'
import axios from 'axios'
import * as echarts from 'echarts' // 👈 引入图表库

const tasks = ref([])
const currentUserId = 1 
// 控制顶部导航栏，新增了 'dashboard' (数据中心)
const currentTab = ref('hall') 
const currentView = ref('hall') 
const activeTask = ref(null)
const annotationInput = ref('')
const chartRef = ref(null) // 图表的挂载点
const statusTab = ref('pending')

const filteredTasks = computed(() => {
  if (statusTab.value === 'in_progress') {
    return tasks.value.filter(task => task.status === 'in_progress')
  }
  if (statusTab.value === 'completed') {
    return tasks.value.filter(task => task.status === 'completed')
  }
  return tasks.value.filter(task => task.status === 'pending')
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
  try {
    await axios.post(`http://localhost:3000/tasks/${taskId}/claim`, { userId: currentUserId })
    alert('🎉 抢单成功！')
    statusTab.value = 'in_progress'
    fetchTasks()
  } catch (error) {
    alert(`❌ 抢单失败: ${error.response?.data?.message || '错误'}`)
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
      <button class="side-link ghost">
        <span class="icon-dot"></span>
        成就
      </button>
    </aside>

    <div class="page-shell">
      <header class="top-bar">
        <div class="title-block">
          <h1>{{ currentTab === 'hall' ? '数据服务' : '仪表盘' }}</h1>
          <p>任务流转与进度追踪</p>
        </div>
        <div class="top-actions">
          <div class="search-box">
            <span class="search-icon"></span>
            <input type="text" placeholder="按任务名搜索" />
          </div>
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

        <!-- 数据报表中心 -->
        <div v-else-if="currentTab === 'dashboard'" class="dashboard">
          <div class="stat-cards">
            <div class="stat-card">
              <h4>总任务数</h4>
              <div class="number">{{ tasks.length }}</div>
            </div>
            <div class="stat-card">
              <h4>我的产出 (本周完成)</h4>
              <div class="number text-green">{{ tasks.filter(t => t.status === 'completed' && t.assignee?.id === currentUserId).length }}</div>
            </div>
          </div>

          <div class="chart-container" ref="chartRef"></div>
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
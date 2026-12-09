<template>
  <section class="page" :data-module="meta.key">
    <header class="page-head">
      <div>
        <h2>{{ meta.name }}</h2>
        <p class="page-desc">{{ meta.desc }}</p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-create" type="button" @click="openCreate">
          登记{{ meta.entity }}
        </button>
        <button class="btn" data-testid="export" type="button" :disabled="exporting" @click="exportRows">
          {{ exporting ? '正在生成…' : `导出${meta.name}清单` }}
        </button>
        <button
          v-if="hasCrossModules"
          class="btn"
          data-testid="toggle-cross"
          type="button"
          @click="showCrossPanel = !showCrossPanel"
        >
          {{ showCrossPanel ? '收起' : '展开' }}关联数据
        </button>
      </div>
    </header>

    <div class="stat-row">
      <article v-for="item in stats" :key="item.label" class="stat-card">
        <span class="stat-label">{{ item.label }}</span>
        <strong class="stat-value">{{ item.value }}</strong>
      </article>
    </div>

    <p class="status-legend">
      <span v-for="item in statusSummary" :key="item.status" class="legend-item">
        {{ item.status }}：{{ item.count }}
      </span>
    </p>

    <!-- 跨模块关联面板 -->
    <div v-if="showCrossPanel && crossModules.length > 0" class="cross-panel" data-testid="cross-panel">
      <h4>跨模块关联数据</h4>
      <div v-for="mod in crossModules" :key="mod.moduleKey" class="cross-section">
        <h5>{{ mod.label }} ({{ mod.rows.length }} 条)</h5>
        <table v-if="mod.rows.length > 0" class="data-table compact">
          <thead>
            <tr>
              <th v-for="col in mod.columns" :key="col">{{ col }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in mod.rows.slice(0, 5)" :key="i">
              <td v-for="col in mod.columns" :key="col">{{ r[col] ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="cross-empty">暂无关联数据</p>
      </div>
    </div>

    <form class="filter-bar" @submit.prevent="reload">
      <label v-for="field in filterFields" :key="field" class="filter-item">
        <span>{{ field }}</span>
        <input v-model="filters[field]" :data-testid="`filter-${field}`" :placeholder="`按${field}检索`" />
      </label>
      <button class="btn" data-testid="query" type="submit">查询</button>
      <button class="btn ghost" data-testid="reset" type="button" @click="resetFilters">重置条件</button>
    </form>

    <div class="table-scroll"><table class="data-table">
      <thead>
        <tr>
          <th v-for="column in meta.fields" :key="column">{{ column }}</th>
          <th>当前状态</th>
          <th>可执行动作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="String(row.id)" :data-testid="`row-${row.id}`" :data-status="String(row.status)">
          <td v-for="column in meta.fields" :key="column">
            <button
              v-if="meta.key === 'handover' && column === '登记编号'"
              class="link"
              type="button"
              :data-testid="`todo-${row.id}`"
              @click="openTodo(row)"
            >
              {{ row[column] }}
            </button>
            <span v-else>{{ row[column] ?? '—' }}</span>
          </td>
          <td>{{ row.status }}</td>
          <td class="row-actions">
            <button
              v-for="action in meta.actions"
              :key="action"
              class="link"
              type="button"
              :data-testid="`action-${row.id}-${action}`"
              @click="runActionWithSideEffect(action, row)"
            >
              {{ action }}
            </button>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="meta.fields.length + 2" class="empty-state">
            暂无{{ meta.name }}数据，可先登记{{ meta.entity }}
          </td>
        </tr>
      </tbody>
    </table></div>

    <div v-if="showCreate" class="modal-backdrop" data-testid="create-modal">
      <form class="modal" @submit.prevent="submitCreate">
        <h3>登记{{ meta.entity }}</h3>
        <label v-for="field in meta.fields" :key="field" class="create-field">
          <span>{{ field }}</span>
          <input v-model="createValues[field]" :data-testid="`create-${field}`" :required="meta.fields.slice(0, 3).includes(field)" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="showCreate = false">取消</button>
          <button class="btn primary" data-testid="submit-create" type="submit" :disabled="creating">
            {{ creating ? '提交中…' : '确认登记' }}
          </button>
        </div>
      </form>
    </div>

    <!-- 凭原编号回查交班待办 -->
    <div v-if="todoDetail" class="modal-backdrop" data-testid="todo-modal">
      <div class="modal">
        <h3>交班待办核对</h3>
        <p class="page-desc">台账按原编号 {{ originalCode(todoDetail) || '—' }} 回查实际交班记录。</p>
        <dl class="todo-detail">
          <dt>登记编号</dt><dd data-testid="todo-detail-code">{{ originalCode(todoDetail) || '—' }}</dd>
          <dt>当前状态</dt><dd data-testid="todo-detail-status">{{ todoDetail.status }}</dd>
          <dt>接班范围</dt><dd data-testid="todo-detail-scope">{{ scopeLabel(todoDetail) }}</dd>
          <dt>交班人员</dt><dd>{{ todoDetail['交班人员'] || '—' }}</dd>
          <dt>接班人员</dt><dd>{{ todoDetail['接班人员'] || '—' }}</dd>
          <dt>待办事项</dt><dd data-testid="todo-detail-item">{{ todoDetail['待办事项'] || '—' }}</dd>
          <dt>附注</dt><dd data-testid="todo-detail-note">{{ todoDetail['附注'] || '—' }}</dd>
        </dl>
        <div class="page-actions">
          <button class="btn" data-testid="todo-close" type="button" @click="todoDetail = null">关闭</button>
        </div>
      </div>
    </div>

    <footer class="page-foot">
      <span>共 {{ total }} 条{{ meta.name }}记录</span>
      <span v-if="sideEffectNote" class="side-effect-note" data-testid="export-note">{{ sideEffectNote }}</span>
      <span v-if="errorMessage" class="error-text" data-testid="export-error">{{ errorMessage }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import {
  createEntry,
  downloadCsv,
  downloadEntries,
  exportRowsAsCsv,
  filterRows,
  listEntries,
  moduleMeta,
  runAction as applyAction,
} from '@/api/local-service'
import type { EntryRow } from '@/data/types'
import { allRows, refreshRows } from '@/data/local-store'
// 交班列表与导出一开始就用同一份交班规则，点导出时不再另取脚本。
import { filtersPickSuccessor, handoverScopeLabel, handoverScopeOf } from '@/domain/handover'

type CrossSection = { moduleKey: string; label: string; columns: string[]; rows: EntryRow[] }

const props = defineProps<{ moduleKey: string }>()
const meta = moduleMeta(props.moduleKey)
const rows = ref<EntryRow[]>([])
const total = ref(0)
const errorMessage = ref('')
const sideEffectNote = ref('')
const filters = ref<Record<string, string>>({})
const filterFields = meta.fields.slice(0, 3)
const showCreate = ref(false)
const creating = ref(false)
const exportRequestId = ref(0)
const exporting = ref(false)
const createValues = ref<Record<string, string>>({})
const showCrossPanel = ref(false)
const todoDetail = ref<EntryRow | null>(null)

// 跨模块关联
const hasCrossModules = computed(() => {
  return ['station', 'patrol', 'flow', 'transfer', 'handover'].includes(props.moduleKey)
})

const crossModules = ref<CrossSection[]>([])

async function buildCrossPanelData() {
  const data = allRows()

  if (props.moduleKey === 'station') {
    // 选取第一条已确认站点
    const confirmedStation = rows.value.find((r) => r.status === '已确认')
    if (confirmedStation) {
      const code = String(confirmedStation['站点编号'] || '')
      const mod = await import('@/domain/station')
      const sections: CrossSection[] = [
        {
          moduleKey: 'water',
          label: '关联水质记录',
          columns: ['采样点位', '溶解氧值', '浊度读数', 'status'],
          rows: mod.getWaterRecordsForStation(code),
        },
        {
          moduleKey: 'air',
          label: '关联气体分析',
          columns: ['监测点位', '二氧化硫', '氮氧化物', 'status'],
          rows: mod.getAirRecordsForStation(code),
        },
        {
          moduleKey: 'noise',
          label: '关联噪声监测',
          columns: ['监测点位', '分贝读数', '监测时段', 'status'],
          rows: mod.getNoiseRecordsForStation(code),
        },
        {
          moduleKey: 'patrol',
          label: '关联巡查路径',
          columns: ['起点编号', '终点编号', '路径长度', 'status'],
          rows: mod.getPatrolPathsForStation(code),
        },
        {
          moduleKey: 'device',
          label: '关联监测设备',
          columns: ['设备编号', '校准日期', '下次维护', 'status'],
          rows: mod.getDevicesForStation(code),
        },
      ]
      const alertSummary = mod.getAlertSummaryForStation(code)
      if (alertSummary.total > 0) {
        sections.push({
          moduleKey: 'alert',
          label: `超标报警汇总 (共${alertSummary.total}条)`,
          columns: [],
          rows: [],
        })
      }
      crossModules.value = sections
    }
  } else if (props.moduleKey === 'patrol') {
    const confirmedPatrol = rows.value.find((r) => r.status === '已确认')
    if (confirmedPatrol) {
      const start = String(confirmedPatrol['起点编号'] || '')
      const end = String(confirmedPatrol['终点编号'] || '')
      crossModules.value = [
        {
          moduleKey: 'water',
          label: '路径覆盖水质记录',
          columns: ['采样点位', '溶解氧值', '浊度读数', 'status'],
          rows: (data['water'] || []).filter((r) => {
            const pt = String(r['采样点位'] || '')
            return pt.includes(start) || pt.includes(end)
          }),
        },
      ]
    }
  } else if (props.moduleKey === 'flow') {
    const confirmedFlow = rows.value.find((r) => r.status === '已确认')
    if (confirmedFlow) {
      const section = String(confirmedFlow['断面编号'] || '')
      const mod = await import('@/domain/flow')
      crossModules.value = [
        {
          moduleKey: 'summary',
          label: `断面 ${section} 综合监测（${mod.sectionMonitoringSnapshot(section).waterRecords} 条水质）`,
          columns: [],
          rows: [],
        },
      ]
    }
  } else if (props.moduleKey === 'transfer') {
    const confirmedTransfer = rows.value.find((r) => r.status === '已确认')
    if (confirmedTransfer) {
      const sampleCode = String(confirmedTransfer['样品编号'] || '')
      const mod = await import('@/domain/transfer')
      const trace = mod.buildSampleTrace(sampleCode)
      crossModules.value = [
        {
          moduleKey: 'trace',
          label: `样品 ${sampleCode} 追溯链路 (${trace.totalTransferSteps}步流转)`,
          columns: [],
          rows: [],
        },
      ]
    }
  } else if (props.moduleKey === 'handover') {
    const anchor = rows.value[rows.value.length - 1]
    if (anchor) {
      const person = String(anchor['负责人'] || anchor['交班人员'] || '')
      const mod = await import('@/domain/handover')
      const summary = mod.handoverSummaryForPerson(person)
      crossModules.value = [
        {
          moduleKey: 'summary',
          label: `交班汇总：${mod.handoverScopeLabel(anchor)}，待处理 ${summary.totalPendingItems} 项`,
          columns: [],
          rows: [],
        },
      ]
    }
  }
}

const stats = computed(() => [
  { label: meta.metrics[0], value: total.value },
  { label: meta.metrics[1], value: rows.value.filter((row) => row.status === meta.statuses[1]).length },
  {
    label: meta.metrics[2],
    value: rows.value.filter((row) => row.status === (meta.statuses.includes('已确认') ? '已确认' : meta.statuses[meta.statuses.length - 1])).length,
  },
])
const statusSummary = computed(() =>
  meta.statuses.map((status) => ({
    status,
    count: rows.value.filter((row) => String(row.status) === status).length,
  })),
)

function resetFilters() {
  filters.value = {}
  void reload()
}

function originalCode(row: EntryRow): string {
  return String(row['登记编号'] || '')
}

function scopeLabel(row: EntryRow): string {
  if (meta.key !== 'handover') return ''
  return handoverScopeLabel(row)
}

function openTodo(row: EntryRow) {
  // 直接读持久化数据，另一页面刚确认的结果不会被本页缓存盖住。
  const latest = refreshRows('handover').find((item) => Number(item.id) === Number(row.id))
  todoDetail.value = latest ? { ...latest } : { ...row }
}

function countCsvRows(content: string): number {
  return Math.max(0, content.replace(/﻿/, '').split('\n').filter(Boolean).length - 1)
}

async function exportRows() {
  errorMessage.value = ''
  sideEffectNote.value = ''
  if (meta.key !== 'handover') {
    // 其他模块保持原有导出行为，CSV 列、筛选结果不变。
    downloadEntries(meta.key, filters.value)
    return
  }

  // 交班清单：先按当前筛选得到可见记录，再收口到这一条交班记录所属的接班范围。
  const requestId = ++exportRequestId.value
  exporting.value = true
  const latestRows = refreshRows('handover')
  const visibleRows = filterRows(latestRows, filters.value)
  const pickedSuccessor = filtersPickSuccessor(filters.value)
  let anchor: EntryRow | undefined
  let scopeRows: EntryRow[]
  if (pickedSuccessor) {
    // 用户直接在「接班人员」筛选框写了范围：沿用原有包含检索语义。
    scopeRows = visibleRows
  } else {
    anchor = visibleRows[0]
    if (!anchor) {
      exporting.value = false
      errorMessage.value = '当前没有可导出的交班记录'
      return
    }
    const shift = handoverScopeOf(anchor).shift
    scopeRows = visibleRows.filter((row) => handoverScopeOf(row).shift === shift)
  }
  const snapshot = scopeRows.map((row) => ({ ...row }))
  const frozen = exportRowsAsCsv('handover', snapshot)
  const deliveredScope = pickedSuccessor
    ? `接班人员 ${filters.value['接班人员'].trim()}`
    : handoverScopeLabel(anchor ?? snapshot[0] ?? {})

  try {
    // 文件生成需要一点时间；期间别的页面可能已经确认了原待办。
    await new Promise((resolve) => setTimeout(resolve, 250))
    if (requestId !== exportRequestId.value) return
    const nowRows = refreshRows('handover')
    const stale = snapshot.find((row) => {
      const now = nowRows.find((item) => Number(item.id) === Number(row.id))
      return !now || String(now.status) !== String(row.status)
    })
    if (stale) {
      // 旧请求随即失效，不再补发过期文件；提示按新状态重新取用。
      const now = nowRows.find((item) => Number(item.id) === Number(stale.id))
      errorMessage.value = `导出请求已失效：${originalCode(stale)} 在点下导出后由「${stale.status}」变为「${now?.status ?? '记录已移除'}」，请按新状态重新取用清单`
      return
    }
    downloadCsv(frozen.filename, frozen.content)
    sideEffectNote.value = `已按 ${deliveredScope} 交付 ${countCsvRows(frozen.content)} 条交班记录，办理状态取自点下导出时的请求`
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导出失败'
  } finally {
    exporting.value = false
  }
}

function openCreate() {
  createValues.value = Object.fromEntries(meta.fields.map((field) => [field, '']))
  errorMessage.value = ''
  showCreate.value = true
}

async function submitCreate() {
  creating.value = true
  errorMessage.value = ''
  try {
    const result = await createEntry(meta.key, createValues.value)
    if (!result.ok) throw new Error(result.message)
    showCreate.value = false
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登记失败'
  } finally {
    creating.value = false
  }
}

async function runActionWithSideEffect(action: string, row: EntryRow) {
  errorMessage.value = ''
  sideEffectNote.value = ''
  try {
    const result = await applyAction(meta.key, Number(row.id), action)
    if (!result.ok) throw new Error(result.message)

    // 执行跨模块副作用
    const note = await applyCrossModuleSideEffect(action, row)
    if (note) sideEffectNote.value = note

    if (meta.key === 'handover' && todoDetail.value) {
      await openTodo({ ...row })
    }
    await reload()
    if (showCrossPanel.value) await buildCrossPanelData()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '操作失败'
  }
}

async function applyCrossModuleSideEffect(action: string, row: EntryRow): Promise<string> {
  const notes: string[] = []

  // 水质记录提交确认 → 触发超标报警检查
  if (props.moduleKey === 'water' && action === '提交确认') {
    const { submitWaterWithAlertCheck } = await import('@/domain/water')
    const { alert } = submitWaterWithAlertCheck(row)
    if (alert) notes.push(`自动生成超标报警 #${alert.id}`)
  }

  // 噪声监测提交确认 → 触发噪声报警
  if (props.moduleKey === 'noise' && action === '提交确认') {
    const { checkNoiseAndAlert } = await import('@/domain/noise')
    const alert = checkNoiseAndAlert(row)
    if (alert) notes.push(`噪声超标，已生成报警 #${alert.id}`)
  }

  // 气体分析提交确认 → 触发空气质控报警
  if (props.moduleKey === 'air' && action === '提交确认') {
    const { checkAirAndAlert } = await import('@/domain/air')
    const alert = checkAirAndAlert(row)
    if (alert) notes.push(`气体超标，已生成报警 #${alert.id}`)
  }

  // 标样核查完成 → 核查结果异常报警 + 设备状态更新
  if (props.moduleKey === 'calibration' && action === '完成核查') {
    const { checkCalibrationAndAlert, updateDeviceOnCalibration } = await import('@/domain/calibration')
    const alert = checkCalibrationAndAlert(row)
    if (alert) notes.push(`核查异常，已生成报警 #${alert.id}`)
    const { message } = updateDeviceOnCalibration(row)
    notes.push(message)
  }

  // 分析报告生成 → 触发审核
  if (props.moduleKey === 'lab' && action === '生成报告') {
    const { createAuditForLabReport } = await import('@/domain/lab')
    const audit = createAuditForLabReport(row)
    if (audit) notes.push(`已生成审核任务 #${audit.id}`)
  }

  // 监测月报提交 → 触发审核
  if (props.moduleKey === 'monthly' && action === '提交月报') {
    const { createAuditOnMonthlyConfirm } = await import('@/domain/monthly')
    const audit = createAuditOnMonthlyConfirm(row)
    if (audit) notes.push(`已生成审核任务 #${audit.id}`)
  }

  // 超标报警确认 → 生成班次交班
  if (props.moduleKey === 'alert' && action === '发出报警') {
    const { createHandoverOnAlertConfirm } = await import('@/domain/alert')
    const todo = createHandoverOnAlertConfirm(row)
    if (todo) notes.push(`已生成交班待办 #${todo.id}`)
  }

  // 样品流转确认 → 生成标样核查建议
  if (props.moduleKey === 'transfer' && action === '提交确认') {
    const { suggestCalibrationForSample } = await import('@/domain/transfer')
    const sampleCode = String(row['样品编号'] || '')
    const cal = suggestCalibrationForSample(sampleCode)
    if (cal) notes.push(`建议标样核查 #${cal.id}`)
  }

  // 设备确认 → 检测过期生成交班
  if (props.moduleKey === 'device' && action === '提交确认') {
    const { createHandoverTodoForOverdueDevice } = await import('@/domain/device')
    const created = createHandoverTodoForOverdueDevice(row)
    if (created) notes.push(`设备已过期，自动生成交班待办 #${created.todo.id}`)
  }

  // 审核不通过 → 撤回关联记录
  if (props.moduleKey === 'audit' && action === '提交审核') {
    const { rejectAuditAndRevert } = await import('@/domain/audit')
    const { revertCount } = rejectAuditAndRevert(row)
    if (revertCount > 0) notes.push(`审核不通过，已撤回 ${revertCount} 条关联记录`)
  }

  // 班次交班确认 → 生成巡检提醒
  if (props.moduleKey === 'handover' && action === '确认交班') {
    const { generateHandoverPatrolReminder } = await import('@/domain/handover')
    const { message } = generateHandoverPatrolReminder(row)
    notes.push(message)
  }

  return notes.join('；')
}

let requestNumber = 0
async function reload() {
  const current = ++requestNumber
  errorMessage.value = ''
  try {
    const payload = await listEntries(meta.key, filters.value)
    if (current !== requestNumber) return
    rows.value = payload.items
    total.value = payload.total
    if (showCrossPanel.value) await buildCrossPanelData()
  } catch (error) {
    if (current === requestNumber) errorMessage.value = error instanceof Error ? error.message : '业务列表读取失败'
  }
}

watch(showCrossPanel, (val) => {
  if (val) void buildCrossPanelData()
})

onMounted(reload)
</script>

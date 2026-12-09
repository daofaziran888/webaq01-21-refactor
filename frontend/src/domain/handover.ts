import { listRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

export const MODULE = 'handover'
export const ENTITY = '班次交班'
export const NAME = '班次交班'
export const OPERATION_TERM = '确认交班'
export const FIELDS = ['交班人员', '接班人员', '待办事项', '登记编号', '负责人', '生效版本', '附注']
export const REQUIRED_FIELDS = ['交班人员', '接班人员', '待办事项']
export const STATUS_ORDER = ['草稿', '待确认', '已确认', '已撤回']
export const ACTION_RULES: Record<string, string> = { '确认交班': '已确认', '提交确认': '待确认', '撤回记录': '已撤回' }

// 交班待办清单按「接班范围」交付：北溪甲班的交班记录只能交给甲班的接班范围，
// 不能带上北溪乙班的记录。班次标签优先取接班人员，其次待办事项、负责人、交班人员。
const SHIFTS = [
  { shift: '北溪甲班', successor: '甲班' },
  { shift: '北溪乙班', successor: '乙班' },
]

export type HandoverScope = {
  /** 接班侧的班次，如 北溪甲班 */
  shift: string
  /** 接班侧的班次标签，如 甲班 */
  successorLabel: string
  /** 交班清单「接班人员」应包含的关键词；空表示无法判定 */
  successorFilter: string
}

function shiftInText(text: string): string {
  return SHIFTS.find((entry) => text.includes(entry.shift))?.shift ?? ''
}

/** 从一行交班记录读出该记录交付的接班范围。 */
export function handoverScopeOf(row: EntryRow): HandoverScope {
  const recipient = String(row['接班人员'] ?? '')
  const todo = String(row['待办事项'] ?? '')
  const owner = String(row['负责人'] ?? '')
  const handoverPerson = String(row['交班人员'] ?? '')
  const shift = shiftInText(recipient)
    || shiftInText(todo)
    || shiftInText(owner)
    || shiftInText(handoverPerson)
  const successorLabel = SHIFTS.find((item) => item.shift === shift)?.successor
    || (recipient.includes('甲班') ? '甲班' : recipient.includes('乙班') ? '乙班' : '')
  return {
    shift,
    successorLabel,
    // 只按「接班人员」收口，接班人员里写了班次时以标签为准。
    successorFilter: successorLabel,
  }
}

/** 供页面显示的接班范围文案。 */
export function handoverScopeLabel(row: EntryRow): string {
  const scope = handoverScopeOf(row)
  if (!scope.shift) return scope.successorLabel ? `接班${scope.successorLabel}` : '接班范围未标注'
  return `${scope.shift} · 接班${scope.successorLabel || '范围未标注'}`
}

/** 当前筛选是否直接指定了接班范围；是则沿用原有按字段包含检索的语义。 */
export function filtersPickSuccessor(filters: Record<string, string>): boolean {
  return Object.prototype.hasOwnProperty.call(filters, '接班人员') && filters['接班人员'].trim() !== ''
}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

// === 跨模块业务逻辑 ===

/** 获取交班人员的未处理超标报警（消费者：handover→alert） */
export function getUnresolvedAlertsForHandover(personName: string): EntryRow[] {
  return listRows('alert').filter((r) =>
    String(r['通知对象']).includes(personName) && r.pending
  )
}

/** 获取交班人员的设备维护提醒（消费者：handover→device） */
export function getDevicesForHandover(personName: string): EntryRow[] {
  return listRows('device').filter((r) =>
    String(r['负责人']).includes(personName) && r.pending
  )
}

/** 获取待审核列表（消费者：handover→audit） */
export function getPendingAuditsForHandover(): EntryRow[] {
  return listRows('audit').filter((r) => r.pending)
}

/** 交班确认时汇总所有待办（消费者-转换者：handover→多模块聚合） */
export function handoverSummaryForPerson(personName: string) {
  const alerts = getUnresolvedAlertsForHandover(personName)
  const devices = getDevicesForHandover(personName)
  const audits = getPendingAuditsForHandover()

  return {
    personName,
    unmatchedAlerts: alerts.length,
    unmatchedDevices: devices.length,
    pendingAudits: audits.length,
    totalPendingItems: alerts.length + devices.length + audits.length,
  }
}

/** 交班后自动生成对接人巡检提醒（写入者：handover→patrol 间接通知） */
export function generateHandoverPatrolReminder(handoverRow: EntryRow): { message: string; affectedDevices: number } {
  const devices = getDevicesForHandover(String(handoverRow['交班人员'] || ''))
  const overdueDevices = devices.filter((d) => {
    try { return new Date(String(d['下次维护'] || '')) < new Date() } catch { return false }
  })
  return {
    message: overdueDevices.length > 0
      ? `接班后需优先巡检 ${overdueDevices.length} 台超期设备`
      : '无超期设备，按常规路径巡查',
    affectedDevices: overdueDevices.length,
  }
}

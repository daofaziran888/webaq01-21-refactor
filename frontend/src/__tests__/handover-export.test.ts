import { beforeEach, describe, expect, it } from 'vitest'

import { saveRows } from '@/data/local-store'
import { SEED_ROWS } from '@/data/seed'
import type { EntryRow } from '@/data/types'

function resetHandover() {
  saveRows('handover', SEED_ROWS['handover'].map((row) => ({ ...row })))
}

function rowByCode(code: string): EntryRow {
  const row = SEED_ROWS['handover'].find((item) => item['登记编号'] === code)
  if (!row) throw new Error(`示例数据里没有 ${code}`)
  return row
}

describe('班次交班按接班范围交付', () => {
  beforeEach(() => resetHandover())

  it('北溪甲班交班记录读出甲班接班范围', async () => {
    const { handoverScopeOf } = await import('@/domain/handover')
    expect(handoverScopeOf(rowByCode('HAND-RF1')).shift).toBe('北溪甲班')
    expect(handoverScopeOf(rowByCode('HAND-RF1')).successorLabel).toBe('甲班')
    expect(handoverScopeOf(rowByCode('HAND-1001')).shift).toBe('北溪乙班')
    expect(handoverScopeOf(rowByCode('HAND-1001')).successorLabel).toBe('乙班')
  })

  it('按接班范围筛选只留下甲班记录，不含北溪乙班', async () => {
    const { handoverScopeOf } = await import('@/domain/handover')
    const { filterRows } = await import('@/api/local-service')
    const jia = SEED_ROWS['handover'].filter((row) => handoverScopeOf(row).shift === '北溪甲班')
    const delivered = filterRows(jia, { 接班人员: '甲班' })
    const codes = delivered.map((row) => row['登记编号'])
    expect(codes).toContain('HAND-RF1')
    expect(codes).not.toContain('HAND-1001')
    expect(codes).not.toContain('HAND-1002')
    expect(delivered).toHaveLength(3)
  })

  it('导出沿用原 CSV 列，只交给甲班接班范围', async () => {
    const { exportEntries, filterRows } = await import('@/api/local-service')
    const { handoverScopeOf } = await import('@/domain/handover')
    const jia = SEED_ROWS['handover'].filter((row) => handoverScopeOf(row).shift === '北溪甲班')
    saveRows('handover', jia)
    const { content } = exportEntries('handover', { 接班人员: '甲班' })
    const lines = content.replace(/^﻿/, '').split('\n')
    expect(lines[0]).toBe('"id","交班人员","接班人员","待办事项","登记编号","负责人","生效版本","附注","status"')
    const codes = lines.slice(1).map((line) => line.match(/"(?:[^"]|"")*"/g)?.map((cell) => cell.slice(1, -1))[4])
    expect(codes).toEqual(['HAND-0001', 'HAND-RF1', 'HAND-0003'])
    expect(filterRows(jia, { 接班人员: '甲班' })).toHaveLength(3)
  })

  it('快照生成 CSV 时保留点下导出那一刻的办理状态', async () => {
    const { exportRowsAsCsv } = await import('@/api/local-service')
    const snapshot: EntryRow[] = [{ ...rowByCode('HAND-RF1'), status: '待确认' }]
    const { content } = exportRowsAsCsv('handover', snapshot)
    expect(content).toContain('"HAND-RF1"')
    expect(content).toContain('"待确认"')
  })

  it('筛选条件直接写了接班人员时沿用原有包含检索', async () => {
    const { exportEntries } = await import('@/api/local-service')
    const { content } = exportEntries('handover', { 接班人员: '北溪乙班' })
    const lines = content.replace(/^﻿/, '').split('\n').slice(1)
    expect(lines).toHaveLength(2)
    expect(content).toContain('HAND-1001')
    expect(content).toContain('HAND-1002')
    expect(content).not.toContain('HAND-RF1')
  })
})

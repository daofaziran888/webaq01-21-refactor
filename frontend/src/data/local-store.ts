import { SEED_ROWS } from './seed'
import type { EntryRow } from './types'

// 本地持久化：数据放在 localStorage 里，刷新、关掉再打开都还在。
const STORAGE_KEY = 'enviro-monitor-desk:entries'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readStorage(): Record<string, EntryRow[]> {
  const fallback = clone(SEED_ROWS)
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback
  }
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    cache = fallback
    return fallback
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, EntryRow[]>
    cache = { ...fallback, ...parsed }
    return cache
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    cache = fallback
    return fallback
  }
}

let cache: Record<string, EntryRow[]> | null = null

if (typeof window !== 'undefined' && window.addEventListener) {
  // 另一个页面写入同一份 localStorage 时，丢掉本页缓存，下一次读取拿到最新状态。
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) cache = null
  })
}

export function allRows(): Record<string, EntryRow[]> {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

export function listRows(key: string): EntryRow[] {
  return allRows()[key] ?? []
}

/** 绕过本页缓存直接读持久化数据，用于核验跨页操作后的最新状态。 */
export function refreshRows(key: string): EntryRow[] {
  cache = readStorage()
  return cache[key] ?? []
}

export function saveRows(key: string, rows: EntryRow[]): void {
  const next = { ...allRows(), [key]: rows }
  cache = next
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
}

export function resetRows(key: string): EntryRow[] {
  const rows = clone(SEED_ROWS[key] ?? [])
  saveRows(key, rows)
  return rows
}

export function storageKey(): string {
  return STORAGE_KEY
}

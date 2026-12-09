import { computed, ref } from 'vue'

// 工作台只需要「概览」和「某个业务模块」两类地址，用浏览器历史记录实现，
// 不再为首屏引入完整的路由库。
export type DeskRoute =
  | { name: 'overview' }
  | { name: 'module'; moduleKey: string }

function parsePath(pathname: string): DeskRoute {
  const key = pathname.replace(/^\//, '').split('/')[0]
  return key ? { name: 'module', moduleKey: key } : { name: 'overview' }
}

export const currentPath = ref(
  typeof window === 'undefined' ? '/' : window.location.pathname || '/',
)

export const route = computed<DeskRoute>(() => parsePath(currentPath.value))

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('popstate', () => {
    currentPath.value = window.location.pathname || '/'
  })
}

export function navigate(path: string): void {
  const next = path.startsWith('/') ? path : `/${path}`
  if (next === currentPath.value) return
  window.history.pushState({}, '', next)
  currentPath.value = next
}

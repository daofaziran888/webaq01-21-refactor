// 按需载入领域规则：只有真正要登记或流转时才把对应模块的脚本取回来，
// 首屏不打包 18 个模块的状态逻辑。
export type ModuleDomain = {
  validate(values: Record<string, string>): string[]
  actionTarget(action: string): string | undefined
}

const LOADERS: Record<string, () => Promise<ModuleDomain>> = {
  station: () => import('./station').then(compact),
  water: () => import('./water').then(compact),
  noise: () => import('./noise').then(compact),
  air: () => import('./air').then(compact),
  soil: () => import('./soil').then(compact),
  patrol: () => import('./patrol').then(compact),
  device: () => import('./device').then(compact),
  lab: () => import('./lab').then(compact),
  photo: () => import('./photo').then(compact),
  flow: () => import('./flow').then(compact),
  plankton: () => import('./plankton').then(compact),
  sediment: () => import('./sediment').then(compact),
  alert: () => import('./alert').then(compact),
  transfer: () => import('./transfer').then(compact),
  calibration: () => import('./calibration').then(compact),
  monthly: () => import('./monthly').then(compact),
  handover: () => import('./handover').then(compact),
  audit: () => import('./audit').then(compact),
}

function compact(module: ModuleDomain): ModuleDomain {
  return { validate: module.validate, actionTarget: module.actionTarget }
}

export async function loadDomain(key: string): Promise<ModuleDomain> {
  const loader = LOADERS[key]
  if (!loader) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return loader()
}

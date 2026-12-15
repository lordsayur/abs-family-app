export type MiniAppId = 'family-tree' | 'family-day'

export interface MiniApp {
  id: MiniAppId
  name: string
}

export const MINI_APPS: readonly MiniApp[] = [
  { id: 'family-tree', name: 'Family Tree' },
  { id: 'family-day', name: 'Family Day' },
]

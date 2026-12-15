export type MiniAppId = 'family-tree' | 'family-day'

export interface MiniApp {
  id: MiniAppId
  name: string
}

export const MINI_APPS: readonly MiniApp[] = [
  { id: 'family-tree', name: 'Family Tree' },
  { id: 'family-day', name: 'Family Day' },
]

export type Gender = 'male' | 'female'

/** Flat row, maps to a Supabase `family_members` table (`spouseIds` can be a uuid[] column or a marriages junction table). */
export interface FamilyMember {
  id: string
  name: string
  gender: Gender | null
  /** ISO date (YYYY-MM-DD) */
  birthDate: string | null
  /** Number of this member within the family (1, 2, 3, …). */
  position: number | null
  fatherId: string | null
  motherId: string | null
  /** Current marriages, symmetric. Men: up to 4 wives. Women: at most 1 husband. */
  spouseIds: string[]
  /** Ended marriages, symmetric. Unlimited. */
  exSpouseIds: string[]
  /** ISO timestamp of the last local or remote edit; the newer row wins when syncing. */
  updatedAt: string
  /** Soft delete (ISO timestamp) so other devices learn about the removal. */
  deletedAt: string | null
}

export type MiniAppId = 'family-tree' | 'family-database' | 'events' | 'family-statistics' | 'lucky-draw'

export interface MiniApp {
  id: MiniAppId
  name: string
}

export const MINI_APPS: readonly MiniApp[] = [
  { id: 'family-tree', name: 'Family Tree' },
  { id: 'family-database', name: 'Family Database' },
  { id: 'events', name: 'Events' },
  { id: 'family-statistics', name: 'Family Statistics' },
  { id: 'lucky-draw', name: 'Lucky Draw' },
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
  /** Public address of the member's photo; null shows a default picture. */
  imageUrl: string | null
  /** Passed away. Living members only count towards ages and birthdays. */
  deceased: boolean
  /** ISO date (YYYY-MM-DD); only set when deceased */
  deathDate: string | null
  /** Pet or other animal; excluded from statistics. */
  animal: boolean
  /** e.g. Cat; only set when animal */
  animalType: string | null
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

export interface FamilyEvent {
  id: string
  name: string
  /** ISO date (YYYY-MM-DD) */
  date: string
  /** null until announced */
  place: string | null
  link: string | null
  /** map location of the place (e.g. a Google Maps link) */
  mapLink: string | null
  startTime: string | null // HH:MM, 24-hour
  endTime: string | null
  /** rich text as HTML; run it through sanitizeHtml before showing */
  details: string | null
}

export type RsvpStatus = 'going' | 'maybe' | 'not_going'

/** Common house pets, with the icon shown on the tree. */
export const ANIMAL_TYPES: Record<string, string> = {
  Cat: '🐱', Dog: '🐶', Rabbit: '🐰', Hamster: '🐹', 'Guinea pig': '🐹', Bird: '🐦', Parrot: '🦜', Fish: '🐠', Turtle: '🐢', Chicken: '🐔', Horse: '🐴', Goat: '🐐', Other: '🐾',
}

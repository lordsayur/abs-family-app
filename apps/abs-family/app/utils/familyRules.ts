import type { FamilyMember } from '@abs-family/shared'

export const MAX_WIVES = 4

/** Marriage rules: a man may have up to 4 active wives, a woman exactly 1 active husband; ex-spouses are unlimited. */
export const canAddSpouse = (m: FamilyMember) =>
  m.gender === 'male' ? m.spouseIds.length < MAX_WIVES : m.gender === 'female' ? m.spouseIds.length < 1 : false

/** Gender decides marriage and parent roles, so it is fixed once someone is married or a parent. */
export const isGenderLocked = (m: FamilyMember, all: FamilyMember[]) =>
  m.spouseIds.length + m.exSpouseIds.length > 0 || all.some((x) => x.fatherId === m.id || x.motherId === m.id)

/** Names the add buttons pre-fill; a member still carrying one has not been filled in. */
export const isDefaultName = (name: string) => /^New (child|spouse|father|mother)$/.test(name.trim())

// flag a member when any of name (still a default), gender, birthday or position is missing
export const isIncomplete = (m: FamilyMember) => isDefaultName(m.name) || !m.gender || !m.birthDate || m.position == null

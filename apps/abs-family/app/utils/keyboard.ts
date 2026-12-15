/** One step up the app's page hierarchy, or null when there is nowhere to go. */
export const parentOf = (path: string) => {
  const p = path.replace(/\/+$/, '') || '/'
  if (/^\/family-tree\/[^/]+\/add\/[^/]+$/.test(p)) return p.replace(/\/add\/[^/]+$/, '')
  if (/^\/family-tree\/[^/]+$/.test(p)) return '/family-tree'
  if (/^\/events\/[^/]+$/.test(p)) return '/events'
  if (p === '/family-tree' || p === '/family-database' || p === '/events') return '/'
  return null
}

/** True while the user is typing in a field, so single-key shortcuts must stay out of the way. */
export const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName))

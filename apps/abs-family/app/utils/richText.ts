const KEEP = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'P', 'BR', 'DIV', 'H3', 'UL', 'OL', 'LI', 'A', 'IMG', 'BLOCKQUOTE'])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'MATH', 'FORM', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'LINK', 'META'])
const web = (u: string | null) => !!u && /^https?:\/\//i.test(u.trim())

/**
 * Event details are HTML that anyone with the app's key can write, so every render goes through this allow-list:
 * only the tags above survive, with no attributes except a link's href and a picture's src (http/https only).
 * DOMParser documents are inert, so nothing runs or loads while cleaning. Client-side only (returns '' on the server).
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html || typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const walk = (parent: Node) => {
    for (const n of [...parent.childNodes]) {
      if (n.nodeType === 3) continue
      if (n.nodeType !== 1) { n.remove(); continue }
      const el = n as HTMLElement
      if (DROP.has(el.tagName)) { el.remove(); continue }
      walk(el)
      const href = el.getAttribute('href'), src = el.getAttribute('src')
      if (!KEEP.has(el.tagName) || (el.tagName === 'A' && !web(href))) { el.replaceWith(...el.childNodes); continue }
      if (el.tagName === 'IMG' && !web(src)) { el.remove(); continue }
      for (const a of [...el.attributes]) el.removeAttribute(a.name)
      if (el.tagName === 'A') { el.setAttribute('href', href!.trim()); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer') }
      if (el.tagName === 'IMG') el.setAttribute('src', src!.trim())
    }
  }
  walk(doc.body)
  return doc.body.innerHTML
}

/** True when the HTML has neither text nor a picture, so an empty editor saves as null. */
export const isBlankHtml = (html: string) => !/<img\b/i.test(html) && !html.replace(/<[^>]*>|&nbsp;/g, '').trim()

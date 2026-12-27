// ':' and '/' mean a link; '%' alone cannot be decoded again by the sync server.
const PLAIN_ID = /^(?!\.{1,2}$)[^:/?#%\\]+$/

// Turns a pasted room link or plain ID into a path in this app, or null if it is neither.
export function parseRoomInput(input) {
  const text = input.trim()
  let id = text.replace(/\/+$/, '')
  const params = new URLSearchParams()

  if (!PLAIN_ID.test(id)) {
    try {
      // The base lets links copied without https:// parse too.
      const { origin, host } = window.location
      const url = new URL(text.startsWith(`${host}/`) ? `${origin}${text.slice(host.length)}` : text, origin)
      // An http link to this site is fine: only its path is used.
      if (!/^https?:$/.test(url.protocol) || url.host !== host) return null
      id = decodeURIComponent(url.pathname.match(/^\/room\/([^/]+)/)[1])
      for (const key of ['lang', 'type', 'round']) {
        const value = url.searchParams.get(key)
        if (value) params.set(key, value)
      }
    } catch {
      return null
    }
    if (!PLAIN_ID.test(id)) return null
  }

  const query = params.toString()
  return `/room/${encodeURIComponent(id)}${query ? `?${query}` : ''}`
}

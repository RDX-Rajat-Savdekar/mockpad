import { OLD_ORIGIN } from './move.js'

// What a visit is called in the numbers: a kind of page and a kind of site, never an address.
const PAGES = ['room', 'interview', 'stories', 'history', 'videos']
const SOURCES = [
  ['google', /(^|\.)google\./], ['github', /(^|\.)github\.(com|io)$/], ['linkedin', /(^|\.)(linkedin\.com|lnkd\.in)$/],
  ['social', /(^|\.)(t\.co|x\.com|reddit\.com|instagram\.com|facebook\.com|discord\.com|whatsapp\.com|slack\.com|youtube\.com)$/],
]

export const pageOf = (path) => (path === '/' ? 'home' : PAGES.find((page) => path.split('/')[1] === page))

export function sourceOf(referrer, here = location.host) {
  let host = ''
  try { host = new URL(referrer).host } catch { /* opened directly */ }
  if (!host || host === here || host === new URL(OLD_ORIGIN).host) return 'direct'
  return SOURCES.find(([, pattern]) => pattern.test(host))?.[0] ?? 'other'
}

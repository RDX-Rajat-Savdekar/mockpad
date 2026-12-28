// Splits a reply into parts to show: { type: 'text' | 'code' | 'edit' | 'writing', … }.
// 'writing' is an edit whose end has not arrived yet.
export function parseReply(reply, withEdits) {
  const parts = []
  let path = ''
  let open = null // the code block or edit being read

  const addText = (line) => {
    const last = parts.at(-1)
    if (last?.type === 'text') last.lines.push(line)
    else parts.push({ type: 'text', lines: [line] })
  }

  for (const line of reply.replace(/\r/g, '').split('\n')) {
    const mark = line.trim()
    if (withEdits && open?.type !== 'edit') {
      const file = mark.match(/^[*`#\s]*FILE:[*`\s]*([^\s*`]+)[*`\s]*$/)
      if (file) { path = file[1]; continue }
      if (/^<{5,9} SEARCH$/.test(mark)) {
        // Some models put edits in a code block even when told not to.
        const fenced = open?.type === 'code'
        if (fenced && open.lines.length) parts.push(open)
        open = { type: 'edit', path, search: [], replace: [], side: 'search', fenced }
        continue
      }
    }
    if (open?.type === 'edit') {
      if (/^={5,9}$/.test(mark) && open.side === 'search') open.side = 'replace'
      else if (/^>{5,9} REPLACE$/.test(mark) && open.side === 'replace') {
        // Some models close an edit with a second divider, which is never part of the file.
        if (/^={7}$/.test(open.replace.at(-1)?.trim())) open.replace.pop()
        parts.push({ type: 'edit', path: open.path, search: open.search.join('\n'), replace: open.replace.join('\n') })
        open = open.fenced ? { type: 'code', lines: [] } : null
      } else open[open.side].push(line)
    } else if (/^```/.test(mark)) {
      if (open) {
        if (open.lines.length) parts.push(open)
        open = null
      } else open = { type: 'code', lines: [] }
    } else if (open) open.lines.push(line)
    else addText(line)
  }
  if (open?.type === 'edit') parts.push({ type: 'writing', path: open.path })
  else if (open?.lines.length) parts.push(open)

  return parts
    .map((part) => (part.lines ? { type: part.type, text: part.lines.join('\n').replace(/^\n+|\s+$/g, '') } : part))
    .filter((part) => part.text !== '')
}

const MAX_DIFF_CELLS = 250_000

// Lines of { sign: ' ' | '-' | '+', text } that turn `before` into `after`.
export function diffLines(before, after) {
  const a = before ? before.split('\n') : []
  const b = after ? after.split('\n') : []
  if (a.length * b.length > MAX_DIFF_CELLS) {
    return [...a.map((text) => ({ sign: '-', text })), ...b.map((text) => ({ sign: '+', text }))]
  }
  // common[i][j]: how many lines a[i..] and b[j..] share, in order
  const common = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] = a[i] === b[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1])
    }
  }
  const lines = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { lines.push({ sign: ' ', text: a[i++] }); j++ }
    else if (i < a.length && (j === b.length || common[i + 1][j] >= common[i][j + 1])) lines.push({ sign: '-', text: a[i++] })
    else lines.push({ sign: '+', text: b[j++] })
  }
  return lines
}

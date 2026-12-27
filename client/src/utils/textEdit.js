// Keeps a plain textarea and a shared Y.Text in step.

const isLowHalf = (code) => code >= 0xdc00 && code <= 0xdfff

// The smallest single change from one string to another: { at, remove, insert }.
// Characters such as emoji take two positions, which are never split.
export function findEdit(before, after) {
  const shortest = Math.min(before.length, after.length)
  let start = 0
  while (start < shortest && before[start] === after[start]) start += 1
  let end = 0
  while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end += 1
  while (start > 0 && (isLowHalf(before.charCodeAt(start)) || isLowHalf(after.charCodeAt(start)))) start -= 1
  while (end > 0 && (isLowHalf(before.charCodeAt(before.length - end)) || isLowHalf(after.charCodeAt(after.length - end)))) end -= 1
  return { at: start, remove: before.length - end - start, insert: after.slice(start, after.length - end) }
}

// Where a cursor ends up after someone else's change, given as a Yjs delta.
export function movePosition(position, delta) {
  let index = 0
  let moved = position
  for (const { retain = 0, insert = '', delete: removed = 0 } of delta) {
    if (index > moved) break
    index += retain
    const added = typeof insert === 'string' ? insert.length : 1 // something other than text
    if (index < moved) moved += added
    index += added
    if (index < moved) moved -= Math.min(removed, moved - index)
  }
  return moved
}

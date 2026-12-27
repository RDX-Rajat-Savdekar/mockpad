// For values that come from a file, the shared document or storage someone can edit.
export function cleanText(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

export function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

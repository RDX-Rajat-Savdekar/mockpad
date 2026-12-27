import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { findEdit, movePosition } from '../utils/textEdit'

// Props for a textarea that several people can type in at once.
export function useSharedText(yText, maxLength) {
  const ref = useRef(null)
  const cursor = useRef(null)
  const subscribe = useCallback((onChange) => {
    yText.observe(onChange)
    return () => yText.unobserve(onChange)
  }, [yText])
  const value = useSyncExternalStore(subscribe, () => yText.toString())

  useEffect(() => {
    function onEdit(event) {
      const field = ref.current
      if (event.transaction.local || !field) return
      const { start, end } = cursor.current ?? { start: field.selectionStart, end: field.selectionEnd }
      cursor.current = { start: movePosition(start, event.delta), end: movePosition(end, event.delta) }
    }
    yText.observe(onEdit)
    return () => yText.unobserve(onEdit)
  }, [yText])

  // React moves the cursor to the end when it replaces the text.
  useLayoutEffect(() => {
    if (!cursor.current) return
    const { start, end } = cursor.current
    cursor.current = null
    // Setting a selection in a field without focus would scroll or steal focus in some browsers.
    if (document.activeElement === ref.current) ref.current.setSelectionRange(start, end)
  }, [value])

  function onChange(e) {
    const { at, remove, insert } = findEdit(yText.toString(), e.target.value)
    yText.doc.transact(() => {
      if (remove) yText.delete(at, remove)
      if (insert) yText.insert(at, insert)
    })
  }

  return { ref, value, onChange, maxLength }
}

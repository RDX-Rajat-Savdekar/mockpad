import { useEffect, useRef, useState } from 'react'
import { useMediaQuery } from './useMediaQuery'
import { defaultsForType, parseSizes, parseView, visibleSideTab } from '../utils/roomLayout'

const SIZES_KEY = 'mockpad-panel-sizes'
export const PHONE = '(max-width: 700px)' // the same width as in room.css

// Storage can be switched off, and then the layout just lasts until the reload.
function read(storage, key) {
  try { return window[storage].getItem(key) } catch { return null }
}
function write(storage, key, value) {
  try { window[storage].setItem(key, JSON.stringify(value)) } catch { /* see above */ }
}

function setPanelOpen(panel, open, size) {
  if (!panel) return
  if (!open) panel.collapse()
  else if (panel.isCollapsed()) panel.resize(size)
}

// Sizes are kept for every room. What is open is kept per room and tab, so a new
// interview always starts with everything on screen.
export function useRoomLayout(roomId, interviewType, role) {
  const viewKey = `mockpad-room-view-${roomId}`
  const isPhone = useMediaQuery(PHONE)
  const [view, setView] = useState(() => parseView(read('sessionStorage', viewKey)))
  const [startSizes] = useState(() => parseSizes(read('localStorage', SIZES_KEY), window.innerWidth))
  const sizes = useRef(startSizes)
  const sideRef = useRef(null)
  const bottomRef = useRef(null)

  const byType = defaultsForType(interviewType)
  const { sideOpen, phoneView } = view
  const bottomOpen = view.bottomOpen ?? byType.bottomOpen
  const editorTab = view.editorTab ?? byType.editorTab
  const sideTab = visibleSideTab(view.sideTab, role)

  useEffect(() => write('sessionStorage', viewKey, view), [viewKey, view])

  // On a phone the panels are laid out by CSS, one at a time.
  useEffect(() => {
    if (!isPhone) setPanelOpen(sideRef.current, sideOpen, sizes.current.side)
  }, [isPhone, sideOpen])
  useEffect(() => {
    if (!isPhone) setPanelOpen(bottomRef.current, bottomOpen, sizes.current.bottom)
  }, [isPhone, bottomOpen])

  function update(changes) {
    setView((v) => ({ ...v, ...changes }))
  }

  function saveSize(name, value) {
    sizes.current = { ...sizes.current, [name]: Math.round(value) }
    write('localStorage', SIZES_KEY, sizes.current)
  }

  // Dragging a divider can also close or open a panel.
  function onSideLayout() {
    if (isPhone || !sideRef.current) return
    const open = !sideRef.current.isCollapsed()
    if (open) saveSize('side', sideRef.current.getSize().inPixels)
    if (open !== sideOpen) update({ sideOpen: open })
  }
  function onBottomLayout() {
    if (isPhone || !bottomRef.current) return
    const open = !bottomRef.current.isCollapsed()
    if (open) saveSize('bottom', bottomRef.current.getSize().inPixels)
    if (open !== bottomOpen) update({ bottomOpen: open })
  }
  function onQuestionLayout(layout) {
    if (!isPhone) saveSize('question', layout['question-panel'])
  }

  // name: question, guide, notes or resources
  function showSection(name) {
    update({ sideOpen: true, phoneView: name, ...(name !== 'question' && { sideTab: name }) })
  }

  return {
    isPhone, startSizes, sideRef, bottomRef, sideOpen, bottomOpen, sideTab, editorTab,
    // Someone who stops being the interviewer is moved off the guide here too.
    phoneView: visibleSideTab(phoneView, role),
    onSideLayout, onBottomLayout, onQuestionLayout, showSection,
    toggleSide: () => update({ sideOpen: !sideOpen }),
    toggleBottom: () => update({ bottomOpen: !bottomOpen }),
    showOutput: () => update({ bottomOpen: true, phoneView: 'output' }),
    showEditor: (tab) => update({ editorTab: tab, phoneView: tab }),
    // Working in a tab counts as choosing it, so a change of interview type leaves it open.
    keepEditorTab: (tab) => setView((v) => (v.editorTab ? v : { ...v, editorTab: tab })),
  }
}

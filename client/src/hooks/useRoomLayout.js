import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useMediaQuery } from './useMediaQuery'
import { BOTTOM_CLOSED, activePanel, parseSizes, parseView, tabForRound } from '../utils/roomLayout'

const SIZES_KEY = 'mockpad-panel-sizes'
const PHONE = '(max-width: 700px)' // the same width as in room.css
const DIVIDER = 3 // so is this

// Storage can be switched off, and then the layout just lasts until the reload.
function read(storage, key) {
  try { return window[storage].getItem(key) } catch { return null }
}
function write(storage, key, value) {
  try { window[storage].setItem(key, JSON.stringify(value)) } catch { /* see above */ }
}

function setPanelOpen(panel, open, size) {
  if (!open) panel?.collapse()
  else panel?.resize(size)
}

// Turns the library's percentage into pixels. The panel itself still has its old size
// when the library reports a new layout, so it cannot be measured.
function toPixels(groupId, share) {
  const group = document.getElementById(groupId).getBoundingClientRect()
  return (share / 100) * ((groupId === 'workbench' ? group.width : group.height) - DIVIDER)
}

// Sizes are kept for every room. What is open is kept per room and tab, so a new
// interview always starts with everything on screen.
// `side`, `editor` and `bottom` are the panels this person can open in this round.
// `areaOf(id)` says where a panel lives: 'question', 'side', 'editor' or 'bottom'.
// `split` names the saved size of the top of the side panel: 'question' or 'task'.
export function useRoomLayout(roomId, round, { side, editor, bottom }, areaOf, split) {
  const viewKey = `mockpad-room-view-${roomId}`
  const isPhone = useMediaQuery(PHONE)
  const [view, setView] = useState(() => parseView(read('sessionStorage', viewKey)))
  const [startSizes] = useState(() => parseSizes(read('localStorage', SIZES_KEY), window.innerWidth))
  const sizes = useRef(startSizes)
  const sideRef = useRef(null)
  const bottomRef = useRef(null)
  const questionRef = useRef(null)

  const { sideOpen } = view
  // Only a round that starts in the code has output to look at. Running code opens it anyway.
  const firstTab = tabForRound(editor, round)
  const bottomOpen = view.bottomOpen ?? firstTab === 'code'
  const sideTab = activePanel(side, view.sideTab)
  const editorTab = activePanel(editor, view.editorTab, firstTab)
  const bottomTab = activePanel(bottom, view.bottomTab)
  // A phone shows one of these at a time.
  const phoneView = activePanel([{ id: 'question' }, ...side, ...editor, ...bottom], view.phoneView)

  useEffect(() => write('sessionStorage', viewKey, view), [viewKey, view])

  // On a phone CSS shows one panel at a time, and the library's sizes mean nothing.
  const settled = useRef(!isPhone)
  useEffect(() => {
    if (settled.current) setPanelOpen(sideRef.current, sideOpen, sizes.current.side)
  }, [sideOpen])
  useEffect(() => {
    if (settled.current) setPanelOpen(bottomRef.current, bottomOpen, sizes.current.bottom)
  }, [bottomOpen])

  useEffect(() => {
    if (settled.current) questionRef.current?.resize(`${sizes.current[split]}%`)
  }, [split])

  const restore = useEffectEvent(() => {
    settled.current = true
    questionRef.current?.resize(`${sizes.current[split]}%`)
    setPanelOpen(sideRef.current, sideOpen, sizes.current.side)
    setPanelOpen(bottomRef.current, bottomOpen, sizes.current.bottom)
  })
  useEffect(() => {
    if (isPhone) settled.current = false
    if (isPhone || settled.current) return undefined
    // The library measures the wider window at the end of this frame.
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => restore()) })
    return () => cancelAnimationFrame(frame)
  }, [isPhone])

  function update(changes) {
    setView((v) => ({ ...v, ...changes }))
  }

  function saveSize(name, value) {
    sizes.current = { ...sizes.current, [name]: Math.round(value) }
    write('localStorage', SIZES_KEY, sizes.current)
  }

  // Dragging a divider can also close or open a panel.
  function onSideLayout(layout) {
    if (!settled.current) return
    const width = toPixels('workbench', layout['side-panel'])
    const open = width > 1
    if (open) saveSize('side', width)
    if (open !== sideOpen) update({ sideOpen: open })
  }
  function onBottomLayout(layout) {
    if (!settled.current) return
    const height = toPixels('center-group', layout['bottom-panel'])
    const open = height > BOTTOM_CLOSED + 1
    if (open) saveSize('bottom', height)
    if (open !== bottomOpen) update({ bottomOpen: open })
  }
  function onQuestionLayout(layout) {
    if (settled.current) saveSize(split, layout['question-panel'])
  }

  // Opens any panel by its id, wherever it lives.
  function show(id) {
    const area = areaOf(id)
    update({
      phoneView: id,
      ...(area === 'question' && { sideOpen: true }),
      ...(area === 'side' && { sideOpen: true, sideTab: id }),
      ...(area === 'editor' && { editorTab: id }),
      ...(area === 'bottom' && { bottomOpen: true, bottomTab: id }),
    })
  }

  // Working in a tab counts as choosing it, so a change of round leaves it open.
  function keep(id) {
    const area = areaOf(id)
    if (area === 'side' && view.sideTab !== id) update({ sideTab: id })
    if (area === 'editor' && view.editorTab !== id) update({ editorTab: id })
  }

  return {
    isPhone, startSizes, split, sideRef, bottomRef, questionRef, sideOpen, bottomOpen, sideTab, editorTab, bottomTab, phoneView,
    onSideLayout, onBottomLayout, onQuestionLayout, show,
    toggleSide: () => update({ sideOpen: !sideOpen }),
    toggleBottom: () => update({ bottomOpen: !bottomOpen }),
    keep,
    // Opens what the round starts with, for whoever changes the interview type.
    followRound: () => update({ editorTab: null, bottomOpen: null }),
  }
}

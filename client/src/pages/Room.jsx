import { useState, useEffect, useEffectEvent, useLayoutEffect, useRef, lazy, Suspense } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Panel, Group, Separator } from 'react-resizable-panels'
import { INTERVIEW_TYPES, LANGUAGES } from '../data/roomOptions'
import { useAiRoundStart } from '../hooks/useAiRoundStart'
import { useCodeRunner } from '../hooks/useCodeRunner'
import { useInUse } from '../hooks/useInUse'
import { useOthersScorecards } from '../hooks/useOthersScorecards'
import { useRoomLayout } from '../hooks/useRoomLayout'
import { useRound } from '../hooks/useRound'
import { useYjs } from '../hooks/useYjs'
import { STORAGE_PROBLEMS, readText, removeKey, writeText } from '../utils/browserStore'
import { buildCommands, matchShortcut, shortcutLabel } from '../utils/commands'
import { openPopover } from '../utils/popover'
import { getUserId, getUsername, getUserColor, readNotes } from '../utils/roomId'
import { BOTTOM_CLOSED, BOTTOM_MIN, CENTER_MIN, SIDE_MIN, panelsFor } from '../utils/roomLayout'
import { clearDrafts, getDraft, hasContent, sharedScorecards } from '../utils/scorecard'
import { buildSession, hasEarlierCopy, saveSession } from '../utils/sessions'
import { pauseTimer, resetTimer, setTimerDuration, startTimer } from '../utils/timer'
import { findProject } from '../data/aicoding/projects'
import { recordProject } from '../components/aicoding/round'
import { asColor, asRole, asRoles, asText, withClaim } from '../utils/sharedValues'
import ConfirmDialog from '../components/ConfirmDialog'
import CountdownOverlay from '../components/CountdownOverlay'
import TipsModal from '../components/TipsModal'
import FeaturesModal from '../components/FeaturesModal'
import QuestionPicker from '../components/question/QuestionPicker'
import Loading from '../components/Loading'
import ActivityBar from '../components/room/ActivityBar'
import BottomPanel from '../components/room/BottomPanel'
import CenterPanel from '../components/room/CenterPanel'
import CommandPalette from '../components/room/CommandPalette'
import PeopleMenu from '../components/room/PeopleMenu'
import PhoneNav from '../components/room/PhoneNav'
import RoomMenu from '../components/room/RoomMenu'
import SidePanel from '../components/room/SidePanel'
import StatusBar from '../components/room/StatusBar'
import TitleBar from '../components/room/TitleBar'
import VoiceBubble from '../components/voice/VoiceBubble'
import { BOTTOM_PANELS, CENTER_TABS, SIDE_PANELS } from '../components/room/panels'
import '../styles/room.css'

const SummaryModal = lazy(() => import('../components/SummaryModal'))

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform)
const shortcut = (id) => shortcutLabel(id, IS_MAC)
const AUTOSAVE_MS = 15_000
// The server refuses anything over 2 MB, and the page could then send nothing more.
const MAX_PASTE = 200_000
const MAX_PASTED_SHAPES = 1_000_000 // characters; shapes are wordy
const CLIP = { overflow: 'hidden' }
const LANGUAGE_IDS = Object.keys(LANGUAGES)
const TYPE_IDS = Object.keys(INTERVIEW_TYPES)
const SUMMARY_LOADING = { position: 'fixed', inset: 0, zIndex: 7500, background: 'rgb(0 0 0 / 0.75)', color: 'var(--text-strong)' }

const AREAS = { side: SIDE_PANELS, editor: CENTER_TABS, bottom: BOTTOM_PANELS }
const areaOf = (id) => Object.keys(AREAS).find((area) => AREAS[area].some((panel) => panel.id === id))

const hasText = (text) => text.length > 0
const hasDrawing = (elements) => [...elements.values()].some((element) => element && !element.isDeleted)

// Moving someone to another panel in the middle of a sentence would lose their place.
const isWritingInSide = () => Boolean(document.activeElement?.matches('.side-panel :is(textarea, input)'))

const MY_ID = getUserId()

export default function Room() {
  const { roomId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const MY_NAME = getUsername()
  const MY_COLOR = getUserColor()

  const [language, setLanguage] = useState(searchParams.get('lang') ?? 'python')
  const [output, setOutput] = useState('')
  const [confirming, setConfirming] = useState(null) // { action: 'end' | 'reset' | 'insert', code }
  const [runnerLeft, setRunnerLeft] = useState(false)
  const [interviewType, setInterviewType] = useState(searchParams.get('type') ?? 'leetcode')
  const [myRole, setMyRole] = useState('interviewee')
  const [editor, setEditor] = useState(null)
  const [peers, setPeers] = useState([])
  const [toast, setToast] = useState(null) // { msg, time, key }
  const toastTimer = useRef(null)
  const [showCountdown, setShowCountdown] = useState(false)
  const [showTips, setShowTips] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [showFeatures, setShowFeatures] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const prevPeersLen = useRef(0)
  const [wbApi, setWbApi] = useState(null)
  const [openedTabs, setOpenedTabs] = useState([]) // center tabs opened so far
  const [seenFeedback, setSeenFeedback] = useState('[]')
  const [picking, setPicking] = useState(false)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [showPalette, setShowPalette] = useState(false)
  const [earlierCopy, setEarlierCopy] = useState(false) // the room was cleared since this browser was last here
  const toldEarlierCopy = useRef(false)

  const { doc, awareness, yText, synced, joined, status: connStatus, wsServer } = useYjs(
    roomId, editor, MY_NAME, MY_COLOR, MY_ID
  )
  const sharedMap = doc ? doc.getMap('shared') : null
  const interviewerKey = `mockpad-interviewer-${roomId}`
  // Read once: this tab writes its own ID there as soon as it claims the role, but someone
  // joining at the same moment can undo that claim, and the next one still needs the old ID.
  const [myOldId] = useState(() => readText(interviewerKey))
  const { runCode, stopRun, isRunning } = useCodeRunner(synced ? language : null)

  const { round, question, chosen } = useRound({
    sharedMap, synced, interviewType, wanted: searchParams.get('round'),
  })
  const feedback = useOthersScorecards(sharedMap, MY_ID)

  // ── AI coding rounds ──
  const aiStart = useAiRoundStart(doc) // when the project was started, or null
  const [aiSeen, setAiSeen] = useState() // the last one this page followed; undefined at first
  const [aiWanted, setAiWanted] = useState(false) // the interviewer is choosing a project
  const [aiContainer, setAiContainer] = useState(null) // where the project's side panels go
  const [aiView, setAiView] = useState(null) // the task and the file open here
  // The project's panels take the place of the question for as long as its round lasts.
  const aiRound = chosen && round.tools.includes('ai')
  const aiSide = aiRound && aiStart !== null

  const isInterviewer = myRole === 'interviewer'
  const used = {
    code: useInUse(yText, hasText),
    board: useInUse(doc?.getMap('whiteboardElements') ?? null, hasDrawing),
  }
  // What a panel's `when` and `usual` in components/room/panels.jsx can depend on.
  const roomState = { round, feedback, aiRound, aiStart, aiWanted, aiSide, used, role: myRole }
  const feedbackText = JSON.stringify(feedback)
  const isNew = (panel) => panel.id === 'feedback' && seenFeedback !== feedbackText // until this person opens it
  const panelsIn = (list) => panelsFor(list, myRole, roomState).map((panel) => ({
    ...panel,
    label: (aiRound && panel.aiLabel) || panel.label,
    usual: panel.usual?.(roomState) ?? true,
    isNew: isNew(panel),
  }))
  const panels = { side: panelsIn(SIDE_PANELS), editor: panelsIn(CENTER_TABS), bottom: panelsIn(BOTTOM_PANELS) }
  const layout = useRoomLayout(roomId, round, panels, areaOf)
  const { ownsRun } = panels.editor.find((panel) => panel.id === layout.editorTab)
  if (joined && !openedTabs.includes(layout.editorTab)) setOpenedTabs([...openedTabs, layout.editorTab])
  if (joined && aiStart && !openedTabs.includes('ai')) setOpenedTabs([...openedTabs, 'ai'])
  // Everyone moves to the project when it starts. After a reload it is not news.
  if (joined && aiSeen !== aiStart) {
    setAiSeen(aiStart)
    if (aiStart && aiSeen !== undefined) {
      layout.show('question')
      layout.show('ai')
    }
  }

  if (layout.sideTab === 'feedback' && layout.sideOpen && seenFeedback !== feedbackText) setSeenFeedback(feedbackText)

  function takeCopy() {
    return buildSession({ doc, roomId, userId: MY_ID, role: myRole, round, question, project: recordProject(doc), privateNotes: readNotes(roomId, MY_ID) })
  }

  // The room is gone from the server, but this page still holds its contents. Keep them.
  const leftRef = useRef(false)
  function leaveNow() {
    if (leftRef.current) return
    leftRef.current = true
    const session = doc && takeCopy()
    const problem = session && saveSession(session)
    if (session && !problem) clearDrafts(roomId)
    navigate('/', { replace: true, state: { notice: 'The interview has ended and its room was deleted.', savedCopy: Boolean(session) && !problem, unsaved: problem ? session : undefined } })
  }
  const leaveEndedRoom = useEffectEvent(leaveNow)

  // Keeps the copy in History up to date, so leaving in any way loses nothing.
  // Edits that were never sent get their own copy, because a reload replaces the usual one
  // with what the server has.
  const saveProblemRef = useRef(null)
  const autosave = useEffectEvent(() => {
    if (leftRef.current || !doc) return
    const session = takeCopy()
    if (!session) return
    const problem = saveSession(connStatus === 'too-large' ? { ...session, id: `${session.id}.unsent` } : session)
    if (problem && problem !== saveProblemRef.current) showToast(`No copy could be saved in History. ${STORAGE_PROBLEMS[problem]}`, 8000)
    saveProblemRef.current = problem
  })
  useLayoutEffect(() => { // its cleanup runs while the room is still there
    if (!joined || !doc) return undefined
    let changed = false
    const onUpdate = () => { changed = true }
    const save = () => {
      if (changed) autosave()
      changed = false
    }
    doc.on('update', onUpdate)
    const timer = setInterval(save, AUTOSAVE_MS)
    window.addEventListener('pagehide', autosave)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pagehide', autosave)
      doc.off('update', onUpdate)
      autosave()
    }
  }, [joined, doc])

  useEffect(() => {
    if (connStatus === 'too-large') autosave()
  }, [connStatus])

  // Capture phase, so it comes before every editor in the room.
  const refuseHuge = useEffectEvent((event) => {
    const text = (event.clipboardData ?? event.dataTransfer)?.getData('text/plain') ?? ''
    const length = text.length
    if (length <= (text.startsWith('{"type":"excalidraw') ? MAX_PASTED_SHAPES : MAX_PASTE)) return
    event.preventDefault()
    event.stopPropagation()
    showToast(`That text is too long to share in a room (${length.toLocaleString()} characters). The most is ${MAX_PASTE.toLocaleString()}.`, 8000)
  })
  useEffect(() => {
    const listener = (event) => refuseHuge(event)
    window.addEventListener('paste', listener, { capture: true })
    window.addEventListener('drop', listener, { capture: true })
    return () => {
      window.removeEventListener('paste', listener, { capture: true })
      window.removeEventListener('drop', listener, { capture: true })
    }
  }, [])
  useEffect(() => { clearDrafts() }, [])

  useEffect(() => {
    function handleTerminated() {
      leaveEndedRoom()
    }
    window.addEventListener('mockpad-room-terminated', handleTerminated)
    return () => window.removeEventListener('mockpad-room-terminated', handleTerminated)
  }, [])

  // Presence
  useEffect(() => {
    if (!awareness || !sharedMap) return undefined
    function update() {
      const roles = asRoles(sharedMap.get('roles'))
      const seen = new Set()
      const list = []
      awareness.getStates().forEach((state) => {
        const user = state.user
        if (!user) return
        const uid = user.userId
        if (uid && seen.has(uid)) return
        if (uid) seen.add(uid)
        list.push({
          name: asText(user.name, 'Anonymous'),
          color: asColor(user.color),
          role: asRole(roles[uid]),
          isMe: uid === MY_ID,
        })
      })
      setPeers(list)
    }
    const delayTimers = []
    function updateWithDelay() {
      update()
      delayTimers.forEach(clearTimeout)
      delayTimers.length = 0
      delayTimers.push(setTimeout(update, 500))
      delayTimers.push(setTimeout(update, 1500))
      delayTimers.push(setTimeout(update, 3000))
    }
    awareness.on('change', updateWithDelay)
    sharedMap.observe(update)
    update()
    return () => {
      awareness.off('change', updateWithDelay)
      sharedMap.unobserve(update)
      delayTimers.forEach(clearTimeout)
    }
  }, [awareness, sharedMap])

  // Shared state changes
  useEffect(() => {
    if (!sharedMap) return undefined
    function onMapChange() {
      const lang = sharedMap.get('language')
      const out = sharedMap.get('output')
      const type = sharedMap.get('interviewType')
      const roles = asRoles(sharedMap.get('roles'))
      if (LANGUAGE_IDS.includes(lang)) setLanguage(lang)
      if (out !== undefined) setOutput(asText(out))
      if (TYPE_IDS.includes(type)) setInterviewType(type)
      if (roles[MY_ID]) {
        const role = asRole(roles[MY_ID])
        setMyRole(role)
        if (role === 'interviewer') writeText(interviewerKey, MY_ID)
        else if (readText(interviewerKey) === MY_ID) removeKey(interviewerKey)
      }
    }
    sharedMap.observe(onMapChange)
    onMapChange()
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap, interviewerKey])

  // Reloading or leaving mid-run means its result will never arrive. This is worked out
  // here, not written to the room, so a runner who only lost connection can still finish.
  useEffect(() => {
    if (!awareness || !sharedMap) return undefined
    function check() {
      const runner = sharedMap.get('runner')
      setRunnerLeft(runner !== undefined && !awareness.getStates().has(runner))
    }
    awareness.on('change', check)
    sharedMap.observe(check)
    check()
    return () => {
      awareness.off('change', check)
      sharedMap.unobserve(check)
    }
  }, [awareness, sharedMap])

  // Claims a role after sync. Everyone writes the same `roles` object, so when two
  // people join at once one write is lost; observing lets that person claim again.
  useEffect(() => {
    if (!synced || !sharedMap || !awareness) return undefined
    function claim() {
      const saved = asRoles(sharedMap.get('roles'))
      if (saved[MY_ID]) return
      const present = new Set([...awareness.getStates().values()].map(({ user }) => user?.userId))
      sharedMap.set('roles', withClaim(saved, MY_ID, present, myOldId))
    }
    sharedMap.observe(claim)
    claim()
    return () => sharedMap.unobserve(claim)
  }, [synced, sharedMap, awareness, myOldId])

  // Shared defaults after Yjs sync. The observer above copies them into state.
  useEffect(() => {
    if (!synced || !sharedMap || !yText) return
    if (!sharedMap.get('openedAt')) sharedMap.set('openedAt', Date.now())
    // Told once: a short connection drop comes through here again.
    if (!toldEarlierCopy.current && hasEarlierCopy(roomId, sharedMap.doc)) {
      toldEarlierCopy.current = true
      setEarlierCopy(true)
    }
    if (!sharedMap.get('language')) {
      const lang = searchParams.get('lang') ?? 'python'
      sharedMap.set('language', lang)
    }
    if (!sharedMap.get('interviewType')) {
      const type = searchParams.get('type') ?? 'leetcode'
      sharedMap.set('interviewType', type)
    }
    if (searchParams.get('demo') === '1' && !sharedMap.get('demoSeeded')) {
      sharedMap.set('demoSeeded', true)
      sharedMap.set('timerDuration', 45 * 60 * 1000)
      const demoCode = `# Two Sum — find indices of two numbers that add to target
# Pattern: Hash map for O(n) lookup

def two_sum(nums, target):
    seen = {}               # value → index
    for i, n in enumerate(nums):
        complement = target - n
        if complement in seen:
            return [seen[complement], i]
        seen[n] = i
    return []

# Test
print(two_sum([2, 7, 11, 15], 9))   # [0, 1]
print(two_sum([3, 2, 4], 6))        # [1, 2]`
      yText.doc.transact(() => {
        yText.delete(0, yText.length)
        yText.insert(0, demoCode)
      })
      sharedMap.set(`sharedNotes-${MY_ID}`, {
        name: MY_NAME,
        role: 'interviewer',
        text: `Clarify:\n- Return indices, not values\n- Each input has exactly one solution\n- Can't use same element twice\n\nBrute force: O(n²) — nested loops\nOptimal: O(n) — hash map\n\nFollow-ups:\n- What if sorted? → Two pointers\n- What if multiple solutions?`,
      })
    }
  }, [synced, sharedMap, yText, searchParams, roomId])

  function showToast(msg, time = 3100) {
    clearTimeout(toastTimer.current)
    setToast({ msg, time, key: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), time)
  }

  // Paste event toast
  useEffect(() => {
    if (!sharedMap) return undefined
    function onMapChange(event) {
      if (!event.changes.keys.has('pasteEvent')) return
      const ev = sharedMap.get('pasteEvent')
      if (!ev) return
      showToast(`${asText(ev.name, 'Someone')} pasted ${Number(ev.lines)} line${ev.lines === 1 ? '' : 's'}`)
    }
    sharedMap.observe(onMapChange)
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap])

  // Trigger countdown when 2nd person joins
  useEffect(() => {
    if (!sharedMap) return
    const prev = prevPeersLen.current
    prevPeersLen.current = peers.length
    if (prev > 0 && prev < 2 && peers.length >= 2) {
      if (!sharedMap.get('interviewStarted')) {
        sharedMap.set('interviewStarted', Date.now())
      }
    }
  }, [peers, sharedMap])

  // Observe countdown trigger from sharedMap (synced across all clients)
  useEffect(() => {
    if (!sharedMap) return undefined
    function onMapChange(event) {
      if (!event.changes.keys.has('interviewStarted')) return
      setShowCountdown(true)
    }
    sharedMap.observe(onMapChange)
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap])

  // Brings forward what just changed, for everyone in the room.
  const onSharedChange = useEffectEvent((event) => {
    if (!joined) return // the first sync is what was there already, not news
    const { changes: { keys }, transaction: { local } } = event
    if (keys.has('output') && sharedMap.get('output') === 'Running...') layout.show('output')
    if ((keys.has('questionId') && sharedMap.has('questionId')) || (keys.has('questionFollowUps') && !local)) {
      if (isWritingInSide()) showToast('The question changed. It is in the side panel.', 6000)
      else layout.show('question')
    }
    // It gets a tab, but does not take over from what the person is doing.
    if (!local && feedback.length < sharedScorecards(sharedMap).filter((card) => card.userId !== MY_ID).length) {
      showToast('New feedback was shared. It is in the side panel.', 6000)
    }
  })
  useEffect(() => {
    if (!sharedMap) return undefined
    const listener = (event) => onSharedChange(event)
    sharedMap.observe(listener)
    return () => sharedMap.unobserve(listener)
  }, [sharedMap])

  function handleMount(editorInstance) {
    setEditor(editorInstance)
    editorInstance.onDidPaste((e) => {
      const lines = e.range.endLineNumber - e.range.startLineNumber + 1
      sharedMap?.set('pasteEvent', { name: MY_NAME, lines, uid: MY_ID, t: Date.now() })
    })
  }

  async function handleEndRoom() {
    const httpBase = wsServer.replace('wss://', 'https://').replace('ws://', 'http://')
    try {
      const res = await fetch(`${httpBase}/end-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId }),
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error(`end-room answered ${res.status}`)
      leaveNow()
    } catch {
      setConfirming(null)
      showToast('The interview could not be ended, so it is still open. Check your connection and try again.', 6000)
    }
  }

  function handleLanguageChange(lang) {
    setLanguage(lang)
    sharedMap?.set('language', lang)
  }

  function handleTypeChange(type) {
    setInterviewType(type)
    sharedMap?.set('interviewType', type)
    layout.followRound()
  }

  function handleMyRoleChange(newRole) {
    const roles = asRoles(sharedMap?.get('roles'))
    sharedMap?.set('roles', { ...roles, [MY_ID]: newRole })
  }

  function handleRoleSwap() {
    const roles = asRoles(sharedMap?.get('roles'))
    const swapped = Object.fromEntries(
      Object.entries(roles).map(([id, role]) => [
        id,
        role === 'interviewer' ? 'interviewee' : role === 'interviewee' ? 'interviewer' : 'viewer',
      ])
    )
    sharedMap?.set('roles', swapped)
  }

  // The summary exports the drawing from the mounted whiteboard.
  function handleOpenSummary() {
    if (!openedTabs.includes('whiteboard')) setOpenedTabs([...openedTabs, 'whiteboard'])
    setShowSummary(true)
  }

  async function handleRun() {
    if (isRunning) return
    const code = editor?.getValue() ?? ''
    sharedMap?.set('runner', doc.clientID)
    sharedMap?.set('output', 'Running...')
    const result = await runCode(code, language, (status) => sharedMap?.set('output', status))
    sharedMap?.set('output', result)
    sharedMap?.delete('runner')
  }

  function handleReset() {
    setConfirming(null)
    if (!yText) return
    yText.doc.transact(() => yText.delete(0, yText.length))
  }

  function handleCopyLink() {
    const lang = searchParams.get('lang')
    const type = searchParams.get('type')
    const qs = [lang && `lang=${lang}`, type && `type=${type}`, chosen && `round=${round.id}`].filter(Boolean).join('&')
    const url = `${window.location.origin}/room/${roomId}${qs ? `?${qs}` : ''}`
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    }, () => showToast('Could not copy the link. Copy the page address instead.'))
  }

  function handleSaveCopy() {
    const session = takeCopy()
    if (!session) return showToast('Nothing to save yet.')
    const problem = saveSession(session)
    if (problem) showToast(STORAGE_PROBLEMS[problem], 10_000)
    else showToast('Saved to History in this browser. Save again to update it.', 5000)
  }

  function replaceCode(code) {
    setConfirming(null)
    if (!yText) return
    yText.doc.transact(() => {
      yText.delete(0, yText.length)
      yText.insert(0, code)
    })
    layout.show('code')
  }

  function handleInsertCode(code) {
    if (yText?.toString().trim()) setConfirming({ action: 'insert', code })
    else replaceCode(code)
  }

  function runCommand(command) {
    const [id, value] = command.split(':')
    const actions = {
      run: handleRun,
      stop: stopRun,
      'choose-question': () => setPicking(true),
      show: () => {
        layout.show(value)
        if (value === 'code') setTimeout(() => editor?.focus())
      },
      'start-ai': () => {
        setAiWanted(true)
        layout.show('ai')
      },
      'toggle-side': layout.toggleSide,
      'toggle-bottom': layout.toggleBottom,
      'timer-start': () => startTimer(sharedMap),
      'timer-pause': () => pauseTimer(sharedMap),
      'timer-reset': () => resetTimer(sharedMap),
      'timer-length': () => setTimerDuration(sharedMap, value === 'up' ? null : Number(value) * 60_000),
      // After the palette has closed and handed back the focus.
      'timer-custom': () => setTimeout(() => {
        openPopover('timer-menu')
        document.getElementById('timer-custom').focus()
      }),
      people: () => setTimeout(() => openPopover('people-menu')),
      'copy-link': handleCopyLink,
      language: () => handleLanguageChange(value),
      role: () => handleMyRoleChange(value),
      'swap-roles': handleRoleSwap,
      type: () => handleTypeChange(value),
      'reset-editor': () => setConfirming({ action: 'reset' }),
      'save-copy': handleSaveCopy,
      voice: () => setVoiceOpen(true),
      summary: handleOpenSummary,
      tips: () => setShowTips(true),
      help: () => setShowFeatures(true),
      palette: () => setShowPalette(true),
      end: () => setConfirming({ action: 'end' }),
    }
    actions[id]()
  }

  // Capture phase, so these win over the bindings of Monaco and the whiteboard.
  const onKeyDown = useEffectEvent((event) => {
    if (event.key === 'Escape' && showTips) setShowTips(false)
    if (event.key === 'Escape' && showFeatures) setShowFeatures(false)
    const id = matchShortcut(event, IS_MAC)
    if (!id || !joined) return
    // Here it finishes the text being written.
    if (id === 'run' && event.target.closest?.('.excalidraw')) return
    // The project's editor runs its tests with this.
    if (id === 'run' && ownsRun) return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat) return
    if (showPalette) {
      if (id === 'palette') setShowPalette(false)
    } else if (confirming || picking || showTips || showFeatures || showSummary) {
      // A dialog is open, and it comes first.
    } else if (id === 'toggle-bottom' && ownsRun) {
      // It is not on screen.
    } else runCommand(id)
  })
  useEffect(() => {
    const listener = (event) => onKeyDown(event)
    window.addEventListener('keydown', listener, { capture: true })
    return () => window.removeEventListener('keydown', listener, { capture: true })
  }, [])

  // Wait for the first sync — otherwise each browser looks like its own empty room
  if (!joined || !doc || !sharedMap) {
    const stuck = connStatus === 'disconnected'
    return (
      <div className="connecting">
        <div className="connecting-card">
          <h1>MockPad</h1>
          <div role="status">{stuck ? 'Cannot reach the sync server' : 'Joining room…'}</div>
          <div className="connecting-room">{roomId}</div>
          <p>
            {stuck
              ? 'The WebSocket server is unreachable. Until it is back, you are not in a shared room. Refresh after it is restarted.'
              : 'Loading the shared document so you join the same room as everyone else.'}
          </p>
        </div>
      </div>
    )
  }

  const shownOutput = runnerLeft && connStatus === 'connected'
    ? 'This run was interrupted because the person running it left or reloaded. Run it again.'
    : output

  const unshared = isInterviewer && hasContent(getDraft(roomId, round.id))
    && !sharedScorecards(sharedMap).some((card) => card.userId === MY_ID)

  // Everything a panel in components/room/panels.jsx can use.
  const room = {
    doc, awareness, sharedMap, yText, editor, roomId, userId: MY_ID, userName: MY_NAME, me: { id: MY_ID, name: MY_NAME },
    round, question, feedback, whiteboardApi: wbApi,
    role: myRole, isInterviewer, people: peers, interviewType, language,
    output: shownOutput, isRunning, run: handleRun, stop: stopRun, setLanguage: handleLanguageChange,
    sideTab: layout.sideTab, aiRound, aiSide, aiContainer, setAiContainer, onAiView: setAiView,
    chooseQuestion: () => setPicking(true),
    insertCode: handleInsertCode,
    onEditorMount: handleMount,
    onWhiteboardApi: setWbApi,
    shortcut,
  }

  const menuGroups = [
    layout.hidden.map(({ id, label }) => [`show:${id}`, `Open ${label.toLowerCase()}`]),
    [
      isInterviewer && aiStart === null && !aiRound && ['start-ai', 'Start an AI coding project'],
      layout.editorTab === 'code' && myRole !== 'viewer' && ['reset-editor', 'Clear the editor…'],
    ],
    [['save-copy', 'Save a copy to History'], ['summary', 'Summary and download']],
    [['palette', 'All commands', shortcut('palette')], ['tips', 'Interview tips'], ['help', 'Help']],
    [isInterviewer && ['end', 'End interview']],
  ]

  return (
    <div className="room">
      {connStatus === 'too-large' && (
        <div role="alert" className="conn-banner" data-status="disconnected">
          A change was too large to send, so nobody else gets your edits from now on. A copy is in <Link to="/history">History</Link>. Reload the page to continue.
        </div>
      )}
      {earlierCopy && (
        <div role="status" className="conn-banner">
          This room was cleared since your last visit. Your copy is in <Link to="/history">History</Link>.{' '}
          <button className="banner-close" onClick={() => setEarlierCopy(false)}>Dismiss</button>
        </div>
      )}
      {connStatus !== 'connected' && connStatus !== 'too-large' && (
        <div className="conn-banner" data-status={connStatus}>
          {connStatus === 'disconnected'
            ? 'Disconnected. Your edits will sync when the connection is back.'
            : 'Reconnecting. Keep working, your edits will sync.'}
        </div>
      )}

      <TitleBar
        sharedMap={sharedMap}
        project={aiSide ? findProject(doc.getMap('aiRound').get('current')?.projectId)?.title : undefined}
        people={<PeopleMenu people={peers} role={myRole} onRole={handleMyRoleChange} onSwap={handleRoleSwap} />}
        menu={<RoomMenu groups={menuGroups} interviewType={interviewType} onType={handleTypeChange} onRun={runCommand} />}
        linkCopied={linkCopied}
        onCopyLink={handleCopyLink}
      />
      <PhoneNav panels={[...layout.shownSide, ...layout.shownEditor, ...(layout.bottomShown ? panels.bottom : [])]} active={layout.phoneView} onSelect={layout.show} />

      <div className="room-body" data-phone-area={areaOf(layout.phoneView)} data-no-bottom={!layout.bottomShown}>
        <ActivityBar
          panels={layout.shownSide}
          layout={layout}
          shortcut={shortcut}
        />
        <Group id="workbench" disabled={layout.isPhone} onLayoutChanged={layout.onSideLayout}>
          <Panel
            id="side-panel"
            panelRef={layout.sideRef}
            collapsible
            defaultSize={layout.sideOpen ? layout.startSizes.side : 0}
            minSize={layout.isPhone ? 0 : SIDE_MIN}
            groupResizeBehavior="preserve-pixel-size"
            style={CLIP}
          >
            <SidePanel panels={panels.side} room={room} layout={layout} />
          </Panel>
          <Separator id="side-divider" className="divider-column" aria-label="Resize side panel" />
          <Panel id="center-column" minSize={layout.isPhone ? 0 : CENTER_MIN} style={CLIP}>
            <Group id="center-group" orientation="vertical" disabled={layout.isPhone} onLayoutChanged={layout.onBottomLayout}>
              <Panel id="center-panel" minSize={layout.isPhone ? 0 : 120} style={CLIP}>
                <CenterPanel panels={panels.editor} room={room} layout={layout} opened={openedTabs} />
              </Panel>
              <Separator id="bottom-divider" className="divider-row" aria-label="Resize bottom panel" />
              <Panel
                id="bottom-panel"
                panelRef={layout.bottomRef}
                collapsible
                collapsedSize={BOTTOM_CLOSED}
                defaultSize={layout.bottomOpen ? layout.startSizes.bottom : BOTTOM_CLOSED}
                minSize={layout.isPhone ? 0 : BOTTOM_MIN}
                groupResizeBehavior="preserve-pixel-size"
                style={CLIP}
              >
                <BottomPanel panels={panels.bottom} room={room} layout={layout} />
              </Panel>
            </Group>
          </Panel>
        </Group>
        <VoiceBubble
          open={voiceOpen}
          onOpenChange={setVoiceOpen}
          room={aiSide && aiView
            ? { yText: aiView.yText, language: 'python', interviewType, round: round.id, task: `${aiView.task}\nOpen file: ${aiView.path ?? 'none'}` }
            : { yText, language, interviewType, round: round.id, question }}
        />
      </div>

      <StatusBar
        status={connStatus}
        synced={synced}
        round={round}
        chosen={chosen}
        onOpenPalette={() => setShowPalette(true)}
        paletteShortcut={shortcut('palette')}
      />

      {toast && <div key={toast.key} role="status" className="toast" style={{ '--fade-at': `${toast.time - 400}ms` }}>{toast.msg}</div>}

      {showPalette && (
        <CommandPalette
          commands={buildCommands({
            panels: [...panels.side, ...panels.editor, ...(ownsRun ? [] : panels.bottom)],
            role: myRole,
            language,
            interviewType,
            hasQuestion: Boolean(sharedMap.get('questionId')),
            isRunning,
            timerRunning: Boolean(sharedMap.get('timerRunning')),
            sideOpen: layout.sideOpen,
            bottomOpen: layout.bottomOpen,
            ownsRun,
            canStartAi: aiStart === null,
          })}
          isMac={IS_MAC}
          onRun={(id) => {
            setShowPalette(false)
            runCommand(id)
          }}
          onClose={() => setShowPalette(false)}
        />
      )}

      {picking && isInterviewer && (
        <QuestionPicker sharedMap={sharedMap} yText={yText} onClose={() => setPicking(false)} />
      )}

      {confirming?.action === 'end' && (
        <ConfirmDialog
          title="End this interview?"
          message={`${unshared ? 'You have not shared your scorecard, so the candidate will not get it. ' : ''}Everyone leaves and the room is deleted. Each person’s browser keeps a copy in its history.`}
          confirmLabel="End interview"
          onConfirm={handleEndRoom}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming?.action === 'reset' && (
        <ConfirmDialog
          title="Clear the editor?"
          message="This removes the code for everyone in the room."
          confirmLabel="Clear code"
          onConfirm={handleReset}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming?.action === 'insert' && (
        <ConfirmDialog
          title="Replace the code in the editor?"
          message="The template takes the place of the current code for everyone in the room."
          confirmLabel="Replace code"
          onConfirm={() => replaceCode(confirming.code)}
          onCancel={() => setConfirming(null)}
        />
      )}

      {showCountdown && (
        <CountdownOverlay onDone={() => setShowCountdown(false)} />
      )}

      {showTips && (
        <TipsModal interviewType={interviewType} onDismiss={() => setShowTips(false)} />
      )}

      {showFeatures && (
        <FeaturesModal shortcut={shortcut} onClose={() => setShowFeatures(false)} />
      )}

      {showSummary && (
        <Suspense fallback={<Loading text="Loading summary…" style={SUMMARY_LOADING} />}>
          <SummaryModal
            onClose={() => setShowSummary(false)}
            roomId={roomId}
            interviewType={interviewType}
            language={language}
            sharedMap={sharedMap}
            editor={editor}
            peers={peers}
            wbApi={wbApi}
          />
        </Suspense>
      )}
    </div>
  )
}

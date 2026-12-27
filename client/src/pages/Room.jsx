import { useState, useEffect, useEffectEvent, useRef, useCallback, lazy, Suspense } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels'
import Editor from '../components/Editor'
import ResourceDrawer from '../components/ResourceDrawer'
import Timer from '../components/Timer'
import { NotesPanel } from '../components/Notes'
import { useCodeRunner } from '../hooks/useCodeRunner'
import { useYjs } from '../hooks/useYjs'
import { getUserId, getUsername, getUserColor } from '../utils/roomId'
import { asColor, asRole, asRoles, asText, withClaim } from '../utils/sharedValues'
import ErrorBoundary from '../components/ErrorBoundary'
import ConfirmDialog from '../components/ConfirmDialog'
import CountdownOverlay from '../components/CountdownOverlay'
import TipsModal from '../components/TipsModal'
import FeaturesModal from '../components/FeaturesModal'
import QuestionPane from '../components/question/QuestionPane'
import GuidePane from '../components/question/GuidePane'
import Loading from '../components/Loading'
import Probes from '../components/rounds/Probes'
import RoundBar from '../components/rounds/RoundBar'
import StoryBank from '../components/rounds/StoryBank'
import { useRound } from '../hooks/useRound'
import { clearDrafts, getDraft, hasContent, sharedScorecards } from '../utils/scorecard'
import { readText, removeKey, writeText } from '../utils/browserStore'
import { buildSession, saveSession } from '../utils/sessions'

const Whiteboard = lazy(() => import('../components/Whiteboard'))
const BoardShapes = lazy(() => import('../components/rounds/BoardShapes'))
const SummaryModal = lazy(() => import('../components/SummaryModal'))

function useVerticalResize(initial) {
  const [pcts, setPcts] = useState(initial)
  const containerRef = useRef(null)

  const onDividerMouseDown = useCallback((dividerIndex, e) => {
    e.preventDefault()
    const startY = e.clientY
    const startPcts = [...pcts]
    const totalH = containerRef.current?.getBoundingClientRect().height || 1

    function onMove(e) {
      const deltaPct = ((e.clientY - startY) / totalH) * 100
      setPcts(prev => {
        const next = [...prev]
        next[dividerIndex]     = Math.max(8, startPcts[dividerIndex]     + deltaPct)
        next[dividerIndex + 1] = Math.max(8, startPcts[dividerIndex + 1] - deltaPct)
        return next
      })
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }, [pcts])

  return { pcts, containerRef, onDividerMouseDown }
}

const LANGUAGES = ['python', 'javascript', 'java', 'cpp']
const INTERVIEW_TYPES = ['leetcode', 'system-design', 'behavioral', 'general']
const MY_ID = getUserId()

export default function Room() {
  const { roomId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const MY_NAME = getUsername()
  const MY_COLOR = getUserColor()

  const [language, setLanguage] = useState(searchParams.get('lang') ?? 'python')
  const [output, setOutput] = useState('')
  const [confirming, setConfirming] = useState(null) // 'end' | 'reset'
  const [runnerLeft, setRunnerLeft] = useState(false)
  const [interviewType, setInterviewType] = useState(searchParams.get('type') ?? 'leetcode')
  const [myRole, setMyRole] = useState('interviewee')
  const [editor, setEditor] = useState(null)
  const [activePanel, setActivePanel] = useState(null) // null until someone picks a tab
  const [showResources, setShowResources] = useState(false)
  const [peers, setPeers] = useState([])
  const [toast, setToast] = useState(null) // { msg, key }
  const toastTimer = useRef(null)
  const [showCountdown, setShowCountdown] = useState(false)
  const [showTips, setShowTips] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [showFeatures, setShowFeatures] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const prevPeersLen = useRef(0)
  const [wbApi, setWbApi] = useState(null)
  const [whiteboardOpened, setWhiteboardOpened] = useState(false)
  const runBtnRef = useRef(null)

  const { pcts, containerRef, onDividerMouseDown } = useVerticalResize([45, 55])
  const { doc, awareness, yText, synced, joined, status: connStatus, wsServer } = useYjs(
    roomId, editor, MY_NAME, MY_COLOR, MY_ID
  )
  const sharedMap = doc ? doc.getMap('shared') : null
  const interviewerKey = `mockpad-interviewer-${roomId}`
  const { runCode, stopRun, isRunning } = useCodeRunner(synced ? language : null)

  // ── Rounds ──
  const { round, question, chosen, firstTab } = useRound({
    sharedMap, synced, interviewType, wanted: searchParams.get('round'),
  })
  const storyTab = round.tools.includes('stories') && myRole !== 'viewer'
  const pickedPanel = activePanel ?? firstTab
  const panel = pickedPanel === 'stories' && !storyTab ? 'code' : pickedPanel

  function saveCopy() {
    const session = buildSession({ doc, roomId, userId: MY_ID, role: myRole, round, question })
    return session ? saveSession(session) : 'empty'
  }

  // The room is gone from the server, but this page still holds its contents. Keep them.
  const leftRef = useRef(false)
  const leaveEndedRoom = useEffectEvent((notice, options) => {
    if (leftRef.current) return
    leftRef.current = true
    const session = doc && buildSession({ doc, roomId, userId: MY_ID, role: myRole, round, question })
    const problem = session && saveSession(session)
    if (session && !problem) clearDrafts(roomId)
    navigate('/', { ...options, state: { notice, savedCopy: Boolean(session) && !problem, unsaved: problem ? session : undefined } })
  })
  useEffect(() => { clearDrafts() }, [])

  useEffect(() => {
    function handleTerminated() {
      leaveEndedRoom('That room was closed.', { replace: true })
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
      if (LANGUAGES.includes(lang)) setLanguage(lang)
      if (out !== undefined) setOutput(asText(out))
      if (INTERVIEW_TYPES.includes(type)) setInterviewType(type)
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
      const myOldId = readText(interviewerKey)
      sharedMap.set('roles', withClaim(saved, MY_ID, present, myOldId))
    }
    sharedMap.observe(claim)
    claim()
    return () => sharedMap.unobserve(claim)
  }, [synced, sharedMap, awareness, interviewerKey])

  // Shared defaults after Yjs sync. The observer above copies them into state.
  useEffect(() => {
    if (!synced || !sharedMap || !yText) return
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
  }, [synced, sharedMap, yText, searchParams])

  function showToast(msg) {
    clearTimeout(toastTimer.current)
    setToast({ msg, key: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), 3100)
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

  // Redirect everyone when room is ended
  useEffect(() => {
    if (!sharedMap) return undefined
    function onMapChange(event) {
      if (!event.changes.keys.has('roomEnded')) return
      if (sharedMap.get('roomEnded')) leaveEndedRoom('The interview has ended and its room was deleted.')
    }
    sharedMap.observe(onMapChange)
    return () => sharedMap.unobserve(onMapChange)
  }, [sharedMap])

  // Show tips modal once per room per browser session
  useEffect(() => {
    if (!synced) return undefined
    const key = `mockpad-tips-${roomId}`
    if (!sessionStorage.getItem(key)) {
      const t = setTimeout(() => setShowTips(true), 800)
      return () => clearTimeout(t)
    }
  }, [roomId, synced])

  function handleMount(editorInstance, monaco) {
    setEditor(editorInstance)
    editorInstance.onDidPaste((e) => {
      const lines = e.range.endLineNumber - e.range.startLineNumber + 1
      sharedMap?.set('pasteEvent', { name: MY_NAME, lines, uid: MY_ID, t: Date.now() })
    })
    editorInstance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      runBtnRef.current?.click()
    })
  }

  async function handleEndRoom() {
    const httpBase = wsServer.replace('wss://', 'https://').replace('ws://', 'http://')
    try {
      await fetch(`${httpBase}/health`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(5000) })
    } catch {
      setConfirming(null)
      showToast('You are offline, so the interview is still open. Reconnect, then end it.')
      return
    }
    sharedMap?.set('roomEnded', true)
    await fetch(`${httpBase}/end-room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId }),
    }).catch(() => {})
  }

  function handleLanguageChange(lang) {
    setLanguage(lang)
    sharedMap?.set('language', lang)
  }

  function handleTypeChange(type) {
    setInterviewType(type)
    sharedMap?.set('interviewType', type)
  }

  function handleMyRoleChange(newRole) {
    const roles = sharedMap?.get('roles') ?? {}
    sharedMap?.set('roles', { ...roles, [MY_ID]: newRole })
  }

  function handleRoleSwap() {
    const roles = sharedMap?.get('roles') ?? {}
    const swapped = Object.fromEntries(
      Object.entries(roles).map(([id, role]) => [
        id,
        role === 'interviewer' ? 'interviewee' : role === 'interviewee' ? 'interviewer' : 'viewer',
      ])
    )
    sharedMap?.set('roles', swapped)
  }

  function handleOpenWhiteboard() {
    setWhiteboardOpened(true)
    setActivePanel('whiteboard')
  }

  // The summary exports the drawing from the mounted whiteboard.
  function handleOpenSummary() {
    setWhiteboardOpened(true)
    setShowSummary(true)
  }

  async function handleRun() {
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
    navigator.clipboard.writeText(url)
    setLinkCopied(true)
    setTimeout(() => setLinkCopied(false), 2000)
  }

  function handleDismissTips() {
    sessionStorage.setItem(`mockpad-tips-${roomId}`, '1')
    setShowTips(false)
  }

  function handleInsertCode(code) {
    if (!yText) return
    yText.doc.transact(() => {
      yText.delete(0, yText.length)
      yText.insert(0, code)
    })
    setActivePanel('code')
    setShowResources(false)
  }

  // Wait for the first sync — otherwise each browser looks like its own empty room
  if (!joined || !doc || !sharedMap) {
    const stuck = connStatus === 'disconnected'
    return (
      <div style={styles.connectingPage}>
        <div style={styles.connectingCard}>
          <div style={styles.connectingTitle}>MockPad</div>
          <div style={styles.connectingStatus}>
            {stuck ? 'Cannot reach the sync server' : 'Joining room…'}
          </div>
          <div style={styles.connectingRoomId}>{roomId}</div>
          <div style={styles.connectingHint}>
            {stuck
              ? 'The WebSocket server is unreachable. Until it is back, you are not in a shared room — refresh after it is restarted.'
              : 'Loading the shared document so you join the same room as everyone else.'}
          </div>
        </div>
      </div>
    )
  }

  const draft = getDraft(roomId, round.id)
  const unshared = myRole === 'interviewer' && hasContent(draft) && !sharedScorecards(sharedMap).some((card) => card.userId === MY_ID)

  const shownOutput = runnerLeft && connStatus === 'connected'
    ? 'This run was interrupted because the person running it left or reloaded. Run it again.'
    : output

  return (
    <div style={styles.container}>

      {/* Reconnection banner */}
      {connStatus === 'disconnected' && (
        <div style={styles.banner(connStatus)} className="conn-banner">
          ⚠ Disconnected — edits will sync when reconnected
        </div>
      )}
      {connStatus === 'connecting' && (
        <div style={styles.banner(connStatus)} className="conn-banner">
          Reconnecting — keep working, your edits will sync
        </div>
      )}

      {/* ── Row 1: room info ── */}
      <div style={styles.toolbar1}>
        <span style={styles.logo}>MockPad</span>

        <div style={styles.divider} />

        {/* Presence */}
        <div style={styles.presenceList}>
          {peers.map((p, i) => (
            <div key={p.name + i} className="peer-chip" style={styles.peerChip(p.isMe)}>
              <span style={{ ...styles.dot, background: p.color }} />
              <span style={styles.peerName} title={p.name}>{p.isMe ? 'You' : p.name}</span>
              <span style={styles.peerRole(p.role)}>{p.role}</span>
            </div>
          ))}
        </div>

        <div style={styles.spacer} />

        <select value={interviewType} onChange={(e) => handleTypeChange(e.target.value)} style={styles.select}>
          {INTERVIEW_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>

        <select value={language} onChange={(e) => handleLanguageChange(e.target.value)} style={styles.select}>
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>

        <Timer sharedMap={sharedMap} />
      </div>

      {/* ── Row 2: user actions ── */}
      <div style={styles.toolbar2} className="room-actions">
        <div style={styles.roleRow}>
          <span style={{ ...styles.dot, background: MY_COLOR }} />
          <span style={styles.nameLabel} title={MY_NAME}>{MY_NAME}</span>
          <select
            value={myRole}
            onChange={(e) => handleMyRoleChange(e.target.value)}
            style={styles.roleBadge(myRole)}
          >
            <option value="interviewer">interviewer</option>
            <option value="interviewee">interviewee</option>
            <option value="viewer">viewer</option>
          </select>
          <button onClick={handleRoleSwap} title="Swap interviewer ↔ interviewee" style={styles.swapBtn}>⇄</button>
        </div>

        <div style={styles.spacer} />

        <button onClick={() => setShowFeatures(true)} style={styles.iconBtn} title="Feature guide">
          ?
        </button>
        <button onClick={() => setShowResources(v => !v)} style={styles.iconBtn}>
          Resources
        </button>
        <button onClick={handleOpenSummary} style={styles.iconBtn}>
          Summary
        </button>
        <button onClick={handleCopyLink} style={styles.copyLinkBtn} title="Copy room link">
          {linkCopied ? 'Copied!' : 'Copy link'}
        </button>
        <button onClick={() => setConfirming('reset')} style={styles.iconBtn} title="Reset editor">
          Reset
        </button>
        {myRole === 'interviewer' && (
          <button onClick={() => setConfirming('end')} style={styles.endRoomBtn} title="End this interview and delete all data">
            End Interview
          </button>
        )}
        <button onClick={stopRun} disabled={!isRunning} style={styles.stopButton(isRunning)}>■ Stop</button>
        <button
          ref={runBtnRef}
          onClick={handleRun}
          disabled={isRunning}
          className={isRunning ? 'run-pulse' : ''}
          style={styles.runButton(isRunning)}
        >
          {isRunning ? 'Running…' : '▶ Run'}
        </button>
      </div>

      {/* Resizable main area */}
      <PanelGroup direction="horizontal" style={styles.main}>

        <Panel defaultSize={60} minSize={25}>
          <div style={styles.fill}>
            {/* Panel tab bar */}
            <div style={styles.panelTabs}>
              {/* Rounds: the behavioral tab */}
              {storyTab && (
                <button onClick={() => setActivePanel('stories')} style={styles.panelTab(panel === 'stories')}>
                  {myRole === 'interviewer' ? 'Probes' : 'My stories'}
                </button>
              )}
              <button onClick={() => setActivePanel('code')} style={styles.panelTab(panel === 'code')}>Code</button>
              <button onClick={handleOpenWhiteboard} style={styles.panelTab(panel === 'whiteboard')}>Whiteboard</button>
            </div>
            {storyTab && (
              <div className="rd-center" style={{ display: panel === 'stories' ? 'block' : 'none' }}>
                {myRole === 'interviewer' ? <Probes key={question?.id} question={question} /> : <StoryBank inRoom />}
              </div>
            )}
            {/* Editor — keep mounted so Monaco doesn't lose state */}
            <div style={{ ...styles.tabContent, display: panel === 'code' ? 'flex' : 'none' }}>
              <Editor language={language} onMount={handleMount} readOnly={myRole === 'viewer'} />
            </div>
            {/* Whiteboard: loaded when first opened, then kept mounted */}
            <div style={{ ...styles.tabContent, display: panel === 'whiteboard' ? 'flex' : 'none' }}>
              {(whiteboardOpened || panel === 'whiteboard') && (
                <ErrorBoundary fallback={<Loading text="The whiteboard could not be shown. Your code is safe. Reload to try again." />}>
                  <Suspense fallback={<Loading text="Loading whiteboard…" />}>
                    {round.tools.includes('shapes') && wbApi && myRole !== 'viewer' && <BoardShapes api={wbApi} />}
                    <Whiteboard doc={doc} awareness={awareness} userId={MY_ID} onApi={setWbApi} />
                  </Suspense>
                </ErrorBoundary>
              )}
            </div>
          </div>
        </Panel>

        <PanelResizeHandle style={styles.resizeHandleV} />

        <Panel defaultSize={40} minSize={20}>
          <div style={styles.rightPanel} ref={containerRef}>

            <div style={{ ...styles.section, height: `${pcts[0]}%` }}>
              <RoundBar round={round} chosen={chosen} onSave={saveCopy} />
              <QuestionPane sharedMap={sharedMap} yText={yText} myRole={myRole} output={shownOutput}>
                <pre style={styles.outputText}>{shownOutput || 'Hit Run to see output here'}</pre>
              </QuestionPane>
            </div>

            <div style={styles.dragHandle} onMouseDown={(e) => onDividerMouseDown(0, e)} />

            <div style={{ ...styles.section, height: `${pcts[1]}%` }}>
              <GuidePane
                sharedMap={sharedMap}
                myRole={myRole}
                interviewType={interviewType}
                round={round}
                roomId={roomId}
                userId={MY_ID}
                userName={MY_NAME}
              >
                <NotesPanel sharedMap={sharedMap} myRole={myRole} />
              </GuidePane>
            </div>

          </div>
        </Panel>

      </PanelGroup>

      {/* Paste toast */}
      {toast && (
        <div key={toast.key} className="toast" style={styles.toast}>
          📋 {toast.msg}
        </div>
      )}

      <ResourceDrawer
        open={showResources}
        onClose={() => setShowResources(false)}
        interviewType={interviewType}
        onInsertCode={handleInsertCode}
      />

      {confirming === 'end' && (
        <ConfirmDialog
          title="End this interview?"
          message={`${unshared ? 'You have not shared your scorecard, so the candidate will not get it. ' : ''}Everyone leaves and the room is deleted. Each person’s browser keeps the code, requirements and shared scorecards in its history. The whiteboard and notes are not kept, so open Summary first if you want them.`}
          confirmLabel="End interview"
          onConfirm={handleEndRoom}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming === 'reset' && (
        <ConfirmDialog
          title="Clear the editor?"
          message="This removes the code for everyone in the room."
          confirmLabel="Clear code"
          onConfirm={handleReset}
          onCancel={() => setConfirming(null)}
        />
      )}

      {showCountdown && (
        <CountdownOverlay onDone={() => setShowCountdown(false)} />
      )}

      {showTips && (
        <TipsModal
          interviewType={interviewType}
          onDismiss={handleDismissTips}
        />
      )}

      {showFeatures && (
        <FeaturesModal
          onClose={() => setShowFeatures(false)}
          onDemo={() => setShowFeatures(false)}
        />
      )}

      {showSummary && (
        <Suspense fallback={<Loading text="Loading summary…" style={styles.overlay} />}>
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

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    background: '#1e1e1e',
    color: '#d4d4d4',
    fontFamily: 'var(--font)',
    position: 'relative',
    overflow: 'hidden',
  },
  banner: (status) => ({
    background: status === 'connecting' ? '#4a3a00' : '#4a1a1a',
    color: status === 'connecting' ? '#ffd07a' : '#ff7a7a',
    padding: '6px 16px',
    fontSize: '13px',
    textAlign: 'center',
    flexShrink: 0,
  }),

  // ── Row 1: room info
  toolbar1: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 14px',
    background: '#2d2d2d',
    borderBottom: '1px solid #3a3a3a',
    flexShrink: 0,
    minHeight: '40px',
  },
  // ── Row 2: user actions
  toolbar2: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '5px 14px',
    background: '#252525',
    borderBottom: '1px solid #444',
    flexShrink: 0,
    minHeight: '38px',
  },

  logo: { fontWeight: 'bold', fontSize: '15px', color: '#e0e0e0', flexShrink: 0, letterSpacing: '0.02em' },
  divider: { width: '1px', height: '18px', background: '#444', flexShrink: 0 },
  spacer: { flex: 1 },

  select: {
    background: '#3c3c3c',
    color: '#d4d4d4',
    border: '1px solid #555',
    borderRadius: '4px',
    padding: '3px 7px',
    fontSize: '12px',
    flexShrink: 0,
  },

  presenceList: { display: 'flex', gap: '5px', flexWrap: 'nowrap', overflow: 'hidden' },
  peerChip: (isMe) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 7px',
    borderRadius: '20px',
    background: isMe ? '#363636' : '#2a2a2a',
    border: `1px solid ${isMe ? '#555' : '#383838'}`,
    fontSize: '11px',
    flexShrink: 0,
    transition: 'opacity 0.2s',
  }),
  dot: { width: '7px', height: '7px', borderRadius: '50%', display: 'inline-block', flexShrink: 0 },
  peerName: { color: '#ccc', fontFamily: 'var(--font)', fontSize: '11px', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  peerRole: (role) => ({
    fontSize: '10px',
    color: role === 'interviewer' ? '#7ab3f5' : role === 'interviewee' ? '#f57a7a' : '#666',
    fontWeight: 'bold',
  }),

  roleRow: { display: 'flex', alignItems: 'center', gap: '6px' },
  nameLabel: { fontSize: '12px', color: '#ccc', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  roleBadge: (role) => ({
    fontSize: '11px',
    padding: '2px 8px',
    borderRadius: '4px',
    border: 'none',
    cursor: 'pointer',
    background: role === 'interviewer' ? '#1a4a8a' : role === 'interviewee' ? '#4a1a1a' : '#2a2a2a',
    color: role === 'interviewer' ? '#7ab3f5' : role === 'interviewee' ? '#f57a7a' : '#888',
    fontWeight: 'bold',
    fontFamily: 'var(--font)',
    transition: 'background 0.25s, color 0.25s',
  }),
  swapBtn: {
    background: 'none', border: '1px solid #444', borderRadius: '4px',
    color: '#999', fontSize: '12px', padding: '2px 6px', cursor: 'pointer',
  },
  iconBtn: {
    background: 'none', border: '1px solid #444', borderRadius: '4px',
    color: '#999', fontSize: '12px', padding: '4px 10px', cursor: 'pointer',
    transition: 'border-color 0.15s, color 0.15s',
  },
  copyLinkBtn: {
    background: '#1a3a5c', border: '1px solid #4a8abf', borderRadius: '4px',
    color: '#7ab3f5', fontSize: '12px', padding: '4px 10px', cursor: 'pointer',
    fontWeight: 'bold', transition: 'background 0.15s',
  },
  endRoomBtn: {
    background: '#3a1a1a', border: '1px solid #8b2020', borderRadius: '4px',
    color: '#ff6b6b', fontSize: '12px', padding: '4px 10px', cursor: 'pointer',
    fontWeight: 'bold', transition: 'background 0.15s',
  },
  runButton: (running) => ({
    background: running ? '#0a5a0a' : '#0e7a0e',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    padding: '5px 16px',
    minWidth: '104px',
    fontSize: '13px',
    cursor: running ? 'default' : 'pointer',
    fontWeight: 'bold',
    transition: 'background 0.2s',
  }),

  stopButton: (running) => ({
    background: '#3a1a1a', border: '1px solid #8b2020', borderRadius: '4px',
    color: '#ff6b6b', fontSize: '13px', padding: '4px 14px', fontWeight: 'bold',
    cursor: running ? 'pointer' : 'default', opacity: running ? 1 : 0.4,
  }),

  overlay: { position: 'fixed', inset: 0, zIndex: 7500, background: 'rgba(0,0,0,0.75)', color: '#fff' },

  main: { flex: 1, overflow: 'hidden' },
  fill: { height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  resizeHandleV: {
    width: '4px', background: '#2a2a2a', cursor: 'col-resize', flexShrink: 0,
    borderLeft: '1px solid #444', borderRight: '1px solid #444',
  },
  rightPanel: {
    height: '100%', display: 'flex', flexDirection: 'column',
    borderLeft: '1px solid #444', overflow: 'hidden',
  },
  section: { display: 'flex', flexDirection: 'column', overflow: 'hidden', flexShrink: 0 },
  dragHandle: {
    height: '5px', background: '#333', cursor: 'row-resize', flexShrink: 0,
    borderTop: '1px solid #444', borderBottom: '1px solid #444',
  },
  outputText: {
    flex: 1, padding: '10px 12px', margin: 0,
    fontSize: '12px', color: '#d4d4d4', overflow: 'auto', whiteSpace: 'pre-wrap',
  },

  toast: {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    background: '#2d2d2d',
    border: '1px solid #555',
    borderRadius: '8px',
    padding: '10px 16px',
    fontSize: '13px',
    color: '#d4d4d4',
    boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
    zIndex: 9999,
    pointerEvents: 'none',
  },
  panelTabs: {
    display: 'flex',
    background: '#252525',
    borderBottom: '1px solid #3a3a3a',
    flexShrink: 0,
  },
  panelTab: (active) => ({
    padding: '6px 16px',
    background: active ? '#1e1e1e' : 'none',
    border: 'none',
    borderBottom: active ? '2px solid #569cd6' : '2px solid transparent',
    color: active ? '#d4d4d4' : '#999',
    fontSize: '12px',
    cursor: 'pointer',
    fontFamily: 'var(--font)',
    transition: 'color 0.15s',
    marginBottom: '-1px',
  }),
  tabContent: {
    flex: 1,
    flexDirection: 'column',
    overflow: 'hidden',
  },
  connectingPage: {
    height: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#1e1e1e',
    fontFamily: 'var(--font)',
  },
  connectingCard: {
    background: '#2d2d2d',
    border: '1px solid #444',
    borderRadius: '12px',
    padding: '36px 40px',
    maxWidth: '420px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  connectingTitle: { color: '#fff', fontSize: '28px', fontWeight: 'bold', margin: 0 },
  connectingStatus: { color: '#d4d4d4', fontSize: '15px' },
  connectingRoomId: {
    color: '#7ab3f5', fontSize: '12px', wordBreak: 'break-all',
    background: '#1e1e1e', border: '1px solid #444', borderRadius: '6px', padding: '8px 10px',
  },
  connectingHint: { color: '#888', fontSize: '13px', lineHeight: 1.5 },
}


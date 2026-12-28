import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CaptureUpdateAction, Excalidraw } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import '../styles/whiteboard.css'
import { asColor, asText } from '../utils/sharedValues'
import { mergeElements, throttle, writeElements } from '../utils/whiteboardSync'

const ELEMENT_SYNC_MS = 150
const POINTER_SYNC_MS = 50

const SYSTEM_DESIGN_DEFAULTS = {
  viewBackgroundColor: '#161616',   // --surface, which the canvas cannot read
  gridSize: 20,                     // dot grid for alignment
  currentItemRoughness: 0,          // smooth edges, not hand-drawn
  currentItemStrokeWidth: 2,
  currentItemStrokeStyle: 'solid',
  currentItemStrokeColor: '#e2e2e2',
  currentItemBackgroundColor: 'transparent',
  currentItemFontFamily: 2,         // Helvetica — clean, not sketchy
  currentItemFontSize: 16,
  currentItemTextAlign: 'center',
}

// Images were never sent to the room, so only the person adding one could see it.
const UI_OPTIONS = { tools: { image: false } }

export default function Whiteboard({ doc, awareness, onApi }) {
  const apiRef          = useRef(null)
  const cursorButtonRef = useRef('up')
  const elementMap      = doc.getMap('whiteboardElements')

  const pushElements = useMemo(
    () => throttle((elements) => writeElements(elementMap, elements), ELEMENT_SYNC_MS),
    [elementMap],
  )
  const pushPointer = useMemo(
    () => throttle((pointer) => awareness.setLocalStateField('wbPointer', pointer), POINTER_SYNC_MS),
    [awareness],
  )

  const pullElements = useCallback(() => {
    const api = apiRef.current
    if (!api) return
    const elements = mergeElements(elementMap, api.getSceneElementsIncludingDeleted(), api.getAppState())
    // NEVER keeps other people's work out of this person's undo history
    if (elements) api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER })
  }, [elementMap])

  const onApiReady = useCallback((api) => {
    apiRef.current = api
    onApi?.(api)
    // updateScene appState overrides any localStorage-cached state
    api.updateScene({ appState: SYSTEM_DESIGN_DEFAULTS })
  }, [onApi])

  // Rooms opened before elements were stored one by one hold the drawing as one string
  useEffect(() => {
    const raw = doc.getMap('whiteboard').get('elements')
    if (!raw || elementMap.size > 0) return
    try { writeElements(elementMap, JSON.parse(raw)) } catch { /* ignore a malformed snapshot */ }
    pullElements()
  }, [doc, elementMap, pullElements])

  // ── Yjs → Excalidraw (remote changes only) ────────────
  useEffect(() => {
    function onElementsChange(event) {
      if (event.transaction.local) return
      pullElements()
      // Writes back anything an older concurrent update replaced
      if (apiRef.current) pushElements(apiRef.current.getSceneElementsIncludingDeleted())
    }
    elementMap.observe(onElementsChange)
    return () => elementMap.unobserve(onElementsChange)
  }, [elementMap, pullElements, pushElements])

  // A layout effect, because useYjs closes the connection in a passive effect cleanup
  // and, when the tab closes, in a listener that the capture phase runs ahead of.
  useLayoutEffect(() => {
    function flush() {
      pushElements.flush()
      pushPointer.flush()
    }
    window.addEventListener('pagehide', flush, { capture: true })
    return () => {
      window.removeEventListener('pagehide', flush, { capture: true })
      flush()
    }
  }, [pushElements, pushPointer])

  // ── awareness → Excalidraw collaborator cursors ───────
  useEffect(() => {
    function onAwarenessChange() {
      const api = apiRef.current
      if (!api) return
      const collaborators = new Map()
      awareness.getStates().forEach((state, clientID) => {
        if (clientID === doc.clientID) return
        const user    = state.user
        const pointer = state.wbPointer
        if (!user) return
        collaborators.set(user.userId ?? String(clientID), {
          pointer,  // none until they first move over the board
          username: asText(user.name, 'User'),
          color:    { background: asColor(user.color), stroke: asColor(user.color) },
          isCurrentUser: false,
        })
      })
      api.updateScene({ collaborators })
    }
    awareness.on('change', onAwarenessChange)
    return () => awareness.off('change', onAwarenessChange)
  }, [awareness, doc])

  // ── Excalidraw → Yjs ──────────────────────────────────
  // Excalidraw empties the scene while it initialises, so the shared drawing is merged
  // here too. An element missing from the scene never counts as deleted.
  const handleChange = useCallback((elements, appState) => {
    pullElements()
    pushElements(elements)
    // A finished stroke goes out at once: useYjs disconnects before anything here can
    // run when the tab closes, so a change still waiting then would be lost.
    if (cursorButtonRef.current === 'down' && appState.cursorButton === 'up') pushElements.flush()
    cursorButtonRef.current = appState.cursorButton
  }, [pullElements, pushElements])

  const handlePointerUpdate = useCallback(({ pointer }) => pushPointer(pointer), [pushPointer])

  return (
    <div style={{ height: '100%', width: '100%', minHeight: 0 }}>
      <Excalidraw
        excalidrawAPI={onApiReady}
        onChange={handleChange}
        onPointerUpdate={handlePointerUpdate}
        theme="dark"
        UIOptions={UI_OPTIONS}
        initialData={{ appState: SYSTEM_DESIGN_DEFAULTS }}
      />
    </div>
  )
}

import { useEffect, useState } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { MonacoBinding } from 'y-monaco'
import { WS_SERVER } from '../utils/server'
import { clearBackup, readBackup, writeBackup } from '../utils/roomBackup'
import { asColor, asText } from '../utils/sharedValues'
import { trackCount, trackTiming } from '../utils/telemetry'
import { throttle } from '../utils/whiteboardSync'

const BACKUP_EVERY_MS = 1000

class CustomWebSocket extends WebSocket {
  constructor(url, protocols) {
    super(url, protocols)
    this.addEventListener('close', (e) => {
      if (e.code === 4000) {
        window.dispatchEvent(new CustomEvent('mockpad-room-terminated'))
      }
      if (e.code === 1009) window.dispatchEvent(new CustomEvent('mockpad-change-too-large'))
    })
  }
}

// y-monaco creates decoration elements with class names like yRemoteSelection-{clientID}
// but never injects the actual CSS — we have to do it ourselves.
function injectCursorStyles(awareness, doc) {
  function update() {
    const rules = []
    awareness.getStates().forEach((state, clientID) => {
      if (clientID === doc.clientID) return
      // Another browser sent these, so neither may be able to end the rule it is put in.
      const color = asColor(state.user?.color)
      const name = asText(state.user?.name, 'Anonymous')
      rules.push(`.yRemoteSelection-${clientID} { background-color: ${color}40; }`)
      rules.push(`.yRemoteSelectionHead-${clientID} { position: absolute; border-left: 2px solid ${color}; height: 100%; box-sizing: border-box; }`)
      // Use only first name — color already identifies the user
      const shortName = CSS.escape(name.split(' ')[0])
      rules.push(`.yRemoteSelectionHead-${clientID}::after { content: '${shortName}'; position: absolute; top: -18px; left: -1px; background: ${color}; color: #000; font-size: 11px; font-family: var(--font); padding: 1px 5px; border-radius: 3px; white-space: nowrap; pointer-events: none; }`)
    })
    let el = document.getElementById('yjs-cursor-styles')
    if (!el) {
      el = document.createElement('style')
      el.id = 'yjs-cursor-styles'
      document.head.appendChild(el)
    }
    el.textContent = rules.join('\n')
  }

  awareness.on('change', update)
  update()
  return () => awareness.off('change', update)
}

export function useYjs(roomId, editor, username, color, userId) {
  const [conn, setConn] = useState(null) // { doc, provider }
  const [synced, setSynced] = useState(false)
  const [joined, setJoined] = useState(false) // stays true through a dropped connection
  const [status, setStatus] = useState('connecting')

  // Create / recreate the Yjs connection whenever the room changes
  useEffect(() => {
    if (!roomId) return undefined

    const startedAt = performance.now()
    let firstSync = true
    const doc = new Y.Doc()
    // Lets the server refuse a page that was in this room before it was ended, such as one
    // brought back with the Back button, which would restore the deleted contents.
    // A length of time, because the two clocks can differ.
    const params = {}
    let joinedAt = null
    function setJoinedAt(at) {
      joinedAt = at
      Object.defineProperty(params, 'joinedMsAgo', { enumerable: true, get: () => String(Date.now() - at) })
    }
    const backup = readBackup(roomId)
    if (backup) {
      try {
        Y.applyUpdate(doc, backup.update)
        setJoinedAt(backup.joinedAt)
      } catch { clearBackup(roomId) }
    }
    // disableBc: tabs of one browser would otherwise swap contents directly, before the
    // server has had the chance to refuse a tab that still holds an ended room.
    const provider = new WebsocketProvider(WS_SERVER, roomId, doc, { WebSocketPolyfill: CustomWebSocket, params, disableBc: true })
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the connection is an external resource owned by this effect
    setConn({ doc, provider })

    let stopped = false // for good: the room was ended, or refused what this page sent
    const saveBackup = () => {
      if (joinedAt && !stopped) writeBackup(roomId, doc, joinedAt)
    }
    const backUpSoon = throttle(saveBackup, BACKUP_EVERY_MS)
    const onTerminated = () => {
      stopped = true
      unsent = false
      clearBackup(roomId)
      provider.shouldConnect = false
      try { provider.disconnect() } catch { /* ignore */ }
    }
    window.addEventListener('mockpad-room-terminated', onTerminated)

    // Trying again would send the same change and be refused again, for ever.
    const onTooLarge = () => {
      stopped = true
      clearBackup(roomId)
      provider.shouldConnect = false
      setStatus('too-large')
    }
    window.addEventListener('mockpad-change-too-large', onTooLarge)

    // Edits made without a connection live only in this page until it reconnects.
    let unsent = false
    const onUpdate = (_update, origin) => {
      if (origin !== provider && !provider.wsconnected) unsent = true
      backUpSoon()
    }
    doc.on('update', onUpdate)

    const onStatus = ({ status: next }) => { if (!stopped) setStatus(next) }
    const onSync = (isSynced) => {
      if (isSynced && firstSync) {
        firstSync = false
        if (!joinedAt) setJoinedAt(Date.now())
        trackTiming('room_sync', performance.now() - startedAt)
      }
      setSynced(!!isSynced)
      if (isSynced) {
        unsent = false
        setJoined(true)
      }
    }

    provider.on('status', onStatus)
    provider.on('sync', onSync)
    if (provider.synced) onSync(true)

    const stuckTimer = setTimeout(() => {
      if (provider.synced) return
      trackCount('room_sync_timeout')
      setStatus('disconnected')
    }, 8000)

    // Not on beforeunload: that also fires for links that leave the page open.
    const onPageHide = () => {
      saveBackup()
      provider.shouldConnect = false
      try { provider.disconnect() } catch { /* ignore */ }
    }
    // The browser can bring this same page back when someone presses Back.
    const onPageShow = ({ persisted }) => {
      if (persisted && !stopped) provider.connect()
    }
    const onBeforeUnload = (event) => {
      if (unsent) event.preventDefault() // the browser asks before leaving
    }
    // Otherwise it takes about 30 seconds of silence to notice.
    const onOffline = () => {
      if (!stopped) provider.disconnect()
    }
    const onOnline = () => {
      if (!stopped) provider.connect()
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('beforeunload', onBeforeUnload)

    return () => {
      clearTimeout(stuckTimer)
      backUpSoon.flush()
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('mockpad-change-too-large', onTooLarge)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('beforeunload', onBeforeUnload)
      doc.off('update', onUpdate)
      window.removeEventListener('mockpad-room-terminated', onTerminated)
      provider.off('status', onStatus)
      provider.off('sync', onSync)
      provider.shouldConnect = false
      try { provider.disconnect() } catch { /* ignore */ }
      provider.destroy()
      doc.destroy()
      setConn(null)
      setSynced(false)
      setJoined(false)
      setStatus('connecting')
    }
  }, [roomId])

  // Keep awareness user info up to date
  useEffect(() => {
    if (!conn) return
    conn.provider.awareness.setLocalStateField('user', { name: username, color, userId })
  }, [conn, username, color, userId])

  // Bind Monaco once both the editor and the room connection exist
  useEffect(() => {
    if (!conn || !editor) return undefined
    const { doc, provider } = conn
    const yText = doc.getText('monaco')
    const model = editor.getModel()
    if (!model) return undefined

    const binding = new MonacoBinding(yText, model, new Set([editor]), provider.awareness)
    const cleanup = injectCursorStyles(provider.awareness, doc)

    return () => {
      binding.destroy()
      cleanup()
    }
  }, [conn, editor])

  return {
    doc: conn?.doc ?? null,
    provider: conn?.provider ?? null,
    awareness: conn?.provider.awareness ?? null,
    yText: conn ? conn.doc.getText('monaco') : null,
    synced,
    joined,
    status,
    wsServer: WS_SERVER,
  }
}

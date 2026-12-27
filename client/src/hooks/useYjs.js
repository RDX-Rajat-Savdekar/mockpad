import { useEffect, useState } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { MonacoBinding } from 'y-monaco'
import { WS_SERVER } from '../utils/server'
import { trackCount, trackTiming } from '../utils/telemetry'

class CustomWebSocket extends WebSocket {
  constructor(url, protocols) {
    super(url, protocols)
    this.addEventListener('close', (e) => {
      if (e.code === 4000) {
        window.dispatchEvent(new CustomEvent('mockpad-room-terminated'))
      }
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
      const sent = String(state.user?.color)
      const color = /^#[0-9a-f]{6}$/i.test(sent) ? sent : '#888888'
      const name = String(state.user?.name ?? 'Anonymous')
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
    const provider = new WebsocketProvider(WS_SERVER, roomId, doc, {
      WebSocketPolyfill: CustomWebSocket
    })
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the connection is an external resource owned by this effect
    setConn({ doc, provider })

    const onTerminated = () => {
      provider.shouldConnect = false
      try { provider.disconnect() } catch { /* ignore */ }
    }
    window.addEventListener('mockpad-room-terminated', onTerminated)

    const onStatus = ({ status: next }) => setStatus(next)
    const onSync = (isSynced) => {
      if (isSynced && firstSync) {
        firstSync = false
        trackTiming('room_sync', performance.now() - startedAt)
      }
      setSynced(!!isSynced)
      if (isSynced) setJoined(true)
    }

    provider.on('status', onStatus)
    provider.on('sync', onSync)
    if (provider.synced) onSync(true)

    const stuckTimer = setTimeout(() => {
      if (provider.synced) return
      trackCount('room_sync_timeout')
      setStatus('disconnected')
    }, 8000)

    // Stop reconnect storms when the tab is closing / backgrounded for good
    const hardDisconnect = () => {
      provider.shouldConnect = false
      try { provider.disconnect() } catch { /* ignore */ }
    }
    window.addEventListener('pagehide', hardDisconnect)
    window.addEventListener('beforeunload', hardDisconnect)

    return () => {
      clearTimeout(stuckTimer)
      window.removeEventListener('pagehide', hardDisconnect)
      window.removeEventListener('beforeunload', hardDisconnect)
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

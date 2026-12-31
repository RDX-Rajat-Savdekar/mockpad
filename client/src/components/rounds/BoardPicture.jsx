import { useEffect, useState } from 'react'

// The whiteboard of a saved session. Excalidraw is large, so it loads only when asked for.
export default function BoardPicture({ board }) {
  const [wanted, setWanted] = useState(false)
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!wanted) return undefined
    let made
    let closed = false
    import('@excalidraw/excalidraw')
      .then(({ exportToSvg }) => exportToSvg({
        elements: board,
        appState: { exportBackground: true, exportWithDarkMode: false, viewBackgroundColor: '#161616' },
        files: null,
      }))
      .then((svg) => {
        if (closed) return
        made = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
        setUrl(made)
      })
      .catch(() => setFailed(true))
    return () => {
      closed = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [wanted, board])

  if (failed) return <p role="alert">The whiteboard could not be drawn. Reload the page to try again.</p>
  if (!wanted) return <button className="rd-btn" onClick={() => setWanted(true)}>Show whiteboard</button>
  if (!url) return <p role="status">Drawing the whiteboard…</p>
  return (
    <>
      <img className="board-picture" src={url} alt="Whiteboard at the end of the session" />
      <p><a href={url} download="mockpad-whiteboard.svg">Download whiteboard</a></p>
    </>
  )
}

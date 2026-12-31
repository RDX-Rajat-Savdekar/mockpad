function connectionWords(status, synced) {
  if (status === 'disconnected') return 'Disconnected'
  if (status === 'too-large') return 'Not sharing'
  if (status === 'connecting') return 'Reconnecting…'
  return synced ? 'Connected' : 'Syncing…'
}

export default function StatusBar({ status, synced, round, chosen, onOpenPalette, paletteShortcut }) {
  return (
    <footer className="status-bar">
      <span role="status" className="status-connection" data-status={status}>
        <span className="status-light" />{connectionWords(status, synced)}
      </span>
      <span className="status-round" title={`Round: ${round.label}`}>
        {round.label}
        {/* The length and the AI rule are only stated when someone chose this round. */}
        {chosen && <span> · {round.minutes} min · {round.ai ? 'AI allowed' : 'No AI'}</span>}
      </span>
      <div className="grow" />
      <button className="status-button" onClick={onOpenPalette} title={`Search every command (${paletteShortcut})`}>
        Commands <kbd aria-hidden="true">{paletteShortcut}</kbd>
      </button>
    </footer>
  )
}

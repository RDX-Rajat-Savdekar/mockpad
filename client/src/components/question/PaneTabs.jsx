export default function PaneTabs({ tabs, active, onSelect, children }) {
  return (
    <div style={styles.bar}>
      {tabs.map((tab) => (
        <button key={tab} onClick={() => onSelect(tab)} aria-pressed={active === tab} style={styles.tab(active === tab)}>
          {tab}
        </button>
      ))}
      <div style={{ flex: 1 }} />
      {children}
    </div>
  )
}

const styles = {
  bar: {
    display: 'flex', alignItems: 'center', padding: '0 6px', flexShrink: 0,
    background: '#2d2d2d', borderBottom: '1px solid #444',
  },
  tab: (active) => ({
    padding: '6px 10px', marginBottom: '-1px', cursor: 'pointer',
    background: active ? '#1e1e1e' : 'none', color: active ? '#d4d4d4' : '#aaa',
    border: 'none', borderBottom: `2px solid ${active ? '#569cd6' : 'transparent'}`,
    fontSize: '12px', fontFamily: 'var(--font)',
  }),
}

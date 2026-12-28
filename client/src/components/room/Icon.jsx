// One set of 16px line icons for the room. Every use sits beside or inside a named control.
const PATHS = {
  question: <><path d="M4 1.8h5.2L12.5 5v9.2H4z" /><path d="M9 2v3.2h3.3M6 8h4.5M6 10.8h4.5" /></>,
  guide: <><circle cx="8" cy="8" r="6.2" /><path d="m10.8 5.2-1.7 3.9-3.9 1.7 1.7-3.9z" /></>,
  scorecard: <><path d="M3 2.2h10v11.6H3z" /><path d="m5.2 6 1 1 1.8-2M10 6h1M5.2 10.4l1 1 1.8-2M10 10.4h1" /></>,
  assistant: <><path d="M7 2.6 8.3 6.2 12 7.5 8.3 8.8 7 12.4 5.7 8.8 2 7.5l3.7-1.3z" /><path d="M12.4 10.6v3.2M10.8 12.2H14M12.6 2v2.4M11.4 3.2h2.4" /></>,
  more: <path d="M3.5 8h.1M8 8h.1M12.5 8h.1" strokeWidth="2.2" />,
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  requirements: <path d="M2.4 3.8h.1M2.4 8h.1M2.4 12.2h.1M5.4 3.8h8.2M5.4 8h8.2M5.4 12.2h8.2" />,
  feedback: <><path d="M2 2.8h12v8.4H7.6L4.8 14v-2.8H2z" /><path d="M5 5.8h6M5 8.3h4" /></>,
  notes: <path d="M10.8 2.4 13.6 5.2 5.6 13.2 2.3 13.7 2.8 10.4zM9 4.2 11.8 7" />,
  resources: <path d="M8 3.8C6.6 2.7 4.5 2.4 2 2.5v10c2.5-.1 4.6.2 6 1.3 1.4-1.1 3.5-1.4 6-1.3v-10c-2.5-.1-4.6.2-6 1.3zm0 0v10" />,
  play: <path d="M4.5 2.8 12.5 8l-8 5.2z" fill="currentColor" />,
  stop: <path d="M4 4h8v8H4z" fill="currentColor" />,
  pause: <path d="M5.3 3.2v9.6M10.7 3.2v9.6" strokeWidth="2" />,
  reset: <path d="M3.2 6.2A5.3 5.3 0 1 1 2.8 9M3 2.6v3.7h3.7" />,
  down: <path d="m3.8 6 4.2 4.2L12.2 6" />,
  up: <path d="m3.8 10 4.2-4.2L12.2 10" />,
  link: <path d="M6.7 9.3a2.7 2.7 0 0 0 3.8 0l2.4-2.4a2.7 2.7 0 0 0-3.8-3.8l-.9.9M9.3 6.7a2.7 2.7 0 0 0-3.8 0L3.1 9.1a2.7 2.7 0 0 0 3.8 3.8l.9-.9" />,
}

export default function Icon({ name, size = 16 }) {
  if (name === 'assistant') {
    return (
      <img
        src="/assistant-avatar.jpg"
        width={size + 2}
        height={size + 2}
        alt=""
        aria-hidden="true"
        className="icon"
        style={{ borderRadius: '50%', objectFit: 'cover' }}
      />
    )
  }
  return (
    <svg
      width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="icon"
      fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  )
}

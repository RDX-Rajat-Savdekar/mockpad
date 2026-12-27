// One set of 16px line icons for the room. Every use sits beside or inside a named control.
const PATHS = {
  question: <><path d="M4 1.8h5.2L12.5 5v9.2H4z" /><path d="M9 2v3.2h3.3M6 8h4.5M6 10.8h4.5" /></>,
  guide: <><circle cx="8" cy="8" r="6.2" /><path d="m10.8 5.2-1.7 3.9-3.9 1.7 1.7-3.9z" /></>,
  scorecard: <><path d="M3 2.2h10v11.6H3z" /><path d="m5.2 6 1 1 1.8-2M10 6h1M5.2 10.4l1 1 1.8-2M10 10.4h1" /></>,
  requirements: <path d="M2.4 3.8h.1M2.4 8h.1M2.4 12.2h.1M5.4 3.8h8.2M5.4 8h8.2M5.4 12.2h8.2" />,
  feedback: <><path d="M2 2.8h12v8.4H7.6L4.8 14v-2.8H2z" /><path d="M5 5.8h6M5 8.3h4" /></>,
  notes: <path d="M10.8 2.4 13.6 5.2 5.6 13.2 2.3 13.7 2.8 10.4zM9 4.2 11.8 7" />,
  resources: <path d="M8 3.8C6.6 2.7 4.5 2.4 2 2.5v10c2.5-.1 4.6.2 6 1.3 1.4-1.1 3.5-1.4 6-1.3v-10c-2.5-.1-4.6.2-6 1.3zm0 0v10" />,
  summary: <path d="M8 1.8v8M4.8 6.8 8 10l3.2-3.2M2.2 11v3h11.6v-3" />,
  help: <><circle cx="8" cy="8" r="6.2" /><path d="M6.2 6.3c.1-2.3 3.7-2.2 3.6 0C9.7 7.6 8 7.7 8 9.2M8 11.2v.6" /></>,
  play: <path d="M4.5 2.8 12.5 8l-8 5.2z" fill="currentColor" />,
  stop: <path d="M4 4h8v8H4z" fill="currentColor" />,
  pause: <path d="M5.3 3.2v9.6M10.7 3.2v9.6" strokeWidth="2" />,
  reset: <path d="M3.2 6.2A5.3 5.3 0 1 1 2.8 9M3 2.6v3.7h3.7" />,
  down: <path d="m3.8 6 4.2 4.2L12.2 6" />,
  up: <path d="m3.8 10 4.2-4.2L12.2 10" />,
  swap: <path d="M2.2 5.3h11M10.3 2.4l2.9 2.9-2.9 2.9M13.8 10.8h-11M5.7 7.9l-2.9 2.9 2.9 2.9" />,
  link: <path d="M6.7 9.3a2.7 2.7 0 0 0 3.8 0l2.4-2.4a2.7 2.7 0 0 0-3.8-3.8l-.9.9M9.3 6.7a2.7 2.7 0 0 0-3.8 0L3.1 9.1a2.7 2.7 0 0 0 3.8 3.8l.9-.9" />,
  code: <path d="M5.5 4 1.8 8l3.7 4M10.5 4l3.7 4-3.7 4" />,
  board: <><path d="M2 2.8h12v8.4H2zM5.5 14 8 11.4 10.5 14" /><path d="M5 8.4 7 6l1.6 1.4L11 5.2" /></>,
  search: <><circle cx="7" cy="7" r="4.5" /><path d="m10.4 10.4 3.4 3.4" /></>,
  people: <><circle cx="6" cy="5.2" r="2.4" /><path d="M1.8 13.2c0-5 8.4-5 8.4 0M10.4 3a2.4 2.4 0 0 1 0 4.5M12 9.6c1.4.5 2.2 1.8 2.2 3.6" /></>,
}

export default function Icon({ name, size = 16 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="icon"
      fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  )
}

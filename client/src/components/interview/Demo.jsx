import { useEffect, useMemo, useRef, useState } from 'react'

const MAX_HEIGHT = 520
const COLOURS = {
  screen: '--text:#d6d6d6;--muted:#a3a3a3;--box:#101010;--back:#1f1f1f;--line:#555;--accent:#c9a0dc;--good:#8fd88f;--bad:#ff8a8a;color-scheme:dark',
  paper: '--text:#24212a;--muted:#5f5a68;--box:#f5f3f7;--back:#fff;--line:#b9b4c2;--accent:#8a55a3;--good:#2f7d4a;--bad:#b3261e;color-scheme:light',
}

// Nothing may be loaded or sent from inside, so the page can only show what it was given.
const POLICY = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">`

const page = (html, look) => `<!doctype html><html lang="en"><head>${POLICY}
<style>:root{${COLOURS[look]}}*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}body{margin:0;padding:12px;background:var(--back);color:var(--text);font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
button,input,select{font:inherit}button{padding:5px 12px;border:1px solid var(--line);border-radius:10px;background:var(--box);color:var(--text);cursor:pointer}input[type=range]{accent-color:var(--accent)}svg{max-width:100%}</style>
<script>addEventListener('load',()=>new ResizeObserver(()=>parent.postMessage({height:document.documentElement.scrollHeight},'*')).observe(document.body))</script>
</head><body>${html}</body></html>`

// A page can still send itself to another address, and only the page around it can forbid
// that. So there is one more page in between, whose policy allows no address at all.
const wrapped = (html, look, title) => `<!doctype html><html lang="en"><head>${POLICY}
<style>body{margin:0}iframe{display:block;width:100%;height:100vh;border:0}</style>
<script>addEventListener('message',({source,data})=>{if(source===frames[0])parent.postMessage({height:Number(data?.height)},'*')})</script>
</head><body><iframe sandbox="allow-scripts" title="${escaped(title)}" srcdoc="${escaped(page(html, look))}"></iframe></body></html>`
const escaped = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

// A small working page the AI wrote. The sandbox gives it an origin of its own: it cannot
// reach MockPad, its storage or the person's session, open windows, or send forms.
export default function Demo({ html, title, look }) {
  const ref = useRef(null)
  const [height, setHeight] = useState(220)
  const source = useMemo(() => wrapped(html, look, title), [html, look, title])

  useEffect(() => {
    function receive({ source: from, data }) {
      if (from !== ref.current?.contentWindow || !Number.isFinite(data?.height)) return
      setHeight(Math.min(MAX_HEIGHT, Math.max(80, Math.ceil(data.height))))
    }
    addEventListener('message', receive)
    return () => removeEventListener('message', receive)
  }, [])

  return <iframe ref={ref} className="iv-demo" title={title} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={source} style={{ height: height + 2 }} />
}

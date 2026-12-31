import { useEffect, useState } from 'react'
import { DIAGRAM } from '../../utils/diagramLook'
import { describeDiagram, mermaidText } from '../../utils/mermaidText'

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'

const settings = ({ box, line, text, back }) => ({
  startOnLoad: false,
  securityLevel: 'strict',
  suppressErrorRendering: true,
  theme: 'base',
  fontFamily: FONT,
  htmlLabels: false, // plain SVG text prints the same everywhere
  themeCSS: `.edgeLabel rect { fill: ${back}; opacity: 1 } .edgeLabel text { fill: ${text} }`,
  flowchart: { htmlLabels: false, curve: DIAGRAM.curve, nodeSpacing: 34, rankSpacing: DIAGRAM.gap, padding: 14, useMaxWidth: true },
  sequence: { mirrorActors: false, useMaxWidth: true, wrap: false },
  themeVariables: {
    fontFamily: FONT, fontSize: `${DIAGRAM.size}px`, background: back, primaryColor: box, mainBkg: box, primaryBorderColor: line, nodeBorder: line, primaryTextColor: text,
    textColor: text, lineColor: line, edgeLabelBackground: back, actorBkg: box, actorBorder: line, actorTextColor: text, signalColor: line, signalTextColor: text,
  },
})

const styles = ({ now, nowLine, gap, gapLine }) => `
classDef now fill:${now},stroke:${nowLine},stroke-width:2px
classDef unknown fill:${gap},stroke:${gapLine},stroke-dasharray:5 4`

// Mermaid has one set of settings for the whole page, so diagrams are drawn one by one.
let queue = Promise.resolve()
let count = 0
function render(diagram, look, wide) {
  const job = queue.then(async () => {
    const { default: mermaid } = await import('mermaid') // large, so only once there is something to draw
    mermaid.initialize(settings(DIAGRAM[look]))
    const text = mermaidText(diagram, { wide }) + (diagram.layout === 'sequence' ? '' : styles(DIAGRAM[look]))
    return (await mermaid.render(`diagram-${count += 1}`, text)).svg
  })
  queue = job.catch(() => {})
  return job
}

// look: 'screen' or 'paper'. While a newer picture is being made, the earlier one stays.
export default function Diagram({ diagram, look = 'screen', wide = false }) {
  const [drawn, setDrawn] = useState(null) // { svg } or { failed }
  useEffect(() => {
    let current = true
    render(diagram, look, wide).then((svg) => current && setDrawn({ svg }), () => current && setDrawn({ failed: true }))
    return () => { current = false }
  }, [diagram, look, wide])

  if (drawn?.failed) {
    return <ol className="iv-diagram-words">{diagram.nodes.map(({ id, label, detail }) => <li key={id}><b>{label}</b> {detail}</li>)}</ol>
  }
  // Mermaid made this SVG from text in which everything a person said is escaped.
  return (
    <div className="iv-diagram" data-layout={diagram.layout} role="img" aria-label={describeDiagram(diagram)} aria-busy={!drawn} dangerouslySetInnerHTML={{ __html: drawn?.svg ?? '' }} />
  )
}

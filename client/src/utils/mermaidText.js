// Turns the AI's boxes and arrows into Mermaid text. Written here rather than by the AI, so
// it always draws, and so nothing a person said can act as Mermaid or HTML.
const PLAIN = /[\p{L}\p{N} .,!?'’()/+=%$€£:-]/u

// Everything else becomes a character code, which Mermaid shows as the character.
const safe = (text) => Array.from(text.replace(/\s+/g, ' ').trim(), (c) => (PLAIN.test(c) ? c : `#${c.codePointAt(0)};`)).join('')

// At the start of a line, "1. " and "- " would make a list, which Mermaid leaves out.
const line = (text) => safe(text).replace(/^(\d+)([.)])|^([-+])/, (_, number = '', dot, dash) => `${number}#${(dot ?? dash).codePointAt(0)};`)

function wrap(text, width) {
  const lines = ['']
  for (const word of text.replace(/\s+/g, ' ').trim().split(' ')) {
    const last = lines.at(-1)
    if (last && last.length + word.length >= width) lines.push(word)
    else lines[lines.length - 1] = last ? `${last} ${word}` : word
  }
  return lines
}

const SHAPES = {
  step: (label) => `("${label}")`,
  choice: (label) => `{{"${label}"}}`,
  store: (label) => `[("${label}")]`,
  person: (label) => `(["${label}"])`,
  unknown: (label) => `("${label}")`,
}

// Mermaid's own names, such as "end", cannot be ids, so the boxes are numbered.
const numbered = (nodes) => new Map(nodes.map((node, i) => [node.id, `n${i}`]))

function flowText({ layout, nodes, edges }, { wide }) {
  const ids = numbered(nodes)
  const width = layout === 'story' ? 40 : 22
  const lines = [`flowchart ${wide ? 'LR' : 'TB'}`]
  for (const { id, label, detail, shape, mark } of nodes) {
    const text = [...wrap(label, width).map((part) => `**${safe(part)}**`), ...(detail ? wrap(detail, width).map(line) : [])].join('\n')
    const look = [mark && 'now', shape === 'unknown' && 'unknown'].filter(Boolean)
    lines.push(`${ids.get(id)}${(SHAPES[shape] ?? SHAPES.step)(`\`${text}\``)}`)
    if (look.length) lines.push(`class ${ids.get(id)} ${look.join(',')}`)
  }
  for (const { from, to, label } of edges) lines.push(`${ids.get(from)} -->${label ? `|"${safe(label)}"|` : ''} ${ids.get(to)}`)
  return lines.join('\n')
}

function sequenceText({ nodes, edges }) {
  const ids = numbered(nodes)
  return [
    'sequenceDiagram',
    ...nodes.map(({ id, label, shape }) => `${shape === 'person' ? 'actor' : 'participant'} ${ids.get(id)} as ${wrap(label, 16).map(safe).join('<br/>')}`),
    ...edges.map(({ from, to, label }) => `${ids.get(from)}->>${ids.get(to)}: ${wrap(label || 'then', 24).map(safe).join('<br/>')}`),
  ].join('\n')
}

export const mermaidText = (diagram, { wide = false } = {}) => (diagram.layout === 'sequence' ? sequenceText(diagram) : flowText(diagram, { wide }))

// What a screen reader is told.
export function describeDiagram({ nodes, edges }) {
  const name = (id) => nodes.find((n) => n.id === id).label
  const boxes = nodes.map(({ label, detail }) => (detail ? `${label}: ${detail}` : label)).join('. ')
  const arrows = edges.map(({ from, to, label }) => `${name(from)} to ${name(to)}${label ? `, ${label}` : ''}`).join('. ')
  return `${boxes}. ${arrows}`
}

// Copies QBank questions into public/questions/v1 as small static files.
// Run by hand after QBank changes:
//   node scripts/export-questions.mjs /path/to/QBank
//
// Everything written here is public. Fields are copied by name, so anything new
// in QBank stays out until it is added below.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const VERSION = 'v1' // bump when a file's shape changes, so open tabs keep working

// QBank's company notes say to confirm these names before publishing.
const HELD_COMPANIES = new Set(['sk', 'k-interview', 'instantly-ai', 'latitude', 'palo-alto', 'abridge'])

const BLOCKED = {
  'claude.ai link': /claude\.ai/i,
  'home folder': /[\\/]Users[\\/]|[\s"']\/home\//,
}
const REVIEW = {
  email: /[\w.+-]+@[\w-]+\.[a-z]{2,}/gi,
  link: /https?:\/\/[^\s"'\\)<>]+/gi,
  phone: /\+?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g,
}

const qbank = process.argv[2]
if (!qbank) {
  console.error('Usage: node scripts/export-questions.mjs /path/to/QBank')
  process.exit(1)
}

const readGenerated = (name) => JSON.parse(readFileSync(resolve(qbank, 'src/generated', name), 'utf8'))
const companyNames = new Map(readGenerated('companies.json').map((c) => [c.slug, c.name]))

function heldReason(q) {
  if (q.companySlugs?.some((slug) => HELD_COMPANIES.has(slug))) return 'company not confirmed for publishing'
  if (/no prompt text captured/i.test(q.prompt)) return 'no prompt text'
  return null
}

function starterLanguage(starter) {
  if (/^\s*(from|import|def|class|@)\b/m.test(starter) && !/^\s*public /m.test(starter)) return 'python'
  if (/^\s*public /m.test(starter)) return 'java'
  return undefined
}

// Many prompts are hard-wrapped near 70 columns, which reads badly in a narrow
// panel. Join only lines that clearly continue a sentence, so diagrams, lists and
// code keep their line breaks.
function unwrap(text) {
  return text.trim().replace(/^([A-Za-z`"(].{54,}[\w,`"')]) *\n(?!\w+(?:\.\w|\(| = ))(?=[a-z`(]|[A-Z][a-z]* [a-z])/gm, '$1 ')
}

function toFiles(q) {
  const { approach, code, complexity, pitfalls = [] } = q.solution ?? {}
  const followUps = (q.follow_ups ?? []).filter((f) => f.kind !== 'meta').map((f) => f.text)
  const hasGuide = Boolean(approach || code || complexity || pitfalls.length)
  return {
    index: {
      id: q.id,
      title: q.title,
      type: q.type,
      difficulty: q.difficulty,
      topics: q.topics ?? [],
      companies: (q.companySlugs ?? []).map((slug) => companyNames.get(slug)).filter(Boolean),
      hasGuide,
    },
    prompt: {
      id: q.id,
      title: q.title,
      type: q.type,
      difficulty: q.difficulty,
      prompt: unwrap(q.prompt),
      examples: q.examples ?? [],
      constraints: q.constraints?.trim(),
      starter: q.starter,
      starterLanguage: q.starter && starterLanguage(q.starter),
      hasGuide,
      hasFollowUps: followUps.length > 0,
    },
    guide: hasGuide && { approach: approach && unwrap(approach), code, complexity, pitfalls },
    followups: followUps.length > 0 && followUps,
  }
}

const files = new Map()
const index = []
const held = []

for (const q of readGenerated('questions.json')) {
  if (!/^[a-z0-9-]+$/.test(q.id)) throw new Error(`Unsafe question id: ${q.id}`)
  const reason = heldReason(q)
  if (reason) {
    held.push(`${q.id} (${reason})`)
    continue
  }
  const { index: entry, ...parts } = toFiles(q)
  index.push(entry)
  for (const [kind, data] of Object.entries(parts)) {
    if (data) files.set(`${kind}/${q.id}.json`, JSON.stringify(data))
    // One file each as well, for the candidate, who may only receive the revealed ones.
    if (data && kind === 'followups') data.forEach((text, i) => files.set(`followups/${q.id}/${i}.json`, JSON.stringify(text)))
  }
}
index.sort((a, b) => a.title.localeCompare(b.title))
files.set('index.json', JSON.stringify(index))

let blocked = false
for (const [path, text] of files) {
  for (const [label, pattern] of Object.entries(BLOCKED)) {
    if (!pattern.test(text)) continue
    blocked = true
    console.error(`BLOCKED ${label} in ${path}`)
  }
  for (const [label, pattern] of Object.entries(REVIEW)) {
    const found = new Set(text.match(pattern))
    if (found.size) console.log(`review ${label} in ${path}: ${[...found].join(', ')}`)
  }
}
if (blocked) {
  console.error('Nothing written. Fix the source question or hold it back.')
  process.exit(1)
}

const outDir = resolve(import.meta.dirname, '../public/questions', VERSION)
rmSync(outDir, { recursive: true, force: true })
let bytes = 0
for (const [path, text] of files) {
  mkdirSync(dirname(join(outDir, path)), { recursive: true })
  writeFileSync(join(outDir, path), text)
  bytes += Buffer.byteLength(text)
}

console.log(`\nHeld back ${held.length}:\n  ${held.join('\n  ')}`)
console.log(`Wrote ${index.length} questions, ${files.size} files, ${Math.round(bytes / 1024)} KB (index ${Math.round(Buffer.byteLength(files.get('index.json')) / 1024)} KB)`)

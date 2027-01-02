// Copies QBank questions into public/questions/v1 as small static files.
// Run by hand after QBank changes:
//   node scripts/export-questions.mjs /path/to/QBank [--allow-new=id,id]
//
// A question that is not in the committed index stops the export until it is named in
// --allow-new, so nothing new is published without someone deciding to.
//
// Everything written here is public. Fields are copied by name, so anything new
// in QBank stays out until it is added below.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { MOCKPAD_QUESTIONS } from './mockpad-questions.mjs'

const VERSION = 'v1' // bump when a file's shape changes, so open tabs keep working

// QBank's company notes say to confirm these names before publishing.
const HELD_COMPANIES = new Set(['sk', 'k-interview', 'instantly-ai', 'latitude', 'palo-alto', 'abridge'])

// Held by id too: QBank's generated data can lose the company and keep the question.
const HELD_QUESTIONS = new Set(['palo-decision-gate'])

const BLOCKED = {
  'claude.ai link': /claude\.ai/i,
  'home folder': /[\\/]Users[\\/]|[\s"']\/home\//,
}
const REVIEW = {
  email: /[\w.+-]+@[\w-]+\.[a-z]{2,}/gi,
  link: /https?:\/\/[^\s"'\\)<>]+/gi,
  phone: /\+?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g,
}

const [qbank, ...flags] = process.argv.slice(2)
const allowed = flags.map((flag) => flag.match(/^--allow-new=([a-z0-9,-]+)$/)?.[1])
if (!qbank || allowed.includes(undefined)) {
  console.error('Usage: node scripts/export-questions.mjs /path/to/QBank [--allow-new=id,id]')
  process.exit(1)
}

const readGenerated = (name) => JSON.parse(readFileSync(resolve(qbank, 'src/generated', name), 'utf8'))
const companyNames = new Map(readGenerated('companies.json').map((c) => [c.slug, c.name]))

function heldReason(q) {
  if (HELD_QUESTIONS.has(q.id)) return 'question held back'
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

// QBank's case studies are design talks. MockPad has no type of its own for them.
const typeOf = (q) => (q.type === 'case-study' ? 'hld' : q.type)

function toFiles(q) {
  const { approach, code, complexity, pitfalls = [] } = q.solution ?? {}
  const followUps = (q.follow_ups ?? []).filter((f) => f.kind !== 'meta').map((f) => f.text)
  const hasGuide = Boolean(approach || code || complexity || pitfalls.length)
  return {
    index: {
      id: q.id,
      title: q.title,
      type: typeOf(q),
      difficulty: q.difficulty,
      topics: q.topics ?? [],
      companies: (q.companySlugs ?? []).map((slug) => companyNames.get(slug)).filter(Boolean),
      hasGuide,
    },
    prompt: {
      id: q.id,
      title: q.title,
      type: typeOf(q),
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

function addFiles(id, parts) {
  for (const [kind, data] of Object.entries(parts)) {
    if (data) files.set(`${kind}/${id}.json`, JSON.stringify(data))
    // One file each as well, for the candidate, who may only receive the revealed ones.
    if (data && kind === 'followups') data.forEach((text, i) => files.set(`followups/${id}/${i}.json`, JSON.stringify(text)))
  }
}

for (const q of readGenerated('questions.json')) {
  if (!/^[a-z0-9-]+$/.test(q.id)) throw new Error(`Unsafe question id: ${q.id}`)
  const reason = heldReason(q)
  if (reason) {
    held.push(`${q.id} (${reason})`)
    continue
  }
  const { index: entry, ...parts } = toFiles(q)
  index.push(entry)
  addFiles(q.id, parts)
}
for (const { followUps, approach, lookFor, pitfalls, ...question } of MOCKPAD_QUESTIONS) {
  const { id, title, difficulty, topics, prompt } = question
  if (!/^mockpad-[a-z0-9-]+$/.test(id)) throw new Error(`Unsafe question id: ${id}`)
  const shared = { id, title, type: 'hld', difficulty, hasGuide: true, source: 'MockPad' }
  index.push({ ...shared, topics, companies: [] })
  addFiles(id, {
    prompt: { ...shared, prompt, examples: [], hasFollowUps: true },
    guide: { approach, lookFor, pitfalls },
    followups: followUps,
  })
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

// Compared with the committed file, not the one on disk, which an earlier run may have changed.
const committed = JSON.parse(execFileSync(
  'git', ['show', `HEAD:./public/questions/${VERSION}/index.json`],
  { cwd: resolve(import.meta.dirname, '..'), encoding: 'utf8', maxBuffer: 2 ** 26 },
))
const known = new Set([
  ...committed.map((q) => q.id),
  ...MOCKPAD_QUESTIONS.map((q) => q.id),
  ...allowed.flatMap((ids) => ids.split(',')),
])
const unexpected = index.filter((q) => !known.has(q.id)).map((q) => q.id)
if (unexpected.length) {
  console.error(`Nothing written. New questions: ${unexpected.join(', ')}\nIf they may be published, run again with --allow-new=${unexpected.join(',')}`)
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

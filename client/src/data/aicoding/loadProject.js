// One small chunk per file, fetched only when asked for.
const starter = import.meta.glob('./*/starter/**/*', { query: '?raw', import: 'default' })
const change = import.meta.glob('./*/change/**/*', { query: '?raw', import: 'default' })
const reference = import.meta.glob('./*/reference/**/*', { query: '?raw', import: 'default' })
const changeText = import.meta.glob('./*/change.js', { import: 'default' })
const notes = import.meta.glob('./*/notes.js', { import: 'default' })

async function loadFiles(modules, id, folder) {
  const prefix = `./${id}/${folder}/`
  const paths = Object.keys(modules).filter((path) => path.startsWith(prefix))
  return Object.fromEntries(await Promise.all(
    paths.map(async (path) => [path.slice(prefix.length), await modules[path]()]),
  ))
}

export const loadStarter = (id) => loadFiles(starter, id, 'starter')

// For the interviewer's browser only. These are static files on a public site, so this
// keeps them off the candidate's screen, not away from someone who goes looking.
export async function loadInterviewerPack(id) {
  const [text, changed, changeFiles, referenceFiles] = await Promise.all([
    notes[`./${id}/notes.js`](),
    changeText[`./${id}/change.js`]?.(),
    loadFiles(change, id, 'change'),
    loadFiles(reference, id, 'reference'),
  ])
  return { ...text, change: changed, changeFiles, referenceFiles }
}

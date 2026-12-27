/* global send */
const PYODIDE_FRAMES = /^ {2}File "\/lib\/python[^"]*\/_pyodide\/.*\n(?: {4}.*\n)*/gm

// `files` are the Pyodide files by name, downloaded by the page (see sandbox.js).
async function load(files) {
  const importFile = (name) => import(URL.createObjectURL(files[name]))
  const blockedFetch = self.fetch
  self.fetch = async (url) => new Response(files[String(url).split('/').pop()])

  const { loadPyodide } = await importFile('pyodide.mjs')
  const python = await loadPyodide({
    indexURL: 'https://pyodide.invalid/', // only used to build the names looked up above
    createPyodideModule: (await importFile('pyodide.asm.mjs')).default,
    stdin: () => null,
    // Otherwise output printed just before an infinite loop is lost.
    env: { PYTHONUNBUFFERED: '1' },
  })
  self.fetch = blockedFetch

  const decoder = new TextDecoder()
  const write = (bytes) => {
    send({ out: decoder.decode(bytes, { stream: true }) })
    return bytes.length
  }
  python.setStdout({ write })
  python.setStderr({ write })
  // Pyodide also throws sys.exit() outside the run, which would look like a runner crash.
  self.addEventListener('error', (e) => e.preventDefault())
  send({ ready: true })
  return python
}

async function run(python, code) {
  send({ started: true })
  try {
    await python.runPythonAsync(code, { filename: 'main.py' })
  } catch (err) {
    if (err.type !== 'SystemExit') send({ out: err.message.replace(PYODIDE_FRAMES, '') })
  }
  send({ done: true })
}

// The files and the code can arrive in either order.
let giveFiles
const loading = new Promise((resolve) => { giveFiles = resolve }).then(load)
loading.catch((err) => send({ failed: `Python could not start: ${err.message}` }))

self.onmessage = ({ data }) => {
  if (data.files) giveFiles(data.files)
  else loading.then((python) => run(python, data.code), () => {})
}

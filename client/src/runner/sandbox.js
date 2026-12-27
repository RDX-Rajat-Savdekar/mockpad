import hostSource from './host.js?raw'
import sendSource from './send.js?raw'
import pythonSource from './pythonWorker.js?raw'
import javascriptSource from './javascriptWorker.js?raw'

// Room code is written by other people. An iframe without allow-same-origin has
// an opaque origin, so its workers cannot reach this page, its storage or its
// cookies. They inherit the policy below, which allows no network access.
const POLICY = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src data:"

// The page downloads Python for the sandbox, because a sandboxed iframe cannot use
// the browser cache and would download 6 MB again for every run.
const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'
const PYODIDE_FILES = [
  'pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json',
]

// pytest and what it needs, only downloaded for a project's tests. The hashes are the
// ones in this Pyodide version's own lock file.
const PYTEST_WHEELS = {
  'pytest-9.0.2-py3-none-any.whl': 'iLn1+/DkJYRMCQl3KVKoxD1arL0z5bnvghvGpMflO4I=',
  'pluggy-1.6.0-py3-none-any.whl': '2da3dnk7QxN+pyQpHEZhVHZEkdtf5qTYGXqEsM9ZLH0=',
  'iniconfig-2.3.0-py3-none-any.whl': 'elQlri7amYjIqEHjht109M5jM7u6QOkmy3rVFTOWwHc=',
  'packaging-26.1-py3-none-any.whl': 'VlrLvqVNowNIttaLalQ3Pm93eYfbnx22lmtLOlBg0wM=',
  'pygments-2.20.0-py3-none-any.whl': 'bg/Q6D0+clpmiqcxEBEv/mfln+tFFu7/OguMEqI2Ri8=',
}

async function download(name, integrity) {
  const res = await fetch(PYODIDE_URL + name, { integrity })
  if (!res.ok) throw new Error(`status ${res.status}`)
  return res.blob()
}

async function downloadPython() {
  const blobs = await Promise.all(PYODIDE_FILES.map(async (name) => [name, await download(name)]))
  return Object.fromEntries(blobs)
}

const downloadPytest = () => Promise.all(
  Object.entries(PYTEST_WHEELS).map(([name, hash]) => download(name, `sha256-${hash}`)),
)

// Wrapped so these names cannot clash with names in room code.
const wrap = (source) => `(() => {\n${sendSource}\n${source}\n})()`

const WORKERS = {
  python: { source: wrap(pythonSource), type: 'module' },
  javascript: { source: wrap(javascriptSource), type: 'classic' },
}

// The host stops runs itself. These catch the host not answering at all, for
// example because room code used up the memory it shares with the host.
const LOAD_LIMIT_MS = 60_000
const RUN_LIMIT_MS = 13_000
const TEST_LIMIT_MS = 23_000
const STOP_LIMIT_MS = 1000

// Escaped so worker source can never close the script tag it is embedded in.
const embed = (value) => JSON.stringify(value).replace(/</g, '\\u003c')

const PAGE = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<script>const WORKERS = ${embed(WORKERS)};\n${hostSource}</script>`

export function createSandbox() {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.hidden = true
  frame.title = 'Code runner'
  frame.srcdoc = PAGE

  let onStatus, settle, watchdog
  let runLimit = RUN_LIMIT_MS
  const loaded = new Promise((resolve) => { frame.onload = resolve })
  const post = (message) => loaded.then(() => frame.contentWindow?.postMessage(message, '*'))

  let python = null // the download, once it has started
  function sendPython() {
    python ??= downloadPython().then(
      (files) => post({ type: 'files', files }),
      () => {
        python = null // so the next run tries again
        post({ type: 'files', files: null })
      },
    )
  }

  function end(result) {
    clearTimeout(watchdog)
    settle?.(result)
    settle = null
  }

  function watch(ms, result) {
    clearTimeout(watchdog)
    watchdog = setTimeout(() => {
      dispose()
      end({ ...result, output: '', tests: [], disposed: true })
    }, ms)
  }

  function dispose() {
    clearTimeout(watchdog)
    window.removeEventListener('message', onMessage)
    frame.remove()
  }

  function onMessage({ source, data }) {
    if (source !== frame.contentWindow) return
    if (data.type === 'result') return end(data)
    if (data.type === 'running') watch(runLimit, { outcome: 'crashed' })
    onStatus?.(data.type)
  }
  window.addEventListener('message', onMessage)
  document.body.append(frame)

  let pytest = null
  function begin(language, onRunStatus, start) {
    onStatus = onRunStatus
    watch(LOAD_LIMIT_MS, { outcome: 'failed', error: 'it took too long to load' })
    if (language === 'python') sendPython()
    const result = new Promise((resolve) => { settle = resolve })
    start()
    return result
  }

  return {
    preparePython() {
      sendPython()
      post({ type: 'prepare', language: 'python' })
    },
    // Calls onRunStatus with 'loading' if the language is not ready yet, then 'running'.
    // Resolves to { outcome, output, error, disposed }; outcomes are those in host.js, plus
    // 'crashed' when room code took the host down with it. `disposed` means this sandbox is dead and the next run needs a new one.
    run(language, code, onRunStatus) {
      runLimit = RUN_LIMIT_MS
      return begin(language, onRunStatus, () => post({ type: 'run', language, code }))
    },
    // Runs pytest over { path: text }. Resolves like `run`, plus `tests`: a list of
    // { id, status, message, ms }, where 'running' marks the test a stopped run was in.
    runTests(files, onRunStatus) {
      runLimit = TEST_LIMIT_MS
      return begin('python', onRunStatus, () => {
        pytest ??= downloadPytest()
        pytest.then(
          (wheels) => settle && post({ type: 'run', language: 'python', project: { files, wheels } }),
          () => {
            pytest = null
            end({ outcome: 'failed', error: 'the test tools could not be downloaded', output: '', tests: [] })
          },
        )
      })
    },
    stop() {
      if (!settle) return
      watch(STOP_LIMIT_MS, { outcome: 'stopped' })
      post({ type: 'stop' })
    },
    dispose,
  }
}

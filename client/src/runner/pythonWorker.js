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

// Runs pytest and reports each test as it starts and ends, so that a run stopped
// by the time limit can still say which test it was in.
const RUN_TESTS = `
import json, os, sys

def run_tests(report):
    import pytest

    def tell(id, status, message="", seconds=0):
        report(json.dumps({"id": id, "status": status, "message": message, "ms": round(seconds * 1000)}))

    class Reporter:
        def pytest_runtest_logstart(self, nodeid, location):
            tell(nodeid, "running")

        def pytest_runtest_logreport(self, report):
            if report.when == "call" or not report.passed:
                message = "" if report.passed else report.longreprtext + "\\n" + report.capstdout
                tell(report.nodeid, report.outcome, message.strip(), report.duration)

        def pytest_collectreport(self, report):
            if report.failed:
                tell(report.nodeid, "failed", report.longreprtext)

    os.chdir("/project")
    sys.path.insert(0, "/project")
    sys.dont_write_bytecode = True
    pytest.main(["-q", "--tb=short", "--color=no", "--capture=sys", "--rootdir=/project",
                 "-p", "no:cacheprovider", "-p", "no:faulthandler"], plugins=[Reporter()])

run_tests
`

const MAX_TEST_REPORTS = 600 // two for each test
const MAX_TEST_REPORT_CHARS = 3000

async function runTests(python, { files, wheels }) {
  for (const wheel of wheels) python.unpackArchive(await wheel.arrayBuffer(), 'whl')
  python.FS.mkdir('/project')
  for (const [path, text] of Object.entries(files)) {
    const folder = path.split('/').slice(0, -1).join('/')
    python.FS.mkdirTree(`/project/${folder}`)
    python.FS.writeFile(`/project/${path}`, text)
  }
  send({ started: true })
  let left = MAX_TEST_REPORTS
  // Room code can find and call this function, so it checks what it is given.
  const report = (json) => {
    if (left-- <= 0) return
    const { id, status, message, ms } = JSON.parse(String(json))
    send({ test: {
      id: String(id).slice(0, 300),
      status: ['running', 'passed', 'skipped'].includes(status) ? status : 'failed',
      message: String(message).slice(0, MAX_TEST_REPORT_CHARS),
      ms: Number(ms) || 0,
    } })
  }
  try {
    python.runPython(RUN_TESTS)(report)
  } catch (err) {
    send({ out: err.message.replace(PYODIDE_FRAMES, '') })
  }
  send({ done: true })
}

// The files and the code can arrive in either order.
let giveFiles
const loading = new Promise((resolve) => { giveFiles = resolve }).then(load)
loading.catch((err) => send({ failed: `Python could not start: ${err.message}` }))

self.onmessage = ({ data }) => {
  if (data.files) giveFiles(data.files)
  else {
    loading.then(
      (python) => (data.project ? runTests(python, data.project) : run(python, data.code)),
      () => {},
    ).catch((err) => send({ failed: `The tests could not start: ${err.message}` }))
  }
}

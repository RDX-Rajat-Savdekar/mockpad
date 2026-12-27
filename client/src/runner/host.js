/* global WORKERS */
// Runs inside the sandboxed iframe (see sandbox.js), between the page and the
// workers. Room code only ever runs in a worker, so this can always stop it.
//
// Outcomes: finished, timeout, stopped, too-long, failed (the runner itself broke).

const TIME_LIMIT_MS = 10_000
const TEST_TIME_LIMIT_MS = 20_000 // a whole test suite, so one slow test still leaves time for the others

const warm = {}
let current = null
let pythonFiles = null

function start(language) {
  const { source, type } = WORKERS[language]
  // Not a blob URL: Chrome refuses to start a module worker from one in a sandboxed iframe.
  const url = `data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`
  const job = { language, ready: false, output: '', tests: new Map(), limit: TIME_LIMIT_MS, worker: new Worker(url, { type }) }
  job.worker.onmessage = ({ data }) => handle(job, data)
  job.worker.onerror = (e) => finish(job, 'failed', e.message || 'the runner could not start')
  if (language === 'python' && pythonFiles) job.worker.postMessage({ files: pythonFiles })
  return job
}

function receivePythonFiles(files) {
  pythonFiles = files
  for (const job of [warm.python, current]) {
    if (job?.language !== 'python') continue
    if (files) job.worker.postMessage({ files })
    else finish(job, 'failed', 'Python could not be downloaded')
  }
}

// Each run gets a new worker, so nothing one run changes can affect the next.
// Python takes a while to start, so one worker is kept ready in advance.
function prepare(language) {
  warm[language] ??= start(language)
}

function handle(job, data) {
  if (data.ready) job.ready = true
  if (data.started && !job.timer) {
    job.timer = setTimeout(() => finish(job, 'timeout'), job.limit)
    parent.postMessage({ type: 'running' }, '*')
  }
  if (data.out) job.output += data.out
  if (data.test) job.tests.set(data.test.id, data.test)
  if (data.tooLong) finish(job, 'too-long')
  if (data.done) finish(job, 'finished')
  if (data.failed) finish(job, 'failed', data.failed)
}

function finish(job, outcome, error) {
  clearTimeout(job.timer)
  job.worker.onmessage = job.worker.onerror = null
  job.worker.terminate()
  if (warm[job.language] === job) delete warm[job.language]
  if (job !== current) return
  current = null
  parent.postMessage({ type: 'result', outcome, error, output: job.output, tests: [...job.tests.values()] }, '*')
  if (job.language === 'python' && outcome !== 'failed') prepare('python')
}

addEventListener('message', ({ source, data }) => {
  if (source !== parent) return
  if (data.type === 'files') receivePythonFiles(data.files)
  if (data.type === 'prepare') prepare(data.language)
  if (data.type === 'stop' && current) finish(current, 'stopped')
  if (data.type === 'run') {
    prepare(data.language)
    current = warm[data.language]
    delete warm[data.language]
    if (!current.ready) parent.postMessage({ type: 'loading' }, '*')
    if (data.project) current.limit = TEST_TIME_LIMIT_MS
    current.worker.postMessage({ code: data.code, project: data.project })
  }
})

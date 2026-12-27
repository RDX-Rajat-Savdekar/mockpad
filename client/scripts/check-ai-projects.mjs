// Proves that each AI coding project fails the tests it is meant to fail and that its
// reference solution passes all of them. Needs Python 3 with pytest:
//   PYTHON=path/to/python node scripts/check-ai-projects.mjs
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PROJECTS } from '../src/data/aicoding/projects.js'

const ROOT = new URL('../src/data/aicoding/', import.meta.url).pathname
const PYTHON = process.env.PYTHON ?? 'python3'

const FAILS_AT_START = {
  'parcel-lockers': [
    'test_bank.py::test_a_small_parcel_never_goes_in_a_bigger_locker_while_a_small_one_is_free',
    'test_bank.py::test_a_large_parcel_still_fits_after_a_busy_morning',
    'test_returns.py::*',
    'test_scale.py::*',
  ],
  'tide-watch': ['test_report.py::test_highest_level_with_two_stations', 'test_gaps.py::*', 'test_scale.py::*'],
  'tool-library': [
    'test_shed.py::test_the_desk_can_see_who_has_a_tool',
    'test_shed.py::test_a_tool_that_is_out_cannot_be_lent_again',
    'test_shed.py::test_a_returned_tool_can_be_lent_again',
    'test_shed.py::test_overdue_tools_are_listed_longest_overdue_first',
    'test_waiting.py::*',
  ],
  'callback-desk': ['test_desk.py::*', 'test_languages.py::*'],
}

function runTests(...folders) {
  const dir = mkdtempSync(join(tmpdir(), 'mockpad-project-'))
  for (const folder of folders) if (existsSync(folder)) cpSync(folder, dir, { recursive: true })
  const { stdout, stderr } = spawnSync(
    PYTHON, ['-m', 'pytest', '-rA', '-q', '--tb=no', '-p', 'no:cacheprovider', '--rootdir=.'],
    { cwd: dir, encoding: 'utf8', timeout: 60_000, env: { ...process.env, PYTHONPATH: dir, PYTHONDONTWRITEBYTECODE: '1' } },
  )
  rmSync(dir, { recursive: true })
  const results = [...(stdout ?? '').matchAll(/^(PASSED|FAILED|ERROR) tests\/(\S+)/gm)]
  if (results.length === 0) throw new Error(`No tests ran:\n${stdout}${stderr}`)
  return Object.fromEntries(results.map(([, outcome, name]) => [name, outcome === 'PASSED']))
}

let problems = 0
for (const { id } of PROJECTS) {
  const at = (folder) => join(ROOT, id, folder)
  const meantToFail = (name) => FAILS_AT_START[id].some((want) => want === name || (want.endsWith('*') && name.startsWith(want.slice(0, -1))))
  const start = runTests(at('starter'), at('change'))
  const solved = runTests(at('starter'), at('change'), at('reference'))
  const wrong = [
    ...Object.entries(start).filter(([name, passed]) => passed === meantToFail(name)).map(([name, passed]) => `starter: ${name} ${passed ? 'passes' : 'fails'}`),
    ...Object.entries(solved).filter(([, passed]) => !passed).map(([name]) => `reference: ${name} fails`),
  ]
  problems += wrong.length
  const failing = Object.values(start).filter((passed) => !passed).length
  console.log(`${id}: starter fails ${failing} of ${Object.keys(start).length}, reference passes ${Object.values(solved).filter(Boolean).length}`)
  for (const line of wrong) console.log(`  unexpected: ${line}`)
}
process.exit(problems ? 1 : 0)

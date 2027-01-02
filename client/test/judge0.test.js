import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readJudge0 } from '../src/utils/judge0.js'

const result = (id, description, rest = {}) => ({ stdout: null, stderr: null, compile_output: null, status: { id, description }, ...rest })

test('a crash or a time limit is said, along with what was printed before it', () => {
  assert.equal(readJudge0(result(3, 'Accepted', { stdout: '3\n' })), '3')
  assert.equal(
    readJudge0(result(11, 'Runtime Error (NZEC)', { stdout: '3\n', stderr: 'ArrayIndexOutOfBoundsException\n' })),
    '3\n\nArrayIndexOutOfBoundsException\n\nThe program crashed: Runtime Error (NZEC).',
  )
  assert.equal(readJudge0(result(7, 'Runtime Error (SIGSEGV)')), 'The program crashed: Runtime Error (SIGSEGV).')
  assert.match(readJudge0(result(5, 'Time Limit Exceeded')), /infinite loop/)
  assert.equal(readJudge0(result(6, 'Compilation Error', { compile_output: 'expected ;' })), 'expected ;')
})

test('a broken or overfull Judge0 is not shown as a program without output', () => {
  assert.throws(() => readJudge0(result(13, 'Internal Error')), /Internal Error/)
  assert.throws(() => readJudge0(result(1, 'In Queue')), /In Queue/)
})

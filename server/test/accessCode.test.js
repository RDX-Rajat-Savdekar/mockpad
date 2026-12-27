const { test } = require('node:test')
const assert = require('node:assert')
const { accessCodeProblem } = require('../accessCode')

test('a short access code, or one that is also the admin passkey, is refused', () => {
  assert.match(accessCodeProblem({}), /16 characters/)
  assert.match(accessCodeProblem({ AI_ACCESS_CODE: 'a'.repeat(15) }), /16 characters/)
  assert.match(accessCodeProblem({ AI_ACCESS_CODE: 'a'.repeat(16), ADMIN_PASSKEY: 'a'.repeat(16) }), /passkey/)
  assert.strictEqual(accessCodeProblem({ AI_ACCESS_CODE: 'a'.repeat(16), ADMIN_PASSKEY: 'b' }), null)
})

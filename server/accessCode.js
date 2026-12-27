// Whoever has AI_ACCESS_CODE can spend this server's OpenAI credit, through the voice
// interviewer or the assistant, so both stay off without a code that is hard to guess.
const MIN_LENGTH = 16

// Why the code cannot be used, or null when it can.
function accessCodeProblem({ AI_ACCESS_CODE: code = '', ADMIN_PASSKEY: passkey }) {
  if (code.length < MIN_LENGTH) return `AI_ACCESS_CODE needs at least ${MIN_LENGTH} characters`
  if (code === passkey) return 'AI_ACCESS_CODE must not be the admin passkey'
  return null
}

module.exports = { accessCodeProblem }

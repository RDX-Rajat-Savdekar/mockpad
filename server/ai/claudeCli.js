// The installed `claude` command, for trying the round on a developer's own computer.
const { spawn } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const readline = require('readline')
const { AiError } = require('./errors')

const KILL_AFTER_MS = 2000

// Without the settings and MCP flags it loads every connector the developer has.
const args = (model, instructions) => [
  '-p',
  '--tools', '',
  '--strict-mcp-config',
  '--setting-sources', '',
  '--disable-slash-commands',
  '--no-session-persistence',
  '--model', model,
  '--system-prompt', instructions,
  '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
]

// One prompt is all the command takes, so earlier messages are written out in it.
function toPrompt(messages) {
  const last = messages[messages.length - 1].content
  const earlier = messages.slice(0, -1)
  if (earlier.length === 0) return last
  const lines = earlier.map(({ role, content }) => `<${role}>\n${content}\n</${role}>`).join('\n')
  return `Earlier in this conversation:\n${lines}\n\nNow answer this message:\n${last}`
}

// Claude Code attaches the file behind any "@path" in a prompt, even with no tools, so
// text from the room could read this computer's files. A look-alike goes in instead,
// and is turned back in the reply because Python decorators need the real character.
const hideAt = (text) => text.replaceAll('@', '\uFF20')
const AT_NOTE = '\n- The character \uFF20 in the message stands for an ordinary at sign. Treat it as one, copy it as it is, and never mention it.'
const showAt = (text) => text.replaceAll('\uFF20', '@')

function createClaudeCli(env) {
  if (env.NODE_ENV === 'production') return { off: 'claude-cli is for local use and never runs in production' }
  const command = env.CLAUDE_CLI_PATH || 'claude'
  const model = env.CLAUDE_CLI_MODEL || 'haiku'

  return {
    label: 'Claude on this computer',
    paid: false,
    localOnly: true,
    async* ask({ instructions, messages, signal }) {
      // An empty folder, so it cannot pick up a CLAUDE.md, and only the variables it
      // needs, so it never sees this server's secrets.
      const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'mockpad-ai-'))
      const { PATH, HOME, USER, TMPDIR } = env
      const child = spawn(command, args(model, instructions + AT_NOTE), {
        cwd, env: { PATH, HOME, USER, TMPDIR }, stdio: ['pipe', 'pipe', 'ignore'],
      })
      const closed = new Promise((resolve) => {
        child.on('close', resolve)
        child.on('error', resolve) // the command is not installed
      })
      const stop = () => {
        child.kill('SIGTERM')
        setTimeout(() => child.kill('SIGKILL'), KILL_AFTER_MS).unref()
      }
      signal.addEventListener('abort', stop, { once: true })
      child.stdin.on('error', () => {}) // it exited before reading
      child.stdin.end(hideAt(toPrompt(messages)))

      try {
        for await (const line of readline.createInterface({ input: child.stdout })) {
          let message
          try { message = JSON.parse(line) } catch { continue }
          const { event } = message
          if (message.type === 'stream_event' && event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            yield showAt(event.delta.text)
          }
          if (message.type === 'result') {
            if (message.is_error) throw new AiError('Claude could not answer. Check that the claude command is signed in.')
            return message.stop_reason === 'max_tokens'
          }
        }
        signal.throwIfAborted()
        throw new AiError('The claude command did not answer. Check that it is installed and signed in.')
      } finally {
        signal.removeEventListener('abort', stop)
        stop()
        closed.then(() => fs.rm(cwd, { recursive: true, force: true }, () => {}))
      }
    },
  }
}

module.exports = { createClaudeCli }

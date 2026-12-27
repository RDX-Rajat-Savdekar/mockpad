const fs = require('fs')
const os = require('os')
const path = require('path')

// Keys live outside the repository, because every deploy starts the server afresh from
// this file. One NAME=value per line; lines without that shape are ignored.
const SECRETS = path.join(os.homedir(), 'mockpad.env')

function readSecrets() {
  if (!fs.existsSync(SECRETS)) return {}
  const lines = fs.readFileSync(SECRETS, 'utf8').split('\n').map((line) => line.trim().match(/^([A-Z][A-Z0-9_]*)=(.+)$/))
  return Object.fromEntries(lines.filter(Boolean).map(([, name, value]) => [name, value]))
}

module.exports = {
  apps: [
    {
      name: 'mockpad',
      script: 'index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      // Restart before the 256MB Fly.io VM OOMs
      max_memory_restart: '160M',
      node_args: '--max-old-space-size=128',
      exp_backoff_restart_delay: 1000,
      max_restarts: 20,
      min_uptime: '5s',
      kill_timeout: 5000,
      env: {
        ...readSecrets(),
        NODE_ENV: 'production',
        PORT: 1234,
      },
    },
  ],
}

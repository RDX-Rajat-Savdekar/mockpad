import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './rdx/rdx.css'
import './index.css'
import './styles/tokens.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { settleAddress } from './utils/move.js'
import { startStats } from './rdx/rdx-stats.js'
import { startTelemetry } from './utils/telemetry.js'

if (!await settleAddress()) {
  startTelemetry()
  startStats('mockpad')
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}

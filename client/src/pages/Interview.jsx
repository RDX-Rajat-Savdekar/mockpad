import { useEffect, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import InterviewRoom from '../components/interview/InterviewRoom'
import Report from '../components/interview/Report'
import Setup, { CodeGate } from '../components/interview/Setup'
import { createInterviewCall } from '../components/interview/call'
import Page from '../components/Page'
import { loadSettings, saveSettings } from '../utils/interviewSettings'
import '../styles/interview.css'
import '../styles/interviewReport.css'

const PITCH = 'Talk through a practice interview out loud. The interviewer sees what you type and draw, and you can pause at any time to ask a helper.'

export default function Interview() {
  const [call] = useState(createInterviewCall)
  const state = useSyncExternalStore(call.subscribe, call.getState)
  const [settings, setSettings] = useState(loadSettings)
  const [params] = useSearchParams()

  useEffect(() => {
    call.open()
    // Reloading or closing the page ends the interview too, and keeps its report.
    addEventListener('pagehide', call.dispose)
    addEventListener('pageshow', call.open)
    return () => {
      removeEventListener('pagehide', call.dispose)
      removeEventListener('pageshow', call.open)
      call.dispose()
    }
  }, [call])

  function changeSettings(next) {
    setSettings(next)
    saveSettings(next)
  }

  if (state.screen === 'room') return <div className="iv"><InterviewRoom state={state} call={call} settings={settings} onSettings={changeSettings} /></div>
  if (state.screen === 'report') return <div className="iv"><Report report={state.report} onLeave={call.leaveReport} /></div>
  return (
    <Page title="AI interview">
      <div className="iv iv-start">
        <p>{PITCH}</p>
        {state.screen === 'checking' && <p role="status" className="iv-quiet">Looking for the interviewer…</p>}
        {state.screen === 'unavailable' && (
          <p role="alert">The interviewer cannot be reached right now. Check your connection. <button type="button" onClick={call.open}>Try again</button></p>
        )}
        {state.screen === 'locked' && <CodeGate problem={state.problem} busy={state.busy} onUnlock={call.unlock} />}
        {state.screen === 'setup' && (
          <Setup
            problem={state.problem}
            busy={state.busy}
            settings={settings}
            onSettings={changeSettings}
            firstRound={params.get('round')}
            onStart={(chosen) => call.start({ ...chosen, settings })}
            onOpenReport={call.openReport}
          />
        )}
      </div>
    </Page>
  )
}

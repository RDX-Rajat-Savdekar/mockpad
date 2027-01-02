import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import Home from './pages/Home'
import Loading from './components/Loading'
import NameGate from './components/NameGate'
import { loadPage } from './utils/loadPage'
import { hasUsername } from './utils/roomId'
import { trackPage } from './utils/telemetry'

// The editor and whiteboard are large, so only the pages that use them load them.
const Room = lazy(() => loadPage(() => import('./pages/Room')))
const Admin = lazy(() => loadPage(() => import('./pages/Admin')))
const Stories = lazy(() => loadPage(() => import('./pages/Stories')))
const History = lazy(() => loadPage(() => import('./pages/History')))
const Interview = lazy(() => loadPage(() => import('./pages/Interview')))
const Videos = lazy(() => loadPage(() => import('./pages/Videos')))

// A new page for every room, so nothing of one room is left over in the next.
function RoomPage() {
  const { roomId } = useParams()
  const [named, setNamed] = useState(hasUsername)
  return named ? <Room key={roomId} /> : <NameGate onDone={() => setNamed(true)} />
}

function PageViews() {
  const { pathname } = useLocation()
  useEffect(() => trackPage(pathname), [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <PageViews />
      <Suspense fallback={<Loading text="Loading…" style={{ height: '100vh' }} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/stories" element={<Stories />} />
          <Route path="/history" element={<History />} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/videos" element={<Videos />} />
          {/* `/*` accepts optional trailing slash without a self-redirect loop */}
          <Route path="/room/:roomId/*" element={<RoomPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

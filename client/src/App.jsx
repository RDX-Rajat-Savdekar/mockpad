import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Loading from './components/Loading'

// The editor and whiteboard are large, so only the pages that use them load them.
const Room = lazy(() => import('./pages/Room'))
const Admin = lazy(() => import('./pages/Admin'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Loading text="Loading…" style={{ height: '100vh' }} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<Admin />} />
          {/* `/*` accepts optional trailing slash without a self-redirect loop */}
          <Route path="/room/:roomId/*" element={<Room />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

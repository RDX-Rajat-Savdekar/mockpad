import { lazy, Suspense } from 'react'
import ErrorBoundary from '../ErrorBoundary'
import Loading from '../Loading'

const Whiteboard = lazy(() => import('../Whiteboard'))

export default function LazyWhiteboard(props) {
  return (
    <ErrorBoundary fallback={<Loading text="The whiteboard could not be shown. Your code is safe. Reload to try again." />}>
      <Suspense fallback={<Loading text="Loading whiteboard…" />}>
        <Whiteboard {...props} />
      </Suspense>
    </ErrorBoundary>
  )
}

import { lazy, Suspense } from 'react'
import ErrorBoundary from '../ErrorBoundary'
import Loading from '../Loading'

const Whiteboard = lazy(() => import('../Whiteboard'))
const BoardShapes = lazy(() => import('../rounds/BoardShapes'))

// `shapesApi` is the board's own API, given only when the round offers starter shapes.
export default function LazyWhiteboard({ shapesApi, ...props }) {
  return (
    <ErrorBoundary fallback={<Loading text="The whiteboard could not be shown. Your code is safe. Reload to try again." />}>
      <Suspense fallback={<Loading text="Loading whiteboard…" />}>
        {shapesApi && <Suspense fallback={null}><BoardShapes api={shapesApi} /></Suspense>}
        <Whiteboard {...props} />
      </Suspense>
    </ErrorBoundary>
  )
}

import { lazy, Suspense } from 'react'
import Loading from '../Loading'

const Whiteboard = lazy(() => import('../Whiteboard'))

export default function LazyWhiteboard(props) {
  return (
    <Suspense fallback={<Loading text="Loading whiteboard…" />}>
      <Whiteboard {...props} />
    </Suspense>
  )
}

import { lazy, Suspense } from 'react'
import ErrorBoundary from '../ErrorBoundary'
import Loading from '../Loading'

const AiCodingRound = lazy(() => import('../aicoding/AiCodingRound'))

export default function LazyAiRound(props) {
  return (
    <ErrorBoundary fallback={<Loading text="The project could not be shown. Your work is safe. Reload to try again." />}>
      <Suspense fallback={<Loading text="Loading the project…" />}>
        <AiCodingRound {...props} />
      </Suspense>
    </ErrorBoundary>
  )
}

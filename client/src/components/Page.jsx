import { useEffect } from 'react'
import PageBar from './PageBar'

export default function Page({ title, children }) {
  useEffect(() => {
    const before = document.title
    document.title = `${title} · MockPad`
    return () => { document.title = before }
  }, [title])

  return (
    <div className="home">
      <PageBar />
      <main className="home-main home-page">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  )
}

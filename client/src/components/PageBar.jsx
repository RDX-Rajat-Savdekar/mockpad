import { Link, NavLink } from 'react-router-dom'
import '../styles/home.css'

const PAGES = [['/interview', 'AI interview'], ['/stories', 'Stories'], ['/history', 'History'], ['/videos', 'Videos']]

export default function PageBar({ home }) {
  return (
    <header className="home-bar">
      {home ? <h1>MockPad</h1> : <Link to="/" className="home-logo">MockPad</Link>}
      <nav aria-label="Pages">
        {PAGES.map(([path, name]) => <NavLink key={path} to={path}>{name}</NavLink>)}
      </nav>
    </header>
  )
}

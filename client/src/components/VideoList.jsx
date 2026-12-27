import { useState } from 'react'
import { drillCount, drillUrl } from '../data/videos'

const PICTURES = import.meta.glob('../assets/videos/*.jpg', { eager: true, import: 'default' })

// Nothing is requested from YouTube until someone presses play.
export default function VideoList({ videos }) {
  const [playing, setPlaying] = useState(null)
  return (
    <ul className="videos">
      {videos.map((video) => {
        const [series, name = series] = video.title.split(' · ')
        const [part, topics] = name.split(/: (.*)/)
        return (
          <li key={video.id}>
            {playing === video.id ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1`}
                title={video.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : (
              <button className="video-poster" onClick={() => setPlaying(video.id)} aria-label={`Play ${video.title}`}>
                <img src={PICTURES[`../assets/videos/${video.id}.jpg`]} alt="" width="320" height="180" loading="lazy" />
                <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M7 4v16l13-8z" fill="currentColor" /></svg>
              </button>
            )}
            <strong>{topics ?? part}</strong>
            <a href={drillUrl(video)}>Practice its {drillCount(video)} drills</a>
          </li>
        )
      })}
    </ul>
  )
}

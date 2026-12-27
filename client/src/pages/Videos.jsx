import Page from '../components/Page'
import VideoList from '../components/VideoList'
import { CHANNEL, VIDEOS } from '../data/videos'

export default function Videos() {
  return (
    <Page title="Interview Labs videos">
      <p>
        Python for coding interviews, one short drill at a time. Each video matches a set of drills in QBank.
        More on <a href={CHANNEL}>the Interview Labs channel</a>. Pressing play loads the video from YouTube.
      </p>
      <VideoList videos={VIDEOS} />
    </Page>
  )
}

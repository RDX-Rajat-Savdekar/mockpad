// A still picture of the room, drawn in markup so it stays sharp and light.
export default function RoomPreview() {
  return (
    <figure className="preview">
      <div className="preview-frame" aria-hidden="true">
        <div className="preview-bar">
          <span><i className="preview-dot" />You <span className="preview-interviewer">interviewer</span></span>
          <span><i className="preview-dot preview-dot-guest" />Guest <span className="preview-interviewee">interviewee</span></span>
          <span className="preview-timer">44:12</span>
        </div>
        <div className="preview-panes">
          <div className="preview-pane">
            <div className="preview-label">Code</div>
            <pre>
              <b>def</b> two_sum(nums, target):{'\n'}
              {'    '}seen = {'{}\n'}
              {'    '}<b>for</b> i, n <b>in</b> enumerate(nums):{'\n'}
              {'        '}<b>if</b> target - n <b>in</b> seen:{'\n'}
              {'            '}<span className="preview-cursor" />
            </pre>
          </div>
          <div className="preview-pane">
            <div className="preview-label">Whiteboard</div>
            <svg viewBox="0 0 200 108">
              <rect x="4" y="8" width="72" height="34" rx="5" />
              <rect x="124" y="8" width="72" height="34" rx="5" />
              <rect x="124" y="70" width="72" height="34" rx="5" />
              <path d="M78 25h42m-6-4 6 4-6 4M160 44v22m-4-6 4 6 4-6" />
              <text x="40" y="29">client</text>
              <text x="160" y="29">api</text>
              <text x="160" y="91">cache</text>
            </svg>
          </div>
          <div className="preview-pane">
            <div className="preview-label">Notes</div>
            <pre>{`- asked about input
- hash map, O(n)
- next: sorted input`}</pre>
          </div>
        </div>
      </div>
      <figcaption>
        Code, whiteboard and timer are shared live. Notes stay private until you share them.
        Before you leave, download the code, whiteboard and shared notes as a summary.
      </figcaption>
    </figure>
  )
}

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
            <div className="preview-label">Question</div>
            <p>Return the positions of the two numbers that add up to the target.</p>
            <div className="preview-label">Guide <span>Only you see this</span></div>
            <p>Look for: asks about duplicates and empty input before coding.</p>
          </div>
          <div className="preview-pane">
            <div className="preview-label">solution.py <span className="preview-run">▶ Run</span></div>
            <pre>
              <b>def</b> two_sum(nums, target):{'\n'}
              {'    '}seen = {'{}\n'}
              {'    '}<b>for</b> i, n <b>in</b> enumerate(nums):{'\n'}
              {'        '}<b>if</b> target - n <b>in</b> seen:{'\n'}
              {'            '}<b>return</b> [seen[target - n], i]{'\n'}
              {'        '}seen[n] = i<span className="preview-cursor" />
            </pre>
            <div className="preview-label">Output</div>
            <pre>[0, 1]</pre>
          </div>
        </div>
      </div>
      <figcaption>
        Code, output, whiteboard and timer are shared live. The guide, scorecard and your
        notes stay private until you share them.
      </figcaption>
    </figure>
  )
}

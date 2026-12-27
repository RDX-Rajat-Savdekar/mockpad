import { useSyncExternalStore } from 'react'
import { SCORE_WORDS } from '../../data/rounds/scorecards'
import { useSharedValue } from '../../hooks/useSharedValue'
import { STORAGE_PROBLEMS } from '../../utils/browserStore'
import { asRoles } from '../../utils/sharedValues'
import { cleanScorecard, getDraft, hasContent, MAX_COMMENT, sameScorecard, setDraft, SHARED_PREFIX, subscribeDrafts } from '../../utils/scorecard'
import '../../styles/rounds.css'

// The draft never touches the shared document. Sharing copies it there once, so
// later edits stay private until they are shared too.
export default function Scorecard({ sharedMap, round, roomId, userId, userName }) {
  const draft = useSyncExternalStore(subscribeDrafts, () => getDraft(roomId, round.id))
  const key = SHARED_PREFIX + userId
  const shared = cleanScorecard(useSharedValue(sharedMap, key))
  const upToDate = shared?.round === round.id && sameScorecard(shared, draft)
  const scored = Object.keys(draft.scores).length

  const change = (fields) => setDraft(roomId, round.id, fields)

  function score(skill, value) {
    const scores = { ...draft.scores }
    if (value) scores[skill] = value
    else delete scores[skill]
    change({ scores })
  }

  function share() {
    const roles = asRoles(sharedMap.get('roles'))
    const { scores, strengths, workOn } = draft
    sharedMap.set(key, {
      round: round.id,
      from: userName,
      about: Object.keys(roles).filter((id) => id !== userId && roles[id] === 'interviewee'),
      scores,
      strengths: strengths.trim(),
      workOn: workOn.trim(),
    })
    change({ strengths: strengths.trim(), workOn: workOn.trim() })
  }

  return (
    <div className="rd" role="region" aria-label="Scorecard">
      <p className="rd-muted">
        {shared ? 'Your changes stay private until you update the shared copy.' : 'Only you can see this until you share it.'}
      </p>
      {draft.problem && (
        <p role="alert" className="rd-error">
          Your scorecard is only on this page and a refresh would lose it. {STORAGE_PROBLEMS[draft.problem]}
        </p>
      )}

      {round.scorecard.map((skill) => {
        const value = draft.scores[skill.id]
        return (
          <fieldset key={skill.id} className="rd-skill">
            <legend>{skill.label}</legend>
            <div className="rd-scale">
              {skill.levels.map((text, i) => (
                <label key={text} title={text}>
                  <input
                    type="radio"
                    name={`score-${skill.id}`}
                    checked={value === i + 1}
                    onChange={() => score(skill.id, i + 1)}
                    aria-label={`${i + 1}, ${SCORE_WORDS[i]}: ${text}`}
                  />
                  <span aria-hidden="true">{i + 1}</span>
                </label>
              ))}
            </div>
            <div className="rd-chosen">
              {value ? (
                <>{SCORE_WORDS[value - 1]}: {skill.levels[value - 1]}. <button className="rd-link" onClick={() => score(skill.id, null)}>Clear</button></>
              ) : <span className="rd-muted">Not scored</span>}
            </div>
            <details>
              <summary className="rd-muted">What each score looks like</summary>
              <ol className="rd-levels">{skill.levels.map((text) => <li key={text}>{text}</li>)}</ol>
            </details>
          </fieldset>
        )
      })}

      <label className="rd-field">
        <span>Strengths</span>
        <textarea value={draft.strengths} maxLength={MAX_COMMENT} onChange={(e) => change({ strengths: e.target.value })} />
      </label>
      <label className="rd-field">
        <span>One thing to work on</span>
        <textarea value={draft.workOn} maxLength={MAX_COMMENT} onChange={(e) => change({ workOn: e.target.value })} />
      </label>

      <div className="rd-row">
        <button className="rd-btn rd-main" onClick={share} disabled={upToDate || !hasContent(draft)}>
          {shared ? 'Update shared copy' : 'Share with the room'}
        </button>
        {shared && <button className="rd-btn" onClick={() => sharedMap.delete(key)}>Stop sharing</button>}
      </div>
      <p role="status" className="rd-muted">
        {upToDate ? 'Shared. Everyone in the room can see it.' : `${scored} of ${round.scorecard.length} scored`}
      </p>
    </div>
  )
}

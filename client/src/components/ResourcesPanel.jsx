import { useState, useEffect } from 'react'
import { RESOURCES } from '../data/resources'
import '../styles/resources.css'
import Icon from './room/Icon'

export default function ResourcesPanel({ interviewType, onInsertCode }) {
  const [activeType, setActiveType] = useState(interviewType)
  const [expandedPattern, setExpandedPattern] = useState(null)
  const [checkedItems, setCheckedItems] = useState({})

  // Sync active type when the room's interview type changes
  useEffect(() => { setActiveType(interviewType) }, [interviewType])

  const types = Object.keys(RESOURCES)
  const data = RESOURCES[activeType]

  function toggleCheck(key) {
    setCheckedItems(prev => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="resources">
        {/* Type tabs */}
        <div className="res-type-tabs">
          {types.map(t => (
            <button
              key={t}
              onClick={() => setActiveType(t)}
              aria-pressed={activeType === t}
            >
              {RESOURCES[t].label}
            </button>
          ))}
        </div>

        {/* Scrollable content */}
        <div className="res-content">

          {/* ── LeetCode ── */}
          {activeType === 'leetcode' && (
            <>
              <Section title="Patterns">
                {data.patterns.map((p, i) => (
                  <div key={i} className="res-pattern-card">
                    <button
                      className="res-pattern-header"
                      aria-expanded={expandedPattern === i}
                      onClick={() => setExpandedPattern(expandedPattern === i ? null : i)}
                    >
                      <div>
                        <div className="res-pattern-name">{p.name}</div>
                        <div className="res-pattern-when">{p.when}</div>
                      </div>
                      <Icon name={expandedPattern === i ? 'up' : 'down'} size={14} />
                    </button>
                    {expandedPattern === i && (
                      <div className="res-code-block">
                        <div className="res-code-actions">
                          <button
                            className="res-insert-btn"
                            onClick={() => onInsertCode(p.code)}
                          >
                            Replace editor with this
                          </button>
                        </div>
                        <pre className="res-code">{p.code}</pre>
                      </div>
                    )}
                  </div>
                ))}
              </Section>
              <Section title="Tips">
                {data.tips.map((tip, i) => (
                  <div key={i} className="res-tip-row">
                    <span className="res-bullet">›</span>
                    <span className="res-tip-text">{tip}</span>
                  </div>
                ))}
              </Section>
            </>
          )}

          {/* ── Behavioral ── */}
          {activeType === 'behavioral' && (
            <>
              <Section title="STAR format">
                <div className="res-star-grid">
                  {data.star.map((s, i) => (
                    <div key={i} className="res-star-card">
                      <div className="res-star-label">{s.label}</div>
                      <div className="res-star-desc">{s.desc}</div>
                    </div>
                  ))}
                </div>
              </Section>
              {data.categories.map((cat, ci) => (
                <Section key={ci} title={cat.name}>
                  {cat.questions.map((q, qi) => (
                    <div key={qi} className="res-question-row">
                      <span className="res-q-num">{qi + 1}.</span>
                      <span className="res-q-text">{q}</span>
                    </div>
                  ))}
                </Section>
              ))}
            </>
          )}

          {/* ── System Design ── */}
          {activeType === 'system-design' && (
            <>
              <Section title="Design checklist">
                {data.checklist.map((section, si) => (
                  <div key={si} className="res-check-section">
                    <div className="res-check-step">{section.step}</div>
                    {section.items.map((item, ii) => {
                      const key = `${si}-${ii}`
                      return (
                        <label key={ii} className="res-check-row">
                          <input
                            type="checkbox"
                            checked={!!checkedItems[key]}
                            onChange={() => toggleCheck(key)}
                            className="res-checkbox"
                          />
                          <span className="res-check-text">
                            {item}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                ))}
              </Section>
              <Section title="Key concepts">
                {data.concepts.map((c, i) => (
                  <div key={i} className="res-concept-row">
                    <span className="res-bullet">›</span>
                    <span className="res-concept-text">{c}</span>
                  </div>
                ))}
              </Section>
              <Section title="Common systems to know">
                <div className="res-tag-cloud">
                  {data.common.map((s, i) => (
                    <span key={i} className="res-system-tag">{s}</span>
                  ))}
                </div>
              </Section>
            </>
          )}

          {/* ── General Tips ── */}
          {activeType === 'general' && (
            <Section title="Interview tips">
              {data.tips.map((tip, i) => (
                <div key={i} className="res-tip-card">
                  <div className="res-tip-title">{tip.title}</div>
                  <div className="res-tip-body">{tip.body}</div>
                </div>
              ))}
            </Section>
          )}

        </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="res-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

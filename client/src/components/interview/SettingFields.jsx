import { BOARDS, HELPER_VOICES, PRESETS, SWITCHES, TRANSCRIPTS, VOICES, WAITS, presetOf } from '../../utils/interviewSettings'

export function PresetPicker({ settings, onChange }) {
  const current = presetOf(settings)
  return (
    <fieldset className="iv-choices">
      <legend>How it works</legend>
      {PRESETS.map(({ id, label, about, set }) => (
        <label key={id}>
          <input type="radio" name="preset" checked={current === id} onChange={() => onChange({ ...settings, ...set })} />
          <b>{label}</b>
          <span>{about}</span>
        </label>
      ))}
    </fieldset>
  )
}

function Select({ label, options, value, onChange }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(options.find(([id]) => String(id) === e.target.value)[0])}>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
}

// What can be changed at any time.
export function ViewFields({ settings, onChange }) {
  const set = (name) => (value) => onChange({ ...settings, [name]: value })
  return (
    <div className="iv-fields">
      <Select label="Transcript" options={TRANSCRIPTS} value={settings.transcript} onChange={set('transcript')} />
      <Select label="Board" options={BOARDS} value={settings.board} onChange={set('board')} />
      {SWITCHES.map(([name, label]) => (
        <label key={name} className="iv-switch">
          <input type="checkbox" checked={settings[name]} onChange={(e) => set(name)(e.target.checked)} />
          {label}
        </label>
      ))}
    </div>
  )
}

// What the interviewer has to know before the call begins.
export function CallFields({ settings, onChange }) {
  const set = (name) => (value) => onChange({ ...settings, [name]: value })
  return (
    <div className="iv-fields">
      <Select label="Interviewer’s voice" options={VOICES} value={settings.voice} onChange={set('voice')} />
      <Select label="Helper’s voice" options={HELPER_VOICES} value={settings.helperVoice} onChange={set('helperVoice')} />
      <Select label="Wait after you stop talking" options={WAITS} value={settings.patience} onChange={set('patience')} />
    </div>
  )
}

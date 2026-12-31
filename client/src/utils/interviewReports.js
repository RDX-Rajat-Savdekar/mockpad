import { keysWithPrefix, readJson, removeKey, writeJson } from './browserStore.js'
import { isObject } from './clean.js'

// Finished interviews, kept in this browser so a report is not lost with its tab.
const PREFIX = 'mockpad-interview-report-'
const KEEP = 12

const LISTS = ['turns', 'pauses', 'observed', 'comments', 'cards']
const readable = (report) => isObject(report) && isObject(report.round) && Number.isFinite(report.startedAt) && LISTS.every((name) => Array.isArray(report[name]))

export function loadReports() {
  return keysWithPrefix(PREFIX).map((key) => readJson(key).value).filter(readable).sort((a, b) => b.startedAt - a.startedAt)
}

export const deleteReport = (startedAt) => removeKey(PREFIX + startedAt)

// Returns null when saved. The oldest make room, and the drawing goes before the words do.
export function saveReport(report) {
  const others = loadReports().filter((old) => old.startedAt !== report.startedAt)
  others.slice(KEEP - 1).forEach((old) => deleteReport(old.startedAt))
  const key = PREFIX + report.startedAt
  return writeJson(key, report) && writeJson(key, { ...report, picture: null })
}

const KEY = 'mockpad-reloaded-at'
const AGAIN_AFTER_MS = 60_000

// A release removes the files that a page opened before it still asks for. Loading the page
// again fetches the new ones. Only once in a while, in case the files are not the problem.
export async function loadPage(load, { storage = sessionStorage, reload = () => location.reload() } = {}) {
  try {
    return await load()
  } catch (error) {
    try {
      if (Date.now() - Number(storage.getItem(KEY)) < AGAIN_AFTER_MS) throw error
      storage.setItem(KEY, String(Date.now()))
    } catch {
      throw error
    }
    reload()
    return new Promise(() => {}) // "Loading…" stays until then
  }
}

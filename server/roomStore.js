const Y = require('yjs')

const MERGE_AT_ONCE = 100
const KEYS = (name) => ({ gte: ['v1', name, 'update', 0], lt: ['v1', name, 'updatf'] })
const breathe = () => new Promise((resolve) => setImmediate(resolve))

class RoomTooLarge extends Error {}

// Changes that build on one that is missing. Nobody can see them, yet Yjs merges them
// again with every later change. Whoever still has the missing one sends them again.
function dropWaiting(doc) {
  const size = (doc.store.pendingStructs?.update.length ?? 0) + (doc.store.pendingDs?.length ?? 0)
  doc.store.pendingStructs = null
  doc.store.pendingDs = null
  return size
}

/** Reads and tidies stored rooms. y-leveldb can do both, but one damaged room froze it. */
function createRoomStore(ldb, { maxBytes }) {
  // After one failed write, such as on a full disk, LevelDB reports later ones as stored
  // although they are gone once it is opened again. So this stays true until a restart.
  let failing = false

  // y-leveldb only prints what goes wrong inside a transaction, and then returns null.
  async function transact(work) {
    let failure
    const result = await ldb._transact(async (db) => {
      try { return await work(db) } catch (err) { failure = err }
    })
    if (failure?.code === 'LEVEL_IO_ERROR') failing = true
    if (failure) throw failure
    return result
  }

  // Applying changes to a document is what makes it forget overwritten contents: dragging
  // shapes for 20 seconds stores 12 MB for a drawing of 0.4 MB. So the size that counts is
  // the document's, never that of the stored changes.
  async function read(db, name, doc) {
    let count = 0
    let last = -1
    let unmeasured = 0
    let batch = []
    let waiting = [] // set aside, because Yjs merges them again with every change it applies
    let waitingBytes = 0

    async function applyBatch() {
      Y.applyUpdate(doc, Y.mergeUpdates(batch))
      batch = []
      const { pendingStructs, pendingDs } = doc.store
      for (const update of [pendingStructs?.update, pendingDs]) {
        if (!update) continue
        waiting.push(update)
        waitingBytes += update.length
      }
      dropWaiting(doc)
      if (waitingBytes > maxBytes) { // far beyond what a healthy room ever has
        waiting = []
        waitingBytes = 0
      }
      if (unmeasured > maxBytes) measure()
      await breathe()
    }
    function measure() {
      unmeasured = 0
      if (Y.encodeStateAsUpdate(doc).length > maxBytes) throw new RoomTooLarge(`room is over ${maxBytes} bytes`)
    }

    for await (const [key, update] of db.iterator({ ...KEYS(name), keys: true, values: true })) {
      count++
      last = key[3]
      unmeasured += update.length
      batch.push(update)
      if (batch.length === MERGE_AT_ONCE) await applyBatch()
    }
    if (batch.length) await applyBatch()
    if (waiting.length) Y.applyUpdateV2(doc, Y.mergeUpdatesV2(waiting))
    return { count, last, waited: waiting.length > 0 }
  }

  async function tidy(db, name, doc) {
    const { count, last, waited } = await read(db, name, doc)
    dropWaiting(doc)
    if (!count || (count === 1 && !waited)) return
    await db.put(['v1', name, 'update', last + 1], Buffer.from(Y.encodeStateAsUpdate(doc)))
    await db.clear({ gte: ['v1', name, 'update', 0], lt: ['v1', name, 'update', last + 1] })
  }

  return {
    /** Throws if the storage cannot be used at all, for example while another process has it. */
    open: () => transact((db) => db.open()),

    get failing() { return failing },

    /** Puts the stored room into `doc`. Throws if it cannot, so nobody gets a blank room. */
    load: (name, doc) => transact((db) => tidy(db, name, doc)),

    /** Replaces the stored changes by one. */
    async compact(name) {
      const doc = new Y.Doc()
      try { await transact((db) => tidy(db, name, doc)) } finally { doc.destroy() }
    },

    async add(name, update) {
      if (await ldb.storeUpdate(name, update) !== null) return
      failing = true
      throw new Error('could not store the change')
    },
  }
}

module.exports = { createRoomStore, dropWaiting, RoomTooLarge }

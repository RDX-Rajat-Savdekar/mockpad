const Y = require('yjs')

const MERGE_AT_ONCE = 100
const KEYS = (name) => ({ gte: ['v1', name, 'update', 0], lt: ['v1', name, 'updatf'] })
const breathe = () => new Promise((resolve) => setImmediate(resolve))

class RoomTooLarge extends Error {}

// Merging many changes at a time takes seconds where applying them one by one took hours,
// and everybody else's rooms get a turn in between.
async function mergeAll(updates) {
  let list = updates
  while (list.length > 1) {
    const next = []
    for (let i = 0; i < list.length; i += MERGE_AT_ONCE) {
      next.push(Y.mergeUpdates(list.slice(i, i + MERGE_AT_ONCE)))
      await breathe()
    }
    list = next
  }
  return list[0]
}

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
  // y-leveldb only prints what goes wrong inside a transaction, and then returns null.
  async function transact(work) {
    let failure
    const result = await ldb._transact(async (db) => {
      try { return await work(db) } catch (err) { failure = err }
    })
    if (failure) throw failure
    return result
  }

  async function read(db, name) {
    const updates = []
    let bytes = 0
    let last = -1
    for await (const [key, update] of db.iterator({ ...KEYS(name), keys: true, values: true })) {
      bytes += update.length
      if (bytes > maxBytes) throw new RoomTooLarge(`room is over ${maxBytes} bytes`)
      updates.push(update)
      last = key[3]
    }
    return { updates, last }
  }

  async function tidy(db, name, doc) {
    const { updates, last } = await read(db, name)
    if (!updates.length) return
    Y.applyUpdate(doc, await mergeAll(updates))
    const waiting = dropWaiting(doc)
    if (updates.length === 1 && !waiting) return
    await db.put(['v1', name, 'update', last + 1], Buffer.from(Y.encodeStateAsUpdate(doc)))
    await db.clear({ gte: ['v1', name, 'update', 0], lt: ['v1', name, 'update', last + 1] })
  }

  return {
    /** Puts the stored room into `doc`. Throws if it cannot, so nobody gets a blank room. */
    load: (name, doc) => transact((db) => tidy(db, name, doc)),

    /** Replaces the stored changes by one. */
    async compact(name) {
      const doc = new Y.Doc()
      try { await transact((db) => tidy(db, name, doc)) } finally { doc.destroy() }
    },

    async add(name, update) {
      if (await ldb.storeUpdate(name, update) === null) throw new Error('could not store the change')
    },
  }
}

module.exports = { createRoomStore, dropWaiting, RoomTooLarge }

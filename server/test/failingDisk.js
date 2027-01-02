// Loaded into the server before it starts: storing anything fails while a file named "full"
// is there, the way LevelDB reports a full disk.
const fs = require('fs')
const { ClassicLevel } = require('classic-level')

const put = ClassicLevel.prototype._put
ClassicLevel.prototype._put = function (key, value, options, callback) {
  if (!fs.existsSync('full')) return put.call(this, key, value, options, callback)
  process.nextTick(callback, Object.assign(new Error('No space left on device'), { code: 'LEVEL_IO_ERROR' }))
}

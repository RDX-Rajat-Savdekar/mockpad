const fs = require('fs')
const path = require('path')

// Written beside the old file, which stays as it was when the disk is full or the server
// stops halfway.
function saveFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(`${file}.new`, text)
  fs.renameSync(`${file}.new`, file)
}

module.exports = { saveFile }

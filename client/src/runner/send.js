// Added to the top of both workers. Room code must only be able to talk to the
// host through its output, and only up to a limit: the output is stored and sent
// to everyone in the room, and a flood of messages would stall the host.

const OUTPUT_LIMIT = 20_000 // characters

// eslint-disable-next-line no-unused-vars -- used by the worker file this is added to
const send = (() => {
  const post = self.postMessage.bind(self)
  delete self.postMessage
  let left = OUTPUT_LIMIT
  let stopped = false
  return (message) => {
    if (message.out === undefined) return post(message)
    if (stopped) return
    if (left > 0) post({ out: message.out.slice(0, left) })
    // Empty prints count too, or printing nothing forever would never hit the limit.
    left -= Math.max(1, message.out.length)
    if (left < 0) {
      stopped = true
      post({ tooLong: true })
    }
  }
})()

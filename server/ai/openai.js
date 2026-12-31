// OpenAI Responses API, streamed. Written from the official reference in December 2026:
//   https://developers.openai.com/api/reference/resources/responses/methods/create
//   https://developers.openai.com/api/reference/resources/responses/streaming-events
//   https://developers.openai.com/api/docs/guides/error-codes
// Meta's API for its Muse models takes the same requests and sends the same events.
const { AiError } = require('./errors')

const MAX_EVENT_CHARS = 2_000_000 // the final event repeats the whole reply

// The upstream message is never passed on: for a bad key it quotes part of the key.
async function explain(res) {
  const { error } = await res.json().catch(() => ({}))
  if (res.status === 429 && error?.type === 'insufficient_quota') return new AiError('The assistant has used up its budget.')
  if (res.status === 429) return new AiError('The assistant is busy. Try again in a minute.')
  if (res.status === 401 || res.status === 403 || res.status === 404) return new AiError('The assistant is not set up correctly. Tell the person who runs this site.')
  if (res.status === 400) return new AiError('The assistant could not read this question. Try a shorter one.')
  return new AiError('The assistant is not available right now. Try again in a minute.')
}

// Yields the JSON of each server-sent event.
async function* readEvents(body) {
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true }).replace(/\r/g, '')
    let end
    while ((end = buffer.indexOf('\n\n')) !== -1) {
      const data = buffer.slice(0, end).split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart())
        .join('\n')
      buffer = buffer.slice(end + 2)
      if (data && data !== '[DONE]') yield JSON.parse(data)
    }
    if (buffer.length > MAX_EVENT_CHARS) throw new AiError('The assistant sent more than expected.')
  }
}

// `name` starts the settings' names, such as MUSE_API_KEY. Each provider has its own key,
// because OPENAI_API_KEY also turns on the voice interviewer and is sent to OpenAI.
const createProvider = (name, label, defaults) => (env) => {
  const key = env[`${name}_API_KEY`]
  const model = env[`${name}_MODEL`] || defaults.model
  const effort = env[`${name}_REASONING_EFFORT`] || defaults.effort
  if (!key) return { off: `${name}_API_KEY is not set` }
  if (!model) return { off: `${name}_MODEL is not set` }

  const base = env[`${name}_BASE_URL`] || defaults.base
  const { protocol, hostname } = new URL(base)
  if (protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(hostname)) {
    return { off: `${name}_BASE_URL must use https` }
  }

  return {
    label,
    paid: true,
    // Yields text. Returns true if the reply was cut short by the length limit.
    async* ask({ instructions, messages, maxTokens, personHash, signal }) {
      const res = await fetch(`${base.replace(/\/$/, '')}/responses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          instructions,
          input: messages,
          max_output_tokens: maxTokens, // includes any reasoning
          ...(effort && { reasoning: { effort } }),
          safety_identifier: personHash,
          store: false,
          stream: true,
        }),
        signal,
        redirect: 'error', // never carry the key to another address
      })
      if (!res.ok) throw await explain(res)

      for await (const event of readEvents(res.body)) {
        if (event.type === 'response.output_text.delta' || event.type === 'response.refusal.delta') yield event.delta
        else if (event.type === 'response.completed') return false
        else if (event.type === 'response.incomplete') {
          if (event.response?.incomplete_details?.reason === 'max_output_tokens') return true
          throw new AiError('The assistant stopped before finishing.')
        } else if (event.type === 'response.failed' || event.type === 'error') {
          throw new AiError('The assistant ran into a problem. Try again.')
        }
      }
      throw new AiError('The assistant was cut off. Try again.')
    },
  }
}

module.exports = {
  readEvents,
  createOpenAi: createProvider('OPENAI', 'OpenAI', { base: 'https://api.openai.com/v1' }),
  // Minimal effort answered this round's questions as well as medium, in half the time.
  createMuse: createProvider('MUSE', 'Muse (Meta)', { base: 'https://api.meta.ai/v1', model: 'muse-spark-1.3', effort: 'minimal' }),
}

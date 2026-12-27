export default {
  title: 'Callers speak different languages',
  text: 'Marcus called: some callers need Spanish or French, and not every agent speaks them. `ask` should accept `language` ("en" if nothing is given). `next_call` should accept `languages`, the ones the agent speaks (only "en" if nothing is given), and only return people they can talk to. Add `stranded(languages)`: the people nobody on shift can talk to, longest wait first.',
}

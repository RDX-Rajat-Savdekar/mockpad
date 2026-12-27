// Interview Labs videos. Adding one is one line: the YouTube id and title, then the
// QBank drill section and the first and last drill it covers. Its picture goes in
// assets/videos/<id>.jpg, from https://i.ytimg.com/vi/<id>/mqdefault.jpg.
export const CHANNEL = 'https://www.youtube.com/@rajatsavdekar1617'

export const VIDEOS = [
  { id: 'vzr96U8BNAk', title: 'Python Drill for DSA · 01 Core I: Names, Copies, Truthiness, Numbers', section: '01-core', first: 'core-01', last: 'core-26' },
  { id: 'sUE5gQ1Ye5c', title: 'Python Drill for DSA · 02 Core II: Unpacking, Loops, Slicing', section: '01-core', first: 'core-27', last: 'core-49' },
  { id: 'Q3k6x-gVasw', title: 'Python Drill for DSA · 03 Core III: Builtins, comprehensions, closures', section: '01-core', first: 'core-50', last: 'core-72' },
  { id: 'uH-YcPu6Gzg', title: 'Python Drill for DSA · 25 Classes: Classes, attributes and methods', section: '19-classes', first: 'cls-01', last: 'cls-25' },
  { id: 'crgbgYwg92A', title: 'Python Drill for DSA · 26 Dunder Methods I: Dunders: repr, eq, ordering', section: '20-dunders', first: 'dun-01', last: 'dun-14' },
  { id: 'MGr_1HfNv6I', title: 'Python Drill for DSA · 27 Dunder Methods II: Dunders: indexing, iteration, operators', section: '20-dunders', first: 'dun-15', last: 'dun-28' },
]

// QBank serves these pages with a trailing slash.
export function drillUrl({ section, first }) {
  return `https://rdx-rajat-savdekar.github.io/QBank/pydrills/${section}/${first}/`
}

export function drillCount({ first, last }) {
  const number = (id) => Number(id.split('-')[1])
  return number(last) - number(first) + 1
}

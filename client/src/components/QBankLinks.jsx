const QBANK = 'https://rdx-rajat-savdekar.github.io/QBank/'

const SECTIONS = [
  { name: 'Questions', path: 'questions', about: 'Browse by company, type and difficulty' },
  { name: 'Lab', path: 'lab', about: 'Work on a question in an editor' },
  { name: 'Companies', path: 'companies', about: 'How each company interviews' },
  { name: 'Python drills', path: 'pydrills/', about: 'Predict the output of short snippets' },
  { name: 'Articles', path: 'articles', about: 'Longer interview guides' },
]

export default function QBankLinks() {
  return (
    <ul className="home-links">
      {SECTIONS.map(({ name, path, about }) => (
        <li key={path}>
          <a href={QBANK + path}><strong>{name}</strong> <span>{about}</span></a>
        </li>
      ))}
    </ul>
  )
}

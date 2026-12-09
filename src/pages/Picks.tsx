import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { paths } from '../config/paths'

interface Pick {
  title: string
  author?: string
  url?: string
  note?: string
}

interface Category {
  name: string
  items: Pick[]
  link?: { label: string; url: string; note?: string }
}

const categories: Category[] = [
  {
    name: 'books',
    items: [
      { title: 'Atomic Habits', author: 'James Clear', note: 'obviously' },
    ],
  },
  {
    name: 'games',
    items: [
      { title: 'Old School RuneScape', note: 'click box number go up' },
      { title: 'Super Smash Brothers Melee', note: 'old game best game' },
      { title: 'Titanfall 2', note: 'chills' },
      { title: 'Witcher 3', note: 'played 80 hours during reading week in third year' },
      { title: 'Skyrim', note: 'i never really played single player games before this and it changed my life' },
    ],
  },
  {
    name: 'sports',
    items: [
      { title: 'Ottawa Senators 2017 Playoffs', note: 'goats of my childhood' },
      { title: 'Toronto Raptors 2019 Playoffs', note: 'i can replay so many moments in my mind' },
    ],
  },
  {
    name: 'places',
    items: [
      { title: 'Martin Goodman Trail', note: 'my strava has never seen another place' },
    ],
  },
  {
    name: 'articles',
    items: [
      {
        title: 'An Existential Guide to Making Friends',
        url: 'https://theshadowedarchive.substack.com/p/an-existential-guide-to-making-friends',
        author: 'The Shadowed Archive',
        note: 'perspective shifting and brought great success',
      },
    ],
  },
  {
    name: 'movies',
    link: { label: 'letterboxd', url: 'https://letterboxd.com/kegk3g/', note: 'yuh' },
    items: [],
  },
]

function PickItem({ title, author, url, note }: Pick) {
  const name = title.toLowerCase()
  return (
    <li>
      {url ? <a href={url} className="text-link">{name}</a> : <b>{name}</b>}
      {author && ` by ${author.toLowerCase()}`}
      {note && <><br />{note}</>}
    </li>
  )
}

export default function Picks() {
  return (
    <div className="text-lg">
      <PageHeader title="things i like">
        there are <Link to={paths.recipes} className="text-link">recipes</Link> too.
      </PageHeader>
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        {categories.map(({ name, items, link }) => (
          <section key={name}>
            <h2 className="mb-3 font-display text-3xl text-heading">{name}</h2>
            <ul className="space-y-3">
              {link && <PickItem title={link.label} url={link.url} note={link.note} />}
              {items.map((item) => <PickItem key={item.title} {...item} />)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

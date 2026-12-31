import type { ReactNode } from 'react'
import MoverArt from '../components/MoverArt'
import PageHeader from '../components/PageHeader'
import { mover } from '../config/mover'
import { paths } from '../config/paths'

const steps = [
  { name: 'library', detail: 'see your photos and videos, biggest first. filter by type or date, go through them one at a time, and choose what happens to each one.' },
  { name: 'action', detail: 'choose your drive. you can also change what happens to a lot of items at once.' },
  { name: 'review', detail: 'a dry run. see what will happen to every item before anything changes, and change your mind if you want.' },
  { name: 'progress', detail: 'it works in batches and reads every copy back to check it. your mac asks you before anything is deleted.' },
  { name: 'done', detail: 'see what was copied, what was deleted, what wasn’t, and where your copies are.' },
]

const actions = [
  { name: 'move', detail: 'copies it to your drive. it stays in photos too, so this doesn’t free up any space.' },
  { name: 'move & delete', detail: 'copies it to your drive, checks the copy, then deletes it from photos.' },
  { name: 'delete', detail: 'deletes it from photos without copying it anywhere. imm keeps no copy, so once it leaves recently deleted, it’s gone.' },
]

const keys = [
  { name: 'arrow keys', detail: 'go to the next or previous one.' },
  { name: 'a, s, d', detail: 'move, move & delete, or delete.' },
  { name: 'x', detail: 'leave it alone after all.' },
  { name: 'space', detail: 'play or pause a video.' },
  { name: 'p', detail: 'turn autoplay on or off. it starts off.' },
  { name: 'm', detail: 'mute the video.' },
  { name: 'return, f, esc', detail: 'make it bigger, fill the screen, or go back.' },
]

const limits = [
  'with icloud photos on, deleting a photo here deletes it from icloud and all your devices. you have up to 30 days to get it back from recently deleted.',
  'photos that are only in icloud get downloaded as they’re copied, so stay online.',
  'one drive is one copy. drives fail, so keep a second one.',
  'it only reads the library called “photos library” in your pictures folder.',
  'it has no account, no tracking and never uploads anything.',
]

const firstOpen = [
  'open the app once. macos says it can’t check it. click done, not move to trash.',
  'go to system settings, then privacy & security, and scroll down to security.',
  'click open anyway, then type your mac password. the button goes away after about an hour.',
  'if it can’t read your photos, turn it on in privacy & security, under full disk access, then quit and reopen it.',
  'the first time you review, your mac asks to let imm use photos. say yes to full access.',
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="mb-4 font-display text-3xl text-heading text-balance">{title}</h2>
      {children}
    </section>
  )
}

export default function Mover() {
  return (
    <article className="text-lg">
      <PageHeader title="imm" back={{ label: 'projects', to: paths.work }}>
        icloud media mover: a mac app that moves big photos and videos off your mac and icloud, onto a drive you own.
      </PageHeader>
      <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div>
          <p><a href={mover.downloadUrl} className="button">download for mac</a></p>
          <p className="mt-3 max-w-sm text-content-secondary">
            free, {mover.downloadSize}, for macs with apple silicon (m1 or later) and macos 13 to 26. it won’t run on intel macs, and i’ve only tested it on macos 26.{' '}
            <a href={mover.sourceUrl} className="text-link">source code</a>
          </p>
          <p className="mt-3 max-w-sm text-content-secondary">
            it’s an early version, and its tests only use made-up photo libraries. keep a backup.
          </p>
        </div>
        <MoverArt />
      </div>
      <figure className="mt-14">
        <img
          src={mover.screenshot.src}
          width={mover.screenshot.width}
          height={mover.screenshot.height}
          alt="the library step in imm: a list of videos with their dates and sizes, marked to move or delete, next to a large view of one."
          className="h-auto w-full rounded-xl border border-border"
        />
        <figcaption className="mt-2 text-base text-content-secondary">the first step, with made-up photos.</figcaption>
      </figure>
      <Section title="how it works">
        <ol className="grid gap-x-10 gap-y-6 md:grid-cols-2">
          {steps.map(({ name, detail }, i) => (
            <li key={name} className="border-t border-border pt-3">
              <b>{i + 1}. {name}</b>
              <br />
              {detail}
            </li>
          ))}
        </ol>
      </Section>
      <Section title="move or delete">
        <dl className="max-w-prose space-y-4">
          {actions.map(({ name, detail }) => (
            <div key={name}>
              <dt><b>{name}</b></dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="go through them with your keyboard">
        <dl className="grid max-w-prose grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          {keys.map(({ name, detail }) => (
            <div key={name} className="contents">
              <dt><b>{name}</b></dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-prose">
          it gets the next few videos ready before you reach them. videos that are only in icloud don’t play here. you see a picture instead.
        </p>
      </Section>
      <Section title="the first time you open it">
        <p className="mb-4 max-w-prose">apple hasn’t checked this app, so your mac will stop it once.</p>
        <ol className="max-w-prose list-decimal space-y-2 pl-6">{firstOpen.map((step) => <li key={step}>{step}</li>)}</ol>
        <p className="mt-4"><a href="https://support.apple.com/en-us/102445" className="text-link">what apple says about this</a></p>
      </Section>
      <Section title="before you delete anything">
        <ul className="max-w-prose list-disc space-y-2 pl-6">{limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>
      </Section>
      <p className="mt-14 text-base text-content-secondary">
        made by me, not by apple. icloud, photos and mac are apple’s trademarks.
      </p>
    </article>
  )
}

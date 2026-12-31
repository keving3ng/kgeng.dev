import type { ReactNode } from 'react'
import MoverArt from '../components/MoverArt'
import PageHeader from '../components/PageHeader'
import { mover } from '../config/mover'
import { paths } from '../config/paths'

const steps = [
  { name: 'scan', detail: 'it lists your photos and videos, biggest first.' },
  { name: 'pick', detail: 'filter by type or date, or grab the oldest ones. look at each one, and mark what should go.' },
  { name: 'move', detail: 'it copies them to your drive in small batches, then reads every copy back to check it.' },
  { name: 'delete', detail: 'it checks the copies again, then your mac asks you first. or keep them in photos too.' },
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
  'when you first copy, your mac asks to let imm use photos. say yes to full access.',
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
            free, {mover.downloadSize}, for macos 13 to 26. made for apple silicon and intel, but only tested on apple silicon with macos 26.{' '}
            <a href={mover.sourceUrl} className="text-link">source code</a>
          </p>
          <p className="mt-3 max-w-sm text-content-secondary">
            it’s an early version, and so far i’ve only tested it with made-up photo libraries. keep a backup.
          </p>
        </div>
        <MoverArt />
      </div>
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

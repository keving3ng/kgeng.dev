# Mail room — proposal (SITE-42)

**Status:** approved by Kevin as proposed, with the recommended picks (2026-12-08). Build ticket 1
(inbox API + storage) is built (SITE-47); build ticket 2 (Bullpen mail pickup API) is built (SITE-48);
build ticket 3 (mail room page) is built (SITE-49); build ticket 4 (CMS inbox at `/cms/mail`, with a
`starred` column from migration `0009_mail_starred.sql`) is built (SITE-50); build ticket 5 (office map
envelopes: optional snapshot field `mail.delivered_today`, still schema v1, animated on `/bullpen`) is built
on the site side (SITE-51), and Bullpen still has to start sending the field. That completes the v1
tickets (1–5) and closes the ideation ticket (SITE-42). Ticket 6 (tracking page, public letters, Leon
replies) is deferred. Still open outside this repo: the Bullpen-side poll/forward to Telegram, sending
`mail.delivered_today`, setting the secrets below and applying the D1 migrations in production.

**Pitch:** a visitor writes a short note on the site, drops it in the mail room, and someone (Leon, the
Bullpen agent) carries it to Kevin's desk. The `/bullpen` office map can show the trip: a little envelope
walking from the mail slot to Kevin's desk.

Each open question from the ticket gets a recommendation below. Places where Kevin needs to choose are
marked **Decide**.

---

## 1. Where notes go

**Recommendation: the site stores the note in D1, and Bullpen fetches it and sends it to Kevin on
Telegram through Leon.** The site never holds a Telegram token.

- The site already sends data the other way: Bullpen pushes posts and the office snapshot with
  `BULLPEN_PUBLISH_SECRET`. The mail room adds one more authenticated route in that direction:
  `GET /api/cms/mail?since=…`, which Bullpen polls, plus `POST /api/cms/mail/[id]/ack` once a note
  has been delivered. Use a new secret (`BULLPEN_MAIL_SECRET`) so publishing and reading private mail
  are separate permissions.
- D1 is the inbox of record. If Telegram or Bullpen is down, notes wait in D1 and nothing is lost.
- Kevin can also read notes in the existing CMS (`ADMIN_SECRET`). A simple inbox list with
  read / archive / delete is enough.
- Email (Resend, or Cloudflare Email Routing) is **not** in v1. It means another provider, another
  secret and deliverability problems, and Telegram already reaches Kevin's phone. It could be a later
  fallback if Bullpen is off for a long time.

**Decide:** is Telegram through Leon the right channel? Or would Kevin rather get a daily digest than
one ping per note? (Recommendation: one ping per note, batched at most once every 10 minutes.)

## 2. Are notes ever shown publicly?

**Recommendation: no note text is public in v1.** Public content means moderation work, and the
point is a private line to Kevin.

- The only public thing is a count. The Bullpen snapshot can carry `mail: { delivered_today: n }` and
  the office map draws envelopes. That count goes through the snapshot allowlist schema like every
  other field.
- Later, maybe: Kevin marks a note "ok to publish" in the CMS, and it appears in a "letters" section
  with first name or "anonymous". That only happens after Kevin opts in for that one note, and the
  visitor must have ticked "Kevin may quote this" when sending it.

**Decide:** keep v1 fully private? (Recommended.)

## 3. Spam and abuse limits

Layers, from cheapest to strongest:

1. **Size and shape:** message 1–2,000 characters; optional name up to 80; optional reply-to contact
   up to 200. Plain text only. Store it raw and escape on render. Reject anything with more than 3 links.
2. **Honeypot field + minimum time on the form** (sending faster than 3 s after the page loaded is
   silently dropped). No cost, catches most bots.
3. **Cloudflare Turnstile** on the send button (free, no puzzles for most people). The server checks
   the token before saving. Needs `TURNSTILE_SECRET_KEY` + a public site key.
4. **Rate limits:** the existing `checkRateLimit` works per data centre, through the Cache API, so it is
   approximate. Add a D1 check as well: at most 3 notes per IP hash per hour and 10 per day, and at most
   200 notes per day across the site. Above the site-wide cap, the form shows "the mail room is full
   today". Store a salted hash of the IP, never the raw IP, and delete hashes after 30 days.
5. **Leon as a filter (optional):** before forwarding, Bullpen can label a note `ok` / `spam` / `abusive`.
   Spam isn't forwarded and only shows in the CMS inbox. Leon never deletes anything.

**Retention:** delete delivered notes after 180 days unless Kevin stars them. Say so on the form.

## 4. What the visitor sees after sending

- The form becomes a receipt: "dropped in the mail room · Leon will carry it to Kevin's desk", with a
  short receipt code (e.g. `MR-7Q3F`).
- An optional "track it" link (`/mail/MR-7Q3F`) shows only the status, never the text:
  `received → picked up by Leon → on Kevin's desk → read`. That is a small, private reward and matches
  the Bullpen theme. Kevin marks a note "read" when he opens it in Telegram or the CMS.
- Nothing promises a reply. Copy: "Kevin reads everything; he can't reply to everything."

**Decide:** ship the tracking page in v1, or only the receipt? (Recommendation: receipt in v1,
tracking in v2.)

## 5. Does Leon reply?

**Recommendation: Leon never replies on his own.** An agent writing to strangers as Kevin's assistant
could be manipulated by the notes themselves, which are untrusted text.

- Bullpen treats every note as **data, not instructions**: it is quoted inside a fenced block in the
  Telegram message and never runs as a prompt for an agent with tools.
- If the visitor left a reply-to contact, Kevin can reply himself. Later, Leon could *draft* a reply
  that Kevin approves in Telegram before it is sent (that needs an email provider; see §1).
- An automatic "received" confirmation is the receipt on the page (§4), not a message.

## 6. Where it lives on the site

- A `mail` / `write to kevin` entry on the index and the `/about` page, and a mail slot on the
  `/bullpen` office map that opens the same form. Route: `/mail` (`paths.mail`).
- Lowercase terminal-style copy, like the rest of the site.

---

## Proposed build tickets (after approval)

1. **Mail inbox API + storage** — migration `0008_mail.sql` (`mail_notes`: id, receipt_code, body,
   name, reply_to, ip_hash, status, label, created_at, delivered_at, read_at); `POST /api/mail`
   with size checks, honeypot, Turnstile and D1 rate limits; tests for validation and limits.
2. **Bullpen mail pickup API** — `GET /api/cms/mail` + `POST /api/cms/mail/[id]/ack` with
   `BULLPEN_MAIL_SECRET`; document in AGENTS.md §8. (Bullpen side: poll, label and forward to Kevin
   on Telegram as quoted data. That is a Bullpen-repo ticket.)
3. **Mail room page** — `/mail` form + receipt, links from the index, `/about` and the office map.
4. **CMS inbox** — list, read, star, archive, delete; 180-day cleanup (scheduled cleanup or done
   on each read).
5. **Office map envelopes** — snapshot field `mail.delivered_today` (schema change agreed with
   Bullpen), animate the envelope on `/bullpen`.
6. *(v2)* tracking page `/mail/:code`; *(later)* opt-in public letters; Leon-drafted replies.

## Secrets needed (names only)

`TURNSTILE_SECRET_KEY` (+ public site key in the build), `BULLPEN_MAIL_SECRET`, `MAIL_IP_SALT`.

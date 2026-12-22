# RoleCall

A job-search tracker that answers one question fast: **a recruiter is calling, who is it?**
Every application, its status, the recruiter and the notes from the last call are one search away, on the phone and on the computer.

**[Live demo](https://job-tracker-mocha-ten.vercel.app)**: press "כניסה כאורח" (enter as a guest). No sign-up, and the account comes filled with a made-up job hunt.

The interface is in Hebrew, right to left.

![The jobs page](docs/jobs.jpg)

<p>
  <img src="docs/call-card.jpg" width="260" alt="A job's card on a phone, with call, WhatsApp and email buttons">
  <img src="docs/week.jpg" width="260" alt="The week's calendar and what needs attention, on a phone">
</p>

## What it does

- **Search during a call** by company, name or a few digits of the phone number, and open the job's card: the role, the timeline, prepared answers, and one-tap call, WhatsApp and email.
- **What needs attention**: interviews, follow-ups and applications with no answer, sorted by urgency, with a weekly calendar and a morning push notification.
- **AI tools** (Claude API): fill in a job from a pasted posting, research the company, prepare for the call, draft an email, and a chat assistant that can suggest a status change. A suggestion only takes effect when the user approves it.
- **CV versions**: which version went to which job, and how far each one got.
- **Works like an app** on the phone: installs to the Home Screen, bottom navigation, swipe gestures, light and dark display, adjustable text size.

## Built with

| | |
|---|---|
| App | Next.js 16 (App Router, Server Actions, Cache Components), React 19, TypeScript |
| Data | PostgreSQL (Neon), Prisma |
| Sign-in | Better Auth: password, Google, anonymous guest accounts |
| AI | Claude API: structured output, streaming, web search, tool use |
| Styling | Tailwind CSS 4 and plain CSS |
| Tests | Vitest |
| Hosting | Vercel, with a daily cron job for the reminders |

## How it's organized

```
src/app          pages, API routes and Server Actions
src/components   the interface
src/lib          the logic, as pure functions with tests next to them
prisma           database schema and migrations
```

A few decisions worth a look:

- **Every query is scoped to the signed-in user.** Server Actions check the session, validate the input with zod, and filter every `where` by `userId`.
- **The page loads all its data once** and searches it in the browser, so results appear while typing, in the middle of a call.
- **Days are plain `YYYY-MM-DD` strings in Israel time**, and "today" always comes from the server, so the server and the browser never disagree about the date.
- **Phone numbers and email addresses from a job's contact fields are not sent to the AI**, and accounts have a daily limit of requests.
- **Guest accounts are separate** from each other and are deleted after a week.

## Running it locally

You need Node.js 22 or later and a PostgreSQL database.

```bash
npm install
cp .env.example .env        # then fill it in; the file explains each value
npx prisma migrate deploy
npm run dev
```

```bash
npm test
npm run lint
npm run build
```

# Updates and Support

A web app that lets a family going through a hard time post updates once.

What the app should do lives in `spec/`, starting with `spec/MASTER_SPEC.md`. How Claude sessions work on it lives in `CLAUDE.md`.

## Stack

- **Frontend:** Vite + React + TypeScript, in `src/`
- **API:** Vercel serverless functions in `api/`, with the logic they call in `server/`
- **Database:** Postgres via Prisma 7; schema in `prisma/schema.prisma`
- **Hosting:** Vercel, with a Neon Postgres database from the Vercel marketplace
- **Photos and video notes:** Cloudinary stores them; the browser uploads straight to it. Both use `CLOUDINARY_URL`. Production and previews must be different Cloudinary accounts.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`)

## First-time setup

1. Use the pinned Node version (24):
   ```bash
   nvm install
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create the local databases (uses the Homebrew Postgres on your Mac):
   ```bash
   createdb updates_dev && createdb updates_test
   ```
4. Copy `.env.example` to `.env` and replace `USER` with your Postgres user name (on your Mac, your login name).
5. Apply the schema to the dev database:
   ```bash
   npm run db:migrate
   ```

## Everyday commands

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app locally at http://localhost:3000, frontend and API together, via the Vercel CLI. Emails are printed to this terminal instead of sent. Needs a one-time `npx vercel login` and `npx vercel link`. |
| `npm run typecheck` | Type-checks everything. |
| `npm test` | Runs all tests. |
| `npm run test:unit` | Runs the fast unit tests only. |
| `npm run test:integration` | Runs the tests that use the real test database. |
| `npm run build` | Builds the production frontend into `dist/`. |
| `npm run db:migrate` | Creates and applies a migration after editing `prisma/schema.prisma`. |
| `npm run family:create` | Creates a family and its family members, prompting for each detail, and prints the family's address. It asks first whether the family is invite-only (no community question; family members add supporters by email), which can't be changed later. Uses `DATABASE_URL`. |
| `npm run family:rename` | Gives a family a new display name, address, or both, asking before changing anything. The old address stops working at once. Uses `DATABASE_URL`. |
| `npm run email:test -- you@example.com` | Sends one test email through Resend. Needs `RESEND_API_KEY` and `EMAIL_FROM` set for that command. |

## Working on a change

1. Create a branch: `feature/...`, `fix/...`, or `chore/...`.
2. Before pushing, run `npm run typecheck` and `npm test`.
3. Open a pull request. CI must pass before it can merge, and Vercel posts a preview link on the PR.
4. Merging to `main` deploys to production.

## Deployment

Vercel deploys `main` to production and every pull request to a preview URL.

**Domains:** production is `orbul.com`. The older `updates.orbul.com` stays on the project, set in Vercel → Settings → Domains to redirect to `orbul.com` with the path kept, so old links still reach the app.

**Previews share one database with no real data.** All previews use the Neon branch `preview`, which was created schema-only: it has production's tables but none of its rows. It holds a fictional test family and whatever is added while testing. Real families' data exists only in production.

**Migrations run during the Vercel build.** Vercel runs the `vercel-build` script, which applies pending migrations (`prisma migrate deploy`) before building the frontend. A PR's preview applies its migrations to the `preview` branch, and merging to `main` applies them to production. Migrations use Neon's direct connection, `DATABASE_URL_UNPOOLED`; the running app uses the pooled `DATABASE_URL`. Because production migrates before the new code is live, keep migrations backward-compatible with the code already running.

**Never roll production back past the groups release** (PRs #63 and #64). Code from before it doesn't know about update audiences, so once any family has a group it would show group-only updates to everyone. Fix forward instead.

**Photos and video notes share `CLOUDINARY_URL`.** Use two Cloudinary accounts: one for Production, and one for Preview and local work. Previews run unmerged code, so the preview account's key must never be pasted into Production. In each account, open Settings → Upload and delete any unsigned upload preset the account came with. When `CLOUDINARY_URL` is set, "Add photos" uploads to that account. Grey placeholders already saved stay grey.

**Environment variables in Vercel:**

| Variable | Where it comes from |
| --- | --- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Production: set by the Neon integration. Preview: set by hand to the `preview` branch's pooled and direct connection strings. |
| `RESEND_API_KEY` | A Resend API key with sending access. Production and Preview. |
| `EMAIL_FROM` | `Updates and Support <updates@mail.orbul.com>`. Production and Preview. |
| `APP_URL` | The production address, `https://orbul.com`. Production only; previews use their own deployment address. |
| `ROOT_FAMILY_SLUG` | Optional. The address of the family shown at the site's root, `/`. Production: the real family's address, kept only in Vercel. Preview: `testfamily-preview`, so each preview's root shows the test family. |
| `FAMILY_REDIRECTS` | Optional. Old family addresses that lead to current ones, as `old=new` pairs separated by commas. Production only. |
| `CLOUDINARY_URL` | Photos and video notes. The Cloudinary API environment variable, `cloudinary://key:secret@cloud`, from Cloudinary → Settings → API Keys. One Cloudinary account for Production, a different one for Preview and local work. Don't paste the preview account's key into Production. If this is already set for videos, real photos turn on with that same account. |
| `CLOUDINARY_FOLDER` | Where this app's videos go in Cloudinary: `updates-and-support/production` for Production, `updates-and-support/preview` for Preview. Keeps them apart from each other and from other projects in the same Cloudinary environment. Photos use a per-family folder instead, and ignore this. |
| `PHOTO_PLACEHOLDERS` | Optional. `1` turns on grey placeholder photos that upload nothing, only when `CLOUDINARY_URL` is unset. If `CLOUDINARY_URL` is set, new photos are real uploads even when this is `1`; placeholders already saved stay grey. Preview only; production ignores it even if set. |

**Checking a pull request's preview** needs four local settings in `.env` (see `.env.example`): `PREVIEW_FAMILY_EMAIL`, the preview branch's two connection strings, and Vercel's bypass secret. The `preview` commands need Node 24 and stop with a reminder to run `nvm use` on any other version. Vercel keeps its own copies of the connection strings Sensitive, so they can't be pulled from there.

1. `npm run preview:seed` makes sure the two test families exist on the preview database, with `PREVIEW_FAMILY_EMAIL` as the family member of each: The Test Family at `testfamily-preview`, with a community question (answer: Biscuit), and the invite-only Okafor Family at `testinvite-preview`. Run it after a preview has finished building. It refuses to touch a database that holds any other family.
2. `npm run preview` prints the branch's preview address and the test family's link, and, with `VERCEL_AUTOMATION_BYPASS_SECRET` in your `.env`, checks the test family's gate through Vercel's preview login. The address is the branch's own (`…-git-<branch>-…`), which always shows its latest push, so a sign-in there lasts for the whole pull request.
3. `npm run preview:sign-in` does the same and also prints a sign-in link for the test family member, created directly in the preview database so no email is sent. Each link works once, within 15 minutes; open it and press Sign in. Never paste one into a pull request: the repository is public. Add `-- --invite-only` (`npm run preview:sign-in -- --invite-only`, or `npm run preview -- --invite-only`) for the invite-only family instead. A checkout from before the invite-only family existed refuses to sign in once the preview database holds it; merge `main` into that branch first.

**Creating or recreating the preview database** (for example, after a PR with a migration is abandoned, or two open PRs change the schema):

1. In Neon, delete the `preview` branch if it exists, then create a new **schema-only** branch named `preview` from production.
2. Put its pooled and direct connection strings in Vercel's Preview `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, and in `.env` as `PREVIEW_DATABASE_URL` and `PREVIEW_DATABASE_URL_UNPOOLED`.
3. `npm run preview:baseline` records `main`'s migrations as applied. A schema-only branch copies production's tables but not Prisma's record of which migrations ran, so without this the next preview build tries to create every table again.
4. Redeploy the preview, then run `npm run preview:seed`.

**Creating a family in production:** run `npm run family:create` with `DATABASE_URL` set to the production connection string from the Neon console.

**Renaming a family in production:** copy the production connection string from the Neon console and run `DATABASE_URL="$(pbpaste)" npm run family:rename`. Everyone signs in again at the new address: supporters by answering the question, family members with Family sign-in. To keep links to the old address working, add `old=new` to `FAMILY_REDIRECTS` in Vercel's Production variables and redeploy. Real family addresses go only there, never in this repository.

**Giving a family its own domain:** for any family, whatever its mode. Copy the production connection string from the Neon console and run `DATABASE_URL="$(pbpaste)" npm run family:domain`, giving the family's address and the domain (leave the domain blank to clear it). Then add the domain in Vercel (Settings → Domains) and point DNS at it as the Vercel page says (DNS-only on Cloudflare); add `www.` too if you want it, set to redirect to the main one. The family's `/f/<slug>` address on the main site keeps working, but its emails link to the domain, and everyone signs in again there once, family members included. The family at `ROOT_FAMILY_SLUG` is unaffected. Real domains go only in the database and Vercel, never in this repository.

**Giving a group its own domain (a View):** only for an invite-only family, and the group must exist first. An admin adds the domain on the People page (Groups, "Give this group its own domain") and sets the View's name and color there. Then add the domain to the Vercel project (Settings → Domains) and point a CNAME for it at `cname.vercel-dns.com` (DNS-only on Cloudflare); until both are done the domain shows nothing from this app. Don't attach the family's own admin domain to the project while `ROOT_FAMILY_SLUG` names the existing family, since it would show that family at its root. To undo it, an admin removes the domain on the People page, and you remove it from Vercel. Real domains go only in the database and Vercel, never in this repository.

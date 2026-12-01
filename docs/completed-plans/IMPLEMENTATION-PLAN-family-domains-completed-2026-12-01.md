# Implementation plan: family domains

Bridges `spec/access.md` ("Family domains") and the code. One session's work. Settled with Melissa: operator-set only, family members sign in on the domain, the family's `/f/<slug>` address keeps working, Views are untouched.

## Steps

1. **Schema.** `Family.domain String? @unique`, plus a migration folder named to sort after `20261130000000_views`.
2. **`server/familyDomain.ts`** (new, plain functions):
   - `familyForHost(db, host)`: the family whose `domain` is the host, or null.
   - `setFamilyDomain(db, slug, input)`: `cleanDomainInput` (reused from `views.ts`), refuses the site's own hosts, a group's domain, another family's domain; `null` input clears it. Returns the stored domain.
   - `familyBase(family)`: `https://<domain>` when set, else `appUrl()`. Used for every email link.
3. **Host resolution.**
   - `server/http.ts` `familyContext`: when the host is a family's domain, the URL's family must be that family (else 404, before the cookie is read). Nothing is narrowed, and family sessions count. View behavior unchanged.
   - `api/root.ts`: a family domain's root shows that family.
   - `server/gate.ts` `home`: `"/"` on a family domain, like a View.
4. **Views side of the exclusivity.** `attachDomain` in `server/views.ts` also refuses a domain a family has, with the existing "That domain can't be used." reply.
5. **Emails.** Replace `appUrl()` with `familyBase(family)` for links in `people.ts`, `help.ts`, `inviteRequests.ts`, `gate.ts`, `auth.ts`, `notifications.ts`. A View's own domain still wins where it applies today. Home links use `/` on a family domain.
6. **Script** `scripts/set-family-domain.ts` and `npm run family:domain`: asks for the family's address and a domain (blank clears), confirms, prints the Vercel steps. README: Deployment section gets "Giving a family its own domain."

## Tests

Integration (real Postgres), each proved to fail with its rule removed:
- A family domain serves its family and 404s another family's address.
- A family member's session works on the family's domain, and still doesn't on a View's domain.
- A domain can't be set when a group or another family has it, and a group can't take a family's.
- With a domain set, sign-in, new-update, and unsubscribe links use it; with none, they use the site's address.
- Clearing a domain stops it being recognized.

Unit: `setFamilyDomain` cleaning reuses `cleanDomainInput`'s existing tests.

## Cut for speed

No admin screen, no tiers, no DNS verification, no redirect from the old address (it keeps working on purpose). All in `NEXT-SESSION.md`.

## Rollout

Merge, then run `npm run family:domain` against production (`DATABASE_URL="$(pbpaste)"`), add the domain in Vercel → Domains, point DNS (DNS-only), and sign in again on the new domain. The `ROOT_FAMILY_SLUG` family at the existing root is unaffected.

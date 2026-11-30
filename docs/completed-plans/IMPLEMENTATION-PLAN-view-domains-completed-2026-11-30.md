# Implementation plan: adding a View's domain from the People page

Builds the changed parts of [spec/access.md](spec/access.md#views) ("Setting one up," "Who may manage Views," and the matching stated limit), with the matching line in [spec/MASTER_SPEC.md](spec/MASTER_SPEC.md). One PR.

An admin gives a group a domain on the People page, and removes it there, instead of the operator running a script. The scripts go away.

## Approach

`server/views.ts` already has `normalizeDomain` (strict) and operator versions of `attachDomain` / `detachDomain` (by family address and group name). Replace the two functions with admin versions that take the person and a group id, put the cleaning of pasted input in front of `normalizeDomain`, and route them through the existing `PATCH groups/[id]` endpoint. The page gets a small form on a group card and a "Remove domain" button. On a View's host, `familyContext` already drops family sessions, so no admin request can arrive there; that stays true.

## Steps

Each step ends with `npm run typecheck` and its tests passing.

1. **`server/views.ts`.**
   - `normalizeDomain` keeps its rules but throws a `RequestError` (400) with a fixed message that never includes the input, and the new `cleanDomainInput` refuses input longer than 300 characters before any pattern runs.
   - `cleanDomainInput(raw: unknown): string`: a non-string is a 400. It trims, lowercases, drops a leading `scheme://` or `//`, anything from the first `/`, `?`, or `#`, anything up to the last `@`, a `:port`, and trailing dots, then runs `normalizeDomain`. Internationalized names give the same message, which says to use the `xn--` form.
   - `siteHosts()`: the hosts that are the site itself, which no View may take. It is the host of `appUrl()`, its `www.` form, and the hosts in `VERCEL_URL`, `VERCEL_BRANCH_URL`, and `VERCEL_PROJECT_PRODUCTION_URL` when set. Each is computed defensively (an unparseable `APP_URL` is skipped, never a 500). It deliberately doesn't refuse every `*.vercel.app`, so the project's own `*.vercel.app` address can be a View's domain while testing.
   - `attachDomain(db, person, groupId, input)`:
     - `requireAdmin`, then clean the input, then refuse a host in `siteHosts()` (400, "That domain can't be used.").
     - The family must be invite-only (403, "Only an invite-only family can have Views."), checked from the database.
     - One write: `updateMany` where `{ id, familyId: person.familyId, domain: null }`, setting the domain, the attached date, and clearing `viewName` and `accentColor`, so an add always starts fresh, even after a concurrent look change.
     - A unique-index violation is 409 "That domain can't be used." (the same words as the site's own address, so it doesn't say whether another family has it). On count 0, re-read the group by id and family: missing is 404, and one that has a domain is 409 "This group already has a domain. Remove it first."
     - Returns the stored domain.
   - `detachDomain(db, person, groupId)`: `requireAdmin`; one `updateMany` where `{ id, familyId }` clearing domain, attached date, name, and color; zero rows means 404. Removing from a group with no domain changes nothing. It doesn't require an invite-only family, so a leftover domain can always be cleared.
   - `setViewLook`'s write becomes `updateMany` where `{ id, familyId, domain: { not: null } }`, so a detach landing between its read and write can't leave a look on a group with no domain.
   - Delete the old operator `attachDomain` / `detachDomain`. `normalizeDomain` stays, and `server/views.test.ts` keeps its tests.
2. **`api/f/[slug]/groups/[id].ts`.** `domain` joins the PATCH changes. `body.domain === null` removes; anything else goes through `cleanDomainInput`, so a number or object is a 400 and never a removal. The "Send one of ..." message lists it.
3. **Remove the scripts and their references.** Delete `scripts/attach-view.ts` and `scripts/detach-view.ts`, `package.json`'s two `view:*` entries, and the two README table rows. Rewrite the README's Views paragraph: an admin adds a domain on the People page, then adds it in Vercel (Settings → Domains) and points a CNAME to `cname.vercel-dns.com` (DNS-only on Cloudflare), and keep the warning not to attach the family's own admin domain to the project while `ROOT_FAMILY_SLUG` names the existing family.
4. **`tests/integration/views.test.ts`.** `setUp` attaches through the new functions (`attachDomain(db, ana, neighbors.id, ...)`, and `chidi` for the Okafor group); its import changes; the "operator's domains" block is replaced by the tests below.
5. **People page (`groups.tsx`, `People.tsx`).**
   - `Groups` takes `inviteOnly` from the page and passes it to each card. A card with no domain, in an invite-only family, shows "Give this group its own domain": an input, an "Add domain" button, and the server's message under the input on failure, keeping the text typed.
   - A card with a domain keeps its look form and gains the text "This works once the domain is also added in Vercel (Settings → Domains) and its DNS has a CNAME to cname.vercel-dns.com," and a "Remove domain" button that opens the existing inline `Confirm`. Changing a domain means removing it and adding the new one.
   - Every change reloads the page's data, as the other group changes do.

## Tests

Unit tests in `server/views.test.ts`; integration tests in `tests/integration/views.test.ts`.

| Test | Guards |
| --- | --- |
| Unit: `cleanDomainInput` turns `https://Updates.Example.org/news/?a=1#x`, ` updates.example.org. `, `updates.example.org:8443/`, `user@Updates.Example.org`, and `//updates.example.org/` into `updates.example.org`; it refuses an empty string, a number, an object, a single label, an IP address, a name with a space, newline, or underscore, an IDN name, and a 301-character input, and no message contains the input | pasted input |
| A non-admin family member and a supporter are refused adding and removing, and the group is unchanged | who may manage |
| Another family's admin gets "not found" adding to this family's group, and removing from a group that has a domain, which is still there afterwards | families stay isolated |
| A non-admin removing from a group that has a domain is refused, and the domain is still there | who may manage |
| A family that isn't invite-only is refused adding, but can remove a leftover domain | Views only on invite-only |
| A group that already has a domain (adding a different one), and a domain another family's group has, are each refused and change nothing | domain rules |
| The site's own address is refused in the forms an admin might type: `https://SITE.example.org.:443/x`, `www.` of it, and the hosts in `VERCEL_URL` / `VERCEL_BRANCH_URL`; a `*.vercel.app` host that isn't one of those is accepted | own address |
| Adding while another admin deletes the group gives 404, not "already has a domain"; adding a domain clears a look left by a concurrent change | races |
| Through the `groups/[id]` endpoint: an admin adds then removes a domain; `domain: 5` and `domain: {}` are 400 and change nothing; a supporter is refused; a request on a View's host (an admin's session there) is 401 and changes nothing; the People page lists the domain | the endpoint |
| Removing clears the domain, name, and color, `viewForHost` stops recognizing it, and removing again changes nothing | removal |

**Prove each rule can fail.** Copy `server/views.ts` to the scratchpad first. Then remove, one at a time, `requireAdmin` in each of the two functions, the `familyId` in each write, the invite-only check, the own-address check, the cleaning step, and the `domain: null` condition on the add, and watch the matching test fail. Restore each. The removal tests target a group that has a domain, so a missing family check can't hide behind a no-op.

Before pushing, run `npm run typecheck` and `npm test`, and `npm test` again with `.env` moved aside and only `TEST_DATABASE_URL` set.

## Checking it in a browser

In a scratchpad server, as in `claude/lessons.md`, at 360px: paste a messy URL and see it stored cleaned, type a bad one and see the message with the text kept, add a domain another group has and see the message, remove a domain through the inline confirmation, and see that a non-admin family member's People page has no domain controls. On the preview, Melissa tries it on the invite-only test family.

## What we're cutting

- The page doesn't check that the domain reaches the site or that DNS is set up; it only says what to do.
- No edit-in-place for a domain; remove and add.
- Operator approval of domains, which self-serve signup would need (noted in the spec's stated limits). Because the operator scripts are gone, only a family's own admin can free a domain it claimed, or the operator with SQL.

## Results

Steps 1 to 5 are built; `npm run typecheck` and `npm test` pass (636 tests), also with `.env` moved aside. Each rule in the prove-it-can-fail list was removed in turn and its test failed, then the file was restored. One addition beyond the plan: a look change that finds no domain on the group (a removal landed since it read) answers 409 "This group has no domain."

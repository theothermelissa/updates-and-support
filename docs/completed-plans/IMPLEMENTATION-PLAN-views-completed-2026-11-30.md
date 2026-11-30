# Implementation plan: Views

Builds the "Views" sections of [spec/access.md](spec/access.md#views), with the matching lines in [spec/updates.md](spec/updates.md) and [spec/MASTER_SPEC.md](spec/MASTER_SPEC.md). One PR.

## Approach

Every API handler already gets its family and signed-in person from `familyContext` (`server/http.ts`), and every read of updates, notes, and reactions goes through `visibleUpdates(person)` (`server/audience.ts`). Views hook into those two places, so most handlers don't change. The ones that do: `gate`, `me`, `root`, `auth/request-link`, `auth/sign-in`, and `groups/[id]` (passing or using the View), and `invite-requests/index` (refusing on a View host).

1. **`familyContext` finds the View from the request's host** (`viewForHost`). On a View's host it:
   - answers 404 when the family the URL resolves to isn't the View's family, comparing **family ids**, not slug strings, because `findFamilyBySlug` follows `FAMILY_REDIRECTS`, so an old address of another family must not get through. This runs before the session cookie is read,
   - treats a family member's session as no session at all (`person: null`),
   - hands a supporter back as a `Reader`, which is a `Person` carrying `viewGroupId`.
2. **`visibleUpdates` narrows when `person.viewGroupId` is set**, checked before the family-member early return so even a family `Person` carrying it is narrowed. A supporter's existing rule stays as is, with the groups branch limited to the View's group **and** the existing membership test (verified, not removed). A supporter who isn't in the View's group then sees only Everyone and Public updates on it. Because the narrowing travels on the person, every function that already takes `person` (feed, one update, reactions, notes, wall) is narrowed without being edited, and none can forget it. Only code that re-reads the person from the database would lose it, and a test per entry point guards that.
3. **The look rides on existing responses.** `gate` and `me` return the View's name as `displayName` and add `accent`. The page already uses `displayName` for its heading, the navigation bar, and the tab title, so the frontend only applies the accent color.
4. **Links in emails come from the database**, never from the request: a View's stored domain, or `appUrl()`.

## Steps

Each step ends with `npm run typecheck` and its tests passing.

1. **Schema.** Migration adding to `Group`: `domain String? @unique`, `domainAttachedAt DateTime?`, `viewName String?`, `accentColor String?` (a key from the fixed set). Hand-written SQL, named to sort after the newest migration, per `claude/lessons.md`. Check there is no drift.
2. **`server/views.ts` and `src/lib/accent.ts`.**
   - `src/lib/accent.ts`: the fixed set of accent colors, as key, label, and hex, shared by server and page. Each hex reads at 4.5:1 or better under white text.
   - `normalizeDomain`: lowercase hostname, at least one dot, valid labels, a last label that isn't all digits (so no IP address), no scheme, path, port, or trailing dot.
   - `hostOf(req)`: the `host` header only, lowercased, port removed. No forwarded-host header, so a client has no second way to change whether a request counts as a View request. Vercel sets `host` to the requested domain; confirm on the first real domain.
   - `viewForHost(db, host)`: `{ groupId, familyId, domain, name, accent }` or null, and nothing else. It is the one source for `familyContext`, links, and `/api/root`.
   - `attachDomain` / `detachDomain`: refuse a family that isn't invite-only, a malformed domain, a domain already attached, a group that already has one (detach first), and the site's own host (`appUrl()`'s), since attaching it would turn the main site into a View and lock family members out; attaching sets `domainAttachedAt`.
   - `setViewLook(db, person, groupId, { name, accent })`: admin only, that family's own group, and only a group that has a domain. Name is trimmed, 1 to 100 characters, empty stores null. Accent must be in the set or null.
   - Where the look is needed, `{ displayName: view?.name ?? family.displayName, accent: view?.accent ?? null }` is written inline.
3. **`familyContext` and `visibleUpdates`.**
   - `familyContext` returns `{ family, person, view }`, with the rules above. Defense in depth: it nulls the person for a family member session on a View host even though no such cookie should exist.
   - `visibleUpdates` takes the narrowing from `person.viewGroupId`.
   - `/api/root` (which gains a database handle) returns the View's family on a View host (its home is `/`), else `ROOT_FAMILY_SLUG` as now.
   - `gateInfo` and `me` return the View's look; `gateInfo` also gets `home: "/"` and a `view: true` flag on a View host.
   - The refusal of invite requests on a View host lives in `server/inviteRequests.ts` (the View is passed in), so a test can call it directly.
4. **Sign-in on a View's host.**
   - `findUsableLink` **and `spendLink`** get a `supportersOnly` option that treats a family member's link as unusable before anything is spent. `signInWithLink` passes it to both calls, because it re-checks after locking the person's row: a supporter promoted to family member between the two checks must not get a family session on a View host. The sign-in handler turns it on for a View host, so a family link opened there isn't consumed and no family session is created.
   - `requestSignInLink` takes the View. A supporter gets a link to `https://<domain>` under the View's name (stored domains are always https). A family member, or no View, gets `appUrl()` and the family's name. The reply is unchanged.
5. **New-update emails** (`server/notifications.ts`). For a family that has Views, load them oldest first with the recipients' group ids. Load the Views and the recipients' memberships once per family, not once per recipient. For each supporter, use the first View (ordered by `domainAttachedAt`, then id) whose group they're in and on which the update shows (Everyone or Public, or its groups include that group). Its name, its domain for the site link, and its domain in both unsubscribe links. Family members, and supporters with no such View, get the family's name and address. A family with no Views adds no query.
6. **Operator scripts.** `scripts/attach-view.ts` and `scripts/detach-view.ts`, in the style of `rename-family.ts` (prompt, confirm, `DATABASE_URL`), and `npm run view:attach` / `view:detach`. Both print a reminder to add or remove the domain in the hosting project, and that Cloudflare records should be DNS-only. README: commands table and Deployment notes.
7. **People page.** `groupsView` returns `domain`, `viewName`, and `accentColor` (family members only, since it's the admin People page). `groups/[id].ts` PATCH accepts a fourth change, `view: { name, accent }`, calling `setViewLook`. In `groups.tsx`, a group with a domain shows its domain, a name box, color swatches, and Save.
8. **Page.** After the gate fetch in `FamilyPage`, apply `accent` to `--primary` and `--primary-foreground` on the document root, and clear them when there is none. `Gate.tsx` hides "Request an invite" when `view` is true.

## Tests

Integration tests against real Postgres in `tests/integration/views.test.ts`, calling handlers with a fake request carrying `host` (as `groups.test.ts` does). Unit tests are fast and need no database.

| Test | Guards |
| --- | --- |
| A supporter in groups A and B, on A's host, reads Everyone, Public, and A updates, and not B-only or Family-members-only; on the family's own host they read A and B | the narrowing (`visibleUpdates`) |
| A supporter in group B only, on A's host, reads only Everyone and Public updates, not A-only ones | the narrowing keeps the membership test |
| On A's host, fetching, reacting to, listing notes on, and leaving a note on a B-only update all give the same status and body as a random unknown id on that route (updates and notes say different things, so each route is compared with its own baseline); the wall and the feed's live check leave it out | every entry point is narrowed |
| A family member with a real session row, on a View host, gets 401 from `me`, the feed, and the wall; a family member's sign-in link there is refused and its `usedAt` stays empty; a supporter promoted to family member after the first link check is refused by `spendLink` | family members never sign in on a View |
| Another family's slug, and an old address redirected to another family (`FAMILY_REDIRECTS`), on a View's host is 404 for `gate`, `me`, the feed, and public updates | families stay isolated by host |
| A View's name and accent appear only for requests on its host; gate and `me` elsewhere return the family's name and no accent; no response on a View host contains a group's own name | Views don't leak group names |
| Sign-in link requested on a View host: a supporter's goes to the stored domain under the View's name; a family member's goes to `appUrl()`; an unknown email gets the same reply and no email; a forged host that matches no View gets `appUrl()` | link base comes from the database |
| New-update email: the oldest eligible View is chosen; a B-only update for someone in A and B uses B's; a family member and a supporter with no View get the family's; someone in A for a B-only update gets the family's; no email names a group | the email rule |
| Invite request on a View host is refused | the cut |
| `setViewLook`: a non-admin and another family's admin are refused; a group without a domain is refused; bad name or accent is refused | who may manage Views |
| `attachDomain`: refuses a family that isn't invite-only, a duplicate, and a malformed domain; `detachDomain` clears it; deleting a group makes its host unrecognized | operator rules |
| Unit: `normalizeDomain` (IP address, trailing dot, port, scheme), `hostOf` (uppercase, port), accent contrast | pure logic |

**Prove each access test can fail.** Copy `audience.ts`, `http.ts`, and `auth.ts` to the scratchpad first. Then remove, one at a time, the narrowing in `visibleUpdates`, its membership test on the View's group, the family-id check, the family-member refusal, `supportersOnly` in each of the two places, and the stored-domain link, and watch the matching test fail. Restore each and note it here. Watch for the patterns in `claude/lessons.md`: a test that takes a path that never reaches the rule, and a backstop that masks it (the nulled family person masks `supportersOnly`, so assert the link's `usedAt` directly).

Before pushing, run `npm run typecheck` and `npm test`, then `npm test` again with `.env` moved aside and only `TEST_DATABASE_URL` set, since handlers read `DATABASE_URL`.

## Checking it in a browser

- **Locally**, in a scratchpad server like the one in `claude/lessons.md`, with a View attached to `view.test` and Chromium started with `--host-resolver-rules="MAP view.test 127.0.0.1"`. Check at 360px: the branded sign-in page, the accent color, the narrowed feed, and that a family member can't sign in there. Emails link to `https://view.test`, which the local server doesn't serve, so check the generated link in a test rather than opening it.
- **On the preview**, Melissa needs a real hostname, because a preview has only its own addresses. Steps for her at the PR: assign a spare subdomain to this branch in Vercel, run `view:attach` against the preview database for it, and open it. If that proves impractical, the same check happens after merge on production against a throwaway domain before any real family uses it. I'll raise it if it blocks.

## What we're cutting

Stated in the spec and recorded in `NEXT-SESSION.md`: logo, "Request an invite" on a View's domain, View-specific welcome and confirmation emails. Also cut for speed:

- One extra indexed lookup per API request to find the View. Add a cache if request volume shows it.
- No admin preview of how a View looks; the admin opens the domain.
- The People page doesn't warn that an unattached group has no look to set; the fields appear only once the operator attaches a domain.

## Order of work

Steps 1 to 5 and their tests first (all of the access logic), then 6 to 8. If the session runs short, ship through step 6: the operator can attach a domain and Views already narrow and send emails; only the name and color settings and their page remain, and a View without them falls back to the family's name and the default color.

## Results

Steps 1 to 8 are built and `npm run typecheck` and `npm test` pass (628 tests), also with `.env` moved aside.

**Removal proofs.** Each rule was removed in turn and the matching test failed, then the file was restored: the narrowing in `visibleUpdates`; its membership test on the View's group; the family-id check in `familyContext`; the family-member refusal in `familyContext`; the `supportersOnly` refusal in `findUsableLink`; `supportersOnly` in `spendLink`; the stored-domain link base; the invite-request refusal; the "update shows on this View" check for emails; and the invite-only guard in `viewForHost`. Two removals first survived, and each got a test:
- `spendLink`'s option was masked by the first check in `signInWithLink`. A test now holds the person's row lock, promotes them while their sign-in waits, and releases it, so the second check is the only thing in the way.
- Nothing tested the invite-only guard in `viewForHost`.

**Existing test changed.** The People page's group list now carries `domain`, `viewName`, and `accentColor`, so `groups.test.ts`'s exact-shape expectation includes them.

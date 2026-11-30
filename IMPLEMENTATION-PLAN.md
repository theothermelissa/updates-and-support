# Implementation plan: Views

Builds the "Views" sections of [spec/access.md](spec/access.md#views), with the matching lines in [spec/updates.md](spec/updates.md) and [spec/MASTER_SPEC.md](spec/MASTER_SPEC.md). One PR.

## Approach

Every API handler already gets its family and signed-in person from `familyContext` (`server/http.ts`), and every read of updates, notes, and reactions goes through `visibleUpdates(person)` (`server/audience.ts`). Views hook into those two places, so no handler changes.

1. **`familyContext` finds the View from the request's host** (`viewForHost`). On a View's host it:
   - answers 404 when the slug in the URL isn't that View's family,
   - treats a family member's session as no session at all (`person: null`),
   - hands a supporter back as a `Reader`, which is a `Person` carrying `viewGroupId`.
2. **`visibleUpdates` narrows when `person.viewGroupId` is set** to Everyone, Public, and updates that include that group. Because the narrowing travels on the person, every function that already takes `person` (feed, one update, reactions, notes, wall) is narrowed without being edited, and none can forget it. Only code that re-reads the person from the database would lose it, and a test per entry point guards that.
3. **The look rides on existing responses.** `gate` and `me` return the View's name as `displayName` and add `accent`. The page already uses `displayName` for its heading, the navigation bar, and the tab title, so the frontend only applies the accent color.
4. **Links in emails come from the database**, never from the request: a View's stored domain, or `appUrl()`.

## Steps

Each step ends with `npm run typecheck` and its tests passing.

1. **Schema.** Migration adding to `Group`: `domain String? @unique`, `domainAttachedAt DateTime?`, `viewName String?`, `accentColor String?` (a key from the fixed set). Hand-written SQL, named to sort after the newest migration, per `claude/lessons.md`. Check there is no drift.
2. **`server/views.ts` and `src/lib/accent.ts`.**
   - `src/lib/accent.ts`: the fixed set of accent colors, as key, label, and hex, shared by server and page. Each hex reads at 4.5:1 or better under white text.
   - `normalizeDomain`: lowercase hostname, at least one dot, valid labels, no scheme, path, or port.
   - `hostOf(req)`: first value of `x-forwarded-host`, else `host`, lowercased, port removed.
   - `viewForHost(db, host)`: the group, its family, and its look, or null.
   - `attachDomain` / `detachDomain`: refuse a family that isn't invite-only, a malformed domain, or a domain already attached; attaching sets `domainAttachedAt`.
   - `setViewLook(db, person, groupId, { name, accent })`: admin only, that family's own group, and only a group that has a domain. Name is trimmed, 1 to 100 characters, empty stores null. Accent must be in the set or null.
   - `lookOf(family, view)`: `{ displayName, accent }`.
3. **`familyContext` and `visibleUpdates`.**
   - `familyContext` returns `{ family, person, view }`, with the rules above. Defense in depth: it nulls the person for a family member session on a View host even though no such cookie should exist.
   - `visibleUpdates` takes the narrowing from `person.viewGroupId`.
   - `/api/root` returns the View's family on a View host (its home is `/`), else `ROOT_FAMILY_SLUG` as now.
   - `gateInfo` and `me` use `lookOf`, `gateInfo` gets `home: "/"` and a `view: true` flag on a View host, and the invite request endpoint refuses on a View host.
4. **Sign-in on a View's host.**
   - `findUsableLink` gets a `supportersOnly` option that treats a family member's link as unusable before anything is spent. The sign-in handler passes it on a View host, so a family link opened there isn't consumed and no family session is created.
   - `requestSignInLink` takes the View. A supporter gets a link to the View's domain under its name. A family member, or no View, gets `appUrl()` and the family's name. The reply is unchanged.
5. **New-update emails** (`server/notifications.ts`). For a family that has Views, load them oldest first with the recipients' group ids. For each supporter, use the first View whose group they're in and on which the update shows (Everyone or Public, or its groups include that group). Its name, its domain for the site link, and its domain in both unsubscribe links. Family members, and supporters with no such View, get the family's name and address. A family with no Views adds no query.
6. **Operator scripts.** `scripts/attach-view.ts` and `scripts/detach-view.ts`, in the style of `rename-family.ts` (prompt, confirm, `DATABASE_URL`), and `npm run view:attach` / `view:detach`. Both print a reminder to add or remove the domain in the hosting project, and that Cloudflare records should be DNS-only. README: commands table and Deployment notes.
7. **People page.** `groupsView` returns `domain`, `viewName`, and `accentColor` (family members only, since it's the admin People page). `groups/[id].ts` PATCH accepts a fourth change, `view: { name, accent }`, calling `setViewLook`. In `groups.tsx`, a group with a domain shows its domain, a name box, color swatches, and Save.
8. **Page.** After the gate fetch in `FamilyPage`, apply `accent` to `--primary` and `--primary-foreground` on the document root, and clear them when there is none. `Gate.tsx` hides "Request an invite" when `view` is true.

## Tests

Integration tests against real Postgres in `tests/integration/views.test.ts`, calling handlers with a fake request carrying `host` (as `groups.test.ts` does). Unit tests are fast and need no database.

| Test | Guards |
| --- | --- |
| A supporter in groups A and B, on A's host, reads Everyone, Public, and A updates, and not B-only or Family-members-only; on the family's own host they read A and B | the narrowing (`visibleUpdates`) |
| On A's host, fetching, reacting to, listing notes on, and leaving a note on a B-only update all give the same "not found" as an unknown one; the wall and the feed's live check leave it out | every entry point is narrowed |
| A family member's valid session cookie, and a family member's sign-in link, are refused on a View host without the link being spent | family members never sign in on a View |
| A request for another family's slug on a View's host is 404 | families stay isolated by host |
| A View's name and accent appear only for requests on its host; gate and `me` elsewhere return the family's name and no accent; no response on a View host contains a group's own name | Views don't leak group names |
| Sign-in link requested on a View host: a supporter's goes to the stored domain under the View's name; a family member's goes to `appUrl()`; an unknown email gets the same reply and no email; a forged host that matches no View gets `appUrl()` | link base comes from the database |
| New-update email: the oldest eligible View is chosen; a B-only update for someone in A and B uses B's; a family member and a supporter with no View get the family's; no email names a group | the email rule |
| Invite request on a View host is refused | the cut |
| `setViewLook`: a non-admin and another family's admin are refused; a group without a domain is refused; bad name or accent is refused | who may manage Views |
| `attachDomain`: refuses a family that isn't invite-only, a duplicate, and a malformed domain; `detachDomain` clears it; deleting a group makes its host unrecognized | operator rules |
| Unit: `normalizeDomain`, `hostOf` (case, port, two values), accent contrast | pure logic |

**Prove each access test can fail.** Copy `audience.ts`, `http.ts`, and `auth.ts` to the scratchpad first. Then remove, one at a time, the narrowing in `visibleUpdates`, the slug check, the family-member refusal, `supportersOnly`, and the stored-domain link, and watch the matching test fail. Restore each and note it here. Watch for the patterns in `claude/lessons.md`: a test that takes a path that never reaches the rule, and a backstop that masks it (the nulled family person masks `supportersOnly`, so assert the link's `usedAt` directly).

Before pushing, run `npm run typecheck` and `npm test`, then `npm test` again with `.env` moved aside and only `TEST_DATABASE_URL` set, since handlers read `DATABASE_URL`.

## Checking it in a browser

- **Locally**, in a scratchpad server like the one in `claude/lessons.md`, with a View attached to `view.test` and Chromium started with `--host-resolver-rules="MAP view.test 127.0.0.1"`. Check at 360px: the branded sign-in page, the accent color, the narrowed feed, and that a family member can't sign in there.
- **On the preview**, Melissa needs a real hostname, because a preview has only its own addresses. Steps for her at the PR: assign a spare subdomain to this branch in Vercel, run `view:attach` against the preview database for it, and open it. If that proves impractical, the same check happens after merge on production against a throwaway domain before any real family uses it. I'll raise it if it blocks.

## What we're cutting

Stated in the spec and recorded in `NEXT-SESSION.md`: logo, "Request an invite" on a View's domain, View-specific welcome and confirmation emails. Also cut for speed:

- One extra indexed lookup per API request to find the View. Add a cache if request volume shows it.
- No admin preview of how a View looks; the admin opens the domain.
- The People page doesn't warn that an unattached group has no look to set; the fields appear only once the operator attaches a domain.

## Order of work

Steps 1 to 5 and their tests first (all of the access logic), then 6 to 8. If the session runs short, ship through step 6: the operator can attach a domain and Views already narrow and send emails; only the name and color settings and their page remain, and a View without them falls back to the family's name and the default color.

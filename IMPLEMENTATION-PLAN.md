# Implementation plan: adding a View's domain from the People page

Builds the changed parts of [spec/access.md](spec/access.md#views) ("Setting one up," "Who may manage Views," and the matching stated limit), with the matching line in [spec/MASTER_SPEC.md](spec/MASTER_SPEC.md). One PR.

An admin gives a group a domain on the People page, and removes it there, instead of the operator running a script. The scripts go away.

## Approach

The server already has `normalizeDomain` (strict) and `attachDomain` / `detachDomain` (operator, by family address and group name). Replace the two functions with admin versions that take the person and a group id, put the cleaning of pasted input in front of `normalizeDomain`, and route them through the existing `PATCH groups/[id]` endpoint. The page gets a small form on a group card and a "Remove domain" button.

## Steps

Each step ends with `npm run typecheck` and its tests passing.

1. **`server/views.ts`.**
   - `cleanDomainInput(raw: unknown): string`: throws a 400 `RequestError` for anything that isn't a string or doesn't clean to a valid domain. It trims, lowercases, drops a leading `scheme://`, anything from the first `/`, `?`, or `#`, any `user@`, a `:port`, and trailing dots, then runs `normalizeDomain`. Its messages are plain sentences, shown under the box.
   - `attachDomain(db, person, groupId, input)`: `requireAdmin`; clean the input; refuse the site's own host (400); the family must be invite-only (403, "Only an invite-only family can have Views."); the group must be the family's own (404); refuse a group that already has a domain (409, "This group already has a domain. Remove it first."); store it with `updateMany` where the group's domain is still null, so a race can't overwrite one. A duplicate domain, caught as the unique-index error, is 409 "That domain is already in use." Returns the stored domain.
   - `detachDomain(db, person, groupId)`: `requireAdmin`; the group must be the family's own (404); clear domain, attached date, name, and color together. Removing a domain from a group that has none changes nothing.
   - Delete the operator versions and `normalizeDomain`'s only other caller (the scripts).
2. **`api/f/[slug]/groups/[id].ts`.** `domain` joins the PATCH changes: a string adds the domain, `null` removes it. The "Send one of ..." message lists it.
3. **Remove the scripts.** Delete `scripts/attach-view.ts` and `scripts/detach-view.ts`, their two `package.json` entries, and their README rows. Rewrite the README's Views paragraph: how an admin adds a domain on the People page, what to do in Vercel and DNS afterward (add the domain in Settings → Domains, CNAME to `cname.vercel-dns.com`, DNS-only on Cloudflare), and keep the existing warning not to attach the family's own admin domain to the project while `ROOT_FAMILY_SLUG` names the existing family.
4. **People page (`groups.tsx`, `People.tsx`).**
   - `Groups` takes `inviteOnly` from the page and passes it to each card. A card with no domain, in an invite-only family, shows "Give this group its own domain": an input, an "Add domain" button, and the server's message under the input on failure, keeping the text typed.
   - A card with a domain keeps its look form and gains the text "This works once the domain is also added in Vercel (Settings → Domains) and its DNS has a CNAME to cname.vercel-dns.com," and a "Remove domain" button that opens the existing inline `Confirm`. Changing a domain means removing it and adding the new one.
   - Every change reloads the page's data, as the other group changes do.

## Tests

Integration tests in `tests/integration/views.test.ts` (replacing the operator's-domains block and the `setUp` calls that used the old signature), and a unit test for `cleanDomainInput`.

| Test | Guards |
| --- | --- |
| Unit: `cleanDomainInput` turns `https://Updates.Example.org/news/?a=1#x`, ` updates.example.org. `, `updates.example.org:8443/`, and `user@Updates.Example.org` into `updates.example.org`, and refuses an empty string, a number, a single label, an IP address, a name with a space or underscore | pasted input |
| A non-admin family member and a supporter are refused adding and removing, and the group is unchanged | who may manage |
| Another family's admin gets "not found" for this family's group, adding or removing | families stay isolated |
| A family that isn't invite-only is refused | Views only on invite-only |
| A group that already has a domain, a domain another group has, and the site's own address are each refused, and nothing changes | domain rules |
| A pasted URL is stored cleaned; a bad input leaves the group unchanged and its message is shown | cleaning |
| Through the `groups/[id]` endpoint: an admin adds a domain and then removes it; a supporter is refused; the People page lists it | the endpoint |
| Removing clears the domain, name, and color, `viewForHost` stops recognizing it, and removing again changes nothing | removal |

**Prove each rule can fail.** Copy `server/views.ts` to the scratchpad first. Then remove, one at a time, `requireAdmin` in each of the two functions, the family check on the group, the invite-only check, the own-address check, and the "no domain yet" guard, and watch the matching test fail. Restore each. Mind the lesson about a backstop masking a rule: the unique index would hide a missing "already has a domain" guard only for the same domain, so the test for it uses a different domain.

Before pushing, run `npm run typecheck` and `npm test`, and `npm test` again with `.env` moved aside and only `TEST_DATABASE_URL` set.

## Checking it in a browser

In a scratchpad server, as in `claude/lessons.md`, at 360px: paste a messy URL and see it stored cleaned, type a bad one and see the message with the text kept, add a domain already used and see the message, remove a domain through the inline confirmation, and see that a non-admin family member's People page has no domain controls. On the preview, Melissa tries it on the invite-only test family.

## What we're cutting

- The page doesn't check that the domain reaches the site or that DNS is set up; it only says what to do.
- No edit-in-place for a domain; remove and add.
- Operator approval of domains, which self-serve signup would need (noted in the spec's stated limits).

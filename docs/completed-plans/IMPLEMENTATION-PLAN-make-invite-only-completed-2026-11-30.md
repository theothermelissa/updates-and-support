# Implementation plan: making a family invite-only

Builds [spec/access.md](spec/access.md#making-a-family-invite-only), with the matching line in [spec/MASTER_SPEC.md](spec/MASTER_SPEC.md). One PR.

An admin of a family with a community question can make it invite-only, once and for good, from the People page.

## Approach

`changeQuestion` (`server/people.ts`) already takes the gate lock, edits the family, and signs out the supporters without a verified email (`unverifiedSessions`). Conversion is the same shape: one transaction under `lockGate` that sets `inviteOnly`, clears the question and answers, and deletes those sessions. `answerGate` already reads the accepted answers under the same lock, so once conversion commits, the old answer is no longer accepted, even for a request that loaded the family before.

## Steps

Each step ends with `npm run typecheck` and its tests passing.

1. **`server/people.ts`: `makeInviteOnly(db, person)`.**
   - `requireAdmin(person)`.
   - One transaction, `lockGate` first, with the gate's `QUEUE` options. Re-read the family under the lock; if it is already invite-only, refuse with 409 "This family is already invite-only." and change nothing.
   - Update the family: `inviteOnly: true`, `question: ""`, `acceptedAnswers: []`.
   - `session.deleteMany({ where: unverifiedSessions(person.familyId) })`, returning the count as `signedOut`.
   - No emails, and nothing else changes.
2. **`api/f/[slug]/invite-only.ts`.** `POST`, like `question.ts`: `familyContext`, 401 when signed out, `makeInviteOnly`, reply `{ signedOut }`, errors through `sendRequestError`. A new API file needs a restart of any running `vercel dev`.
3. **People page (`People.tsx`).** For a family that isn't invite-only, a **Make this family invite-only** section after the community question's. It shows the spec's text with the count of devices without a verified email (`devicesWithoutVerifiedEmail`, already on the page), a **Make invite-only** button, and the existing inline `Confirm` that repeats the count. On success the page reloads, so the family's navigation, People page, and "Request an invite" all reflect the new kind at once. A failure shows under the button.
4. **Tests** (below).

## Tests

Integration tests in `tests/integration/inviteOnlyConversion.test.ts`, calling server functions and the endpoint handler against real Postgres.

| Test | Guards |
| --- | --- |
| An admin converts: the family is invite-only with an empty question and no answers; sessions of an anonymous reader and of a supporter with an unverified email are gone; the sessions of a verified supporter and of a family member remain; `signedOut` counts exactly the deleted ones; people, supporters, groups, updates, notes, reactions are unchanged; no email is sent | the conversion |
| A verified supporter still reads an Everyone update afterward | updates stay readable |
| A non-admin family member and a supporter are refused and the family is unchanged; another family's admin changes nothing here | who may do it |
| Converting a family that is already invite-only gives 409 and changes nothing | one-way |
| After converting, `answerGate` refuses with a freshly loaded family, and with a stale family object loaded before (still `inviteOnly: false`) the old correct answer is "wrong", not "joined" | answers stop working at once |
| A supporter who gave an email without confirming it signs back in with a sign-in link; a reader with no email has no way in | who can return |
| An answer given at the same moment: with the gate lock held in the test, an answer queued first joins and is then signed out by the conversion; one queued after the conversion is refused | the race |
| Through the endpoint: an admin gets 200 and `{ signedOut }`; a supporter and a signed-out request are refused | the endpoint |

**Prove each rule can fail.** Copy `server/people.ts` to the scratchpad first. Then remove, one at a time, `requireAdmin`, the gate lock, the session deletion, the already-invite-only guard, and the clearing of the answers, and watch the matching test fail. Restore each. The stale-family test is what makes clearing the answers matter, and the race test is what makes the lock matter.

Before pushing, run `npm run typecheck` and `npm test`, and `npm test` again with `.env` moved aside and only `TEST_DATABASE_URL` set (the endpoint test sets `DATABASE_URL` itself).

## Checking it in a browser

In a scratchpad server, as in `claude/lessons.md`, at 360px with a seeded question family: the section, its count, the inline confirmation, and, after confirming, the reloaded People page showing "Requests to join"-style invite-only sections and no question; the signed-out page showing the sign-in box with "Request an invite"; the domain box now on a group card.

## What we're cutting

- No notice to readers, since the app has no address for the anonymous ones; the spec tells the family to warn them first.
- No way back to a question, by design.
- The conversion isn't undoable and isn't recorded anywhere beyond the family's new kind.

## Results

Built as planned, plus three changes from the plan's review. `npm run typecheck` and `npm test` pass (647 tests), also with `.env` moved aside.

- `changeQuestion` re-checks `inviteOnly` under the gate lock, so a question change that passed its early check can't write answers back into a family converted a moment later.
- `checkAnswer` reads `inviteOnly` under the lock and refuses without recording an attempt, so no answer works for an invite-only family whatever its row holds or whichever copy of the family a request loaded.
- `signInWithVerifyLink` checks the answer and signs in in one transaction under the gate lock, as `answerGate` does. Its old two-transaction form could finish after a conversion, but only for someone who had just verified their email, who is meant to stay signed in anyway, so no test tells the two forms apart; the change keeps both paths alike.
- The in-transaction admin check replaces `requireAdmin`, which it made redundant and would have hidden from the tests.

Each rule was removed in turn and a test failed: the in-transaction admin check, the gate lock, the session deletion, the already-invite-only guard, the clearing of the answers, the `changeQuestion` re-check, and the `checkAnswer` guard. A browser check at 360px showed the section with its count, the inline confirmation, the reloaded People page with no question and with the domain box on a group card, and the signed-out page with the sign-in box and "Request an invite".

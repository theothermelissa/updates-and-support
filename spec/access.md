# Access

Who can get into a family's site, how they get in, and how the family controls it. Everything in this spec is enforced on the server and covered by integration tests. Whoever may see an update may also see its photos and captions, and no one else (see [updates.md](updates.md#photos)).

## Families

A family has:

- a **display name**, such as "Sam's Updates" or "The Rivera Family". It heads the family's pages, is the browser tab's title on them, and names the family in emails, in phrases like "Sam's Updates has a new update."
- a **slug**: the family's address. The family's site lives at `/f/<slug>`. A new family's slug is a name plus an 8-character random suffix, such as `rivera-k3f9m2xq`. The suffix keeps family addresses from being guessed or listed.
- optionally a **domain** of its own, such as `updates.rivera.example`, that serves its site (see "Family domains")
- a **community question** and one or more **accepted answers**, unless the family is invite-only (see "Invite-only families")
- its family members, supporters, groups, and updates

The operator creates a family with a script, giving the display name, whether the family is invite-only, the question and accepted answers (for a family that isn't), and the name and email of each family member (at least one). The script prints the family's address. A family is invite-only from the day it's created, or becomes so later when one of its admins makes it so (see "Making a family invite-only"). It never goes back.

The operator can rename a family with another script, giving a new display name, a new slug, or both.
- A new slug is words of lowercase letters and numbers joined by single hyphens, such as `for-sam`, and no other family may have it.
- It may leave out the random suffix (see "Stated limits").
- The old address stops working at once, unless the operator redirects it (below). Either way, everyone signs in again at the new address.

Two settings name real families, so they live in the hosting's settings rather than in this repository:

- **`ROOT_FAMILY_SLUG`** makes the site's root address, `/`, that family's home page.
  - Its own address's home page moves to `/`, and its notification emails link there.
  - Its other pages, such as sign-in and confirmation links and the People page, stay under its own address.
  - Without the setting, `/` shows "not found."
- **`FAMILY_REDIRECTS`** keeps old addresses working after a rename, as `old=new` pairs separated by commas.
  - A page at an old address moves to the same page at the new one, keeping a link's token.
  - The server treats requests to an old address as the new one, so one-click unsubscribe links in old emails still work.

Each email belongs to at most one person in a family: someone is either a family member or a supporter there, never both. A supporter who has only answered the question has no name or email (see "Joining"); one who leaves a note has a name but may have no email.

A visit to `/f/<slug>` for a slug that does not exist, and isn't redirected, shows the same generic "not found" page as any other unknown address.

### Family domains

A family can have a **domain**: a hostname of its own, such as `updates.rivera.example`, that serves its whole site. It is for a family that wants its own address. The family's `/f/<slug>` address keeps working beside it. The operator sets or clears it with a script, giving the family's address and the domain; no one inside the app can. (Cleaning the domain and the refusals are as for a View's domain, see "Views".)

- **The domain is the family's front door.** On it, the site's root, `/`, is the family's home page, as for a family shown at the site's root (see "Families"), and its other pages sit under the family's address. A request naming any other family's address gets "not found."
- **Everyone signs in there as they do elsewhere**, family members included. Sessions are per host, so each person signs in again once on the new domain, and the family's address and the domain never share a session.
- **Nothing is narrowed.** A family's domain shows exactly what its own address shows to the same person. Only a View's domain narrows what's shown (see "Views").
- **Any family can have one**, community-question or invite-only.
- **A domain belongs to one place.** The server refuses a domain that another family or a group (as a View's domain) has, and the site's own addresses, and the family keeps at most one. Clearing a family's domain stops it being recognized at once. A hostname that somehow belongs to both a family and a group is served as neither: "not found."
- **Hosting is still by hand.** Setting a domain doesn't make it work: it works once the domain has also been added to the hosting project and its DNS points there. Until then it shows nothing from this app.
- **Emails use it.** Every email to the family's people, family members and supporters, links to the domain rather than the site's own address, whichever address the request that sent it came to: sign-in, welcome, confirmation, invite-request, help-offer, and new-update emails, and their unsubscribe links. A View's emails still use the View's domain (see "Emails"). Links in emails sent before the domain was set keep working at the family's address.

## Invite-only families

An invite-only family has no community question and no anonymous readers. Every supporter is someone the family added, and everyone signs in by email. The rest of this spec applies except where this section says otherwise; everything about the community question (joining by answering, wrong-answer limits, the confirmation page's question, changing the question, and the device count) doesn't.

- **The signed-out page.** A visitor who isn't signed in sees the family's display name, a line saying the site is private and that people who've been invited can sign in with their email, and an email box with a "Send me a sign-in link" button. It sends a magic link exactly as "Sign in by email" does (see "Magic links"), and says "Check your email" whether or not the email is known. Below it, a "Request an invite" link opens the request form (see "Requesting an invite"). Nothing else about the family appears, except its public updates, if it has any (see [updates.md](updates.md#public-updates)), below the box.
- **No answers.** The server refuses every answer to an invite-only family's gate, and refuses to give it a question or answers, whatever the request says. The confirmation page never offers a question there; once confirmed, it links to the signed-out page.
- **Adding a supporter.** A family member adds supporters on the People page as described in "Added by a family member," with one difference: the welcome email carries a **sign-in link**, not a confirmation link. It says the family added them, with the link, and says that it works once and expires in 7 days, and that after that they can sign in any time at the family's address with their email. Using it signs them in and marks their email verified, like any magic link. Removing the supporter cancels it, as it does every unused link.
- **The People page** has no community question section and no count of devices without a verified email. Removing a supporter's confirmation doesn't mention changing the answer, because removal alone keeps them out.
- **Audiences.** An invite-only family always chooses who sees each update, including before it has any groups (see [updates.md](updates.md#audience)).
- **Notifications.** An admin's notification checkbox covers requests to join too, and reads "Email me about new updates and requests to join" (see "Requesting an invite" and "Admins").

### Making a family invite-only

An admin of a family that has a community question can make it invite-only, once and for good. A family that is already invite-only can't be made one again, and no family can go back to a question.

**Where.** The People page's **Make this family invite-only** section, after the community question's. It says: "Readers will no longer be able to get in by answering the question. Only people you've added can sign in, by email. This can't be undone." and, as that section does for a change of answers, how many devices are signed in without a verified email: "N devices will be signed out. Anyone on your list with an email can sign back in by email; anyone else needs to be added by email." Its **Make invite-only** button asks for an inline "Yes / Cancel" confirmation that repeats the count.

**What it does**, in one step that takes the gate lock (see "Wrong-answer limits"):

- The family becomes invite-only, and its question and accepted answers are deleted.
- Every supporter in the family who doesn't have a verified email is signed out, including everyone reading without one, as changing the answers does (see "Changing the community question"). Supporters with a verified email and family members stay signed in.
- Nothing else changes: its people, supporters, groups, updates and their audiences, notes, reactions, photos, videos, ways to help, and settings are as they were. An update shared with Everyone stays so, and now means every supporter the family has added. No emails are sent.

**Afterward**, the family follows "Invite-only families": the signed-out page has the sign-in box and "Request an invite" in place of the question, and the server refuses every answer. A supporter who has an email on their record, verified or not, can get a sign-in link from the box at once, which verifies it as any magic link does. A reader who never gave an email can't sign in; they stay on the lists of reactions and notes they left, unnamed, and the family can add them by email as it would anyone. An answer given at the same moment as the change is either checked before it and signed out with everyone else, or refused.

Only an admin of that family can do this; the server refuses anyone else, and refuses a family that is already invite-only.

### Requesting an invite

Someone who hasn't been added can ask the family to add them. The signed-out page's "Request an invite" link opens a form with a **name** (1 to 100 characters), an **email**, and an optional **message** (up to 500 characters, plain text). Submitting it never signs anyone in and never gives access: it only tells the family.

Whatever the email belongs to, the reply is the same: "Thanks. If the family approves, you'll get an email at that address." It promises nothing else, and never says whether the email is known, or whether anything was stored or sent. What happens behind it depends on the email:

- **No one in the family, no pending request:** the request is stored and the family is told (see "Telling the family").
- **A pending request already:** nothing changes and no one is told again. The name and message from the first request stand.
- **A supporter or family member who hasn't been removed:** nothing is stored, and the email gets a sign-in link as "Send me a sign-in link" would (see "Magic links"), under the same limit of 5 an hour per email.
- **A removed supporter or family member:** nothing is stored and nothing is sent.

Requests are limited, and refused with the same reply as any other except where noted:

- **Per network:** 5 stored requests an hour from one network (see "Wrong-answer limits" for what a network is). Beyond that, nothing is stored and the reply is the same as above.
- **Pending cap:** at most 50 requests wait at once. When the family is at the cap, the form says "Requests are closed right now. Please contact the family." and stores nothing. That reply doesn't depend on the email, so it reveals nothing about who is known. A current member who types their own email there gets the same reply and no sign-in link; the regular sign-in box still works.
- **Expiry:** a request is deleted 30 days after it was made. Expired requests are cleared whenever a new request is made, so they never count toward the cap, and approving, declining, or listing never shows one.

A request is not a person: it has no record in the family's people, no session, and no groups, so it can read nothing and appears nowhere except the People page's "Requests to join" section. Only family members ever see a request's name, email, or message; the server sends them to no one else. Only an invite-only family takes requests; the server refuses the form for any other family.

#### Telling the family

When a request is stored, every admin of that family who hasn't been removed and has notifications on gets an email saying only that someone asked to join the family, with a link to the People page and one to turn notifications off. It carries no name, email, or message, since emails are forwarded and shown in lock-screen previews. If it can't be sent, the request is still stored.

#### Approving and declining

The People page of an invite-only family has a **Requests to join** section above the supporter lists, shown only when it has requests, oldest first, each with the name, email, message, and when it was made, and **Approve** and **Decline** buttons. Declining asks for an inline confirmation. Nothing is sent to the requester when a request is declined.

**Approve** adds them as a supporter exactly as "Added by a family member" does: the same record, the same welcome email with the 7-day sign-in link, in Everyone and in no groups, and the name they gave. The family adds them to groups afterward in the Groups section. The request is deleted. If the person has meanwhile been added by hand, or become a family member, or been removed, approving changes nothing about them, deletes the request, and says so, as the matching case in "Added by a family member" does. Approving and declining take turns: of two family members acting on the same request at once, one succeeds and the other is told the request is gone.

Only an admin of that family can see, approve, or decline its requests; the server refuses anyone else, and another family's requests behave like IDs that don't exist.

## Supporters

### Joining

A visitor to a family's address who is not signed in sees the **gate**: the family's display name, the community question, and an answer box. No update content, supporter names, or family member names appear on the gate or in any response to a visitor who has not signed in, except a family's public updates (see [updates.md](updates.md#public-updates)), which carry the family's display name and no person's.

A correct answer signs the visitor in on that device at once and shows the feed. Nothing else is asked first: they become a supporter with no name or email. Each correct answer from a device that isn't signed in creates a new supporter this way, so one person who answers on a phone and on a laptop counts as two.

### Getting notification emails

Giving an email is optional, and reading never waits on it. A signed-in supporter without an email sees a prompt at the top of the feed: "Get an email when there's a new update," with an "Add your email" button. The button opens a form that asks for their name and email and says the family will see both. If they already have a name, it's filled in, and they can change it (see "Changing your name"). "Cancel" closes the form and leaves their name as it was. The prompt stays until they give an email.

What happens depends on whom the email already belongs to in this family:

- **No one:** the name and email go on the supporter's own record, unverified, and a verification email is sent with a link to the confirmation page (see "Confirming an email"). The page tells them to check their email. Notifications start once the email is verified: they confirm it, or a family member verifies it for them (see "Managing supporters"). If the email can't be sent, the email is still added; the supporter can verify later by signing in by email.
- **A supporter or family member:** nothing changes, and the name typed in the form is not saved. The email is never attached to the supporter's record, because knowing the answer must not let anyone act as someone else. Instead that address gets a magic link (see "Magic links"), and the page says the email is already on the family's list and has been sent a link to sign in. Using the link signs them in on that device as the person who owns the email. Until then, they keep reading.
- **A removed supporter or family member:** nothing changes and nothing is sent; the page says "This email can't join this family's updates. Please contact the family." They can still read, because they answered the question (see "Stated limits").

A supporter who already has an email can't change it this way.

### Added by a family member

An admin can add a supporter directly, by name and email, on the People page, so the supporter never has to find the family's address and answer the question unprompted. The form reminds the family member to double-check the email.

What happens depends on whom the email already belongs to in this family:

- **No one:** a new supporter is created, unverified, with notifications on. They get a welcome email naming the family and saying the family added them to its updates, with a link to the confirmation page (see "Confirming an email"). If the email can't be sent, they are still added.
- **A supporter:** nothing changes and no email is sent; the page says they're already a supporter.
- **A removed supporter:** nothing changes and no email is sent; the page says they were removed and can be restored from the removed list.
- **A family member, current or removed:** nothing changes and no email is sent; the page says that email belongs to a family member.

An added supporter receives no notification emails until their email is verified, either by confirming it or by a family member verifying it (see "Managing supporters"), so a mistyped address gets one welcome email and nothing more unless a family member verifies it.

### Confirming an email

Verification and welcome emails link to a confirmation page with a "Confirm my email" button. Pressing the button marks the email verified. The button, rather than the link alone, keeps email security scanners that open links from confirming on the person's behalf.

After confirming:

- **Signed in to this family on this device:** the page says "Thanks for confirming your email" with a button to the feed.
- **Not signed in:** the page says "Thanks for confirming your email" and, if the link can still sign this supporter in, shows the family's community question; otherwise it links to "Sign in by email." A correct answer signs the supporter in on that device, as the person the link was sent to, and shows the feed. Answers count toward the same wrong-answer limits as the gate.

A confirmation link lasts 7 days. Confirming works any number of times while the link lasts, even after the link has been used to sign in; signing in with it works once. Only a supporter can sign in this way: if the person has since become a family member or been removed, the link does nothing. Because these emails are the kind people leave in their inbox or forward, the link alone never signs anyone in; whoever uses it must also know the answer.

### Answer matching

An answer is correct if it matches any of the family's accepted answers after both are normalized: lowercased, surrounding whitespace removed, inner runs of whitespace collapsed to one space, and a leading "the " removed.

### Wrong-answer limits

The answer box has a small set of plausible values, so wrong answers are capped:

- **Per browser:** 5 wrong answers per hour.
- **Per network:** 30 wrong answers per hour. A network is one IPv4 address, or one IPv6 `/64` block, since a single home connection on IPv6 can use many addresses within its block. This limit is deliberately looser, because many real supporters can share one IP address on hospital, school, or mobile-carrier networks.

When a limit is reached, the gate says "Too many attempts. Please try again later." and refuses answers until the hour has passed.

### Returning on a new device

Answering the question on a new device gets a supporter reading there at once, as a new supporter without an email (see "Joining"). A supporter who has given an email can instead use "Already joined? Sign in by email" on the gate. They enter their email and get a magic link (see "Magic links"), unless they have been removed. Using the link signs them in on that device as themselves, with their notification settings, and marks their email verified.

### Signing out and notifications

A signed-in supporter can sign out on the current device. Once they've given an email, they can turn notification emails off or back on, with "Email me when there's a new update" above the feed. Family members have the same checkbox, which for an admin of an invite-only family also covers requests to join (see "Admins"). Every notification email lets its recipient, supporter or family member, turn notifications off without signing in (see [updates.md](updates.md#notifications)).

## Family members

### Signing in

Family members always sign in by magic link. The family's gate offers "Family sign-in," which asks for an email. If the email belongs to anyone in that family who hasn't been removed, a magic link is sent (see "Magic links"). The page says "Check your email" whether or not the email is known.

A family member never needs to answer the community question.

Family members get notification emails for updates other family members post, from the moment they're added, without verifying their email (see [updates.md](updates.md#notifications)). A promoted supporter keeps the notification setting they had, unless they had been removed: removal turned their notifications off, so being added as a family member turns them back on. A restored family member keeps the setting they had before removal.

### Adding family members

Any admin can add another family member by name and email, on the People page. The form has a **"Can manage people and settings"** checkbox, unchecked, which makes the new family member an admin (see "Admins"); the server refuses a request that doesn't say yes or no. The new family member gets an email saying they've been added to the family's updates, with a magic link to sign in (see "Magic links"). The email says that once the link expires, they can sign in any time with "Family sign-in." If the email can't be sent, they are still added.

What happens depends on whom the email already belongs to in this family:

- **No one:** a new family member is created.
- **A supporter:** the supporter is **promoted**. The same record becomes a family member with the name just entered and the admin choice just made, and all of their sessions end, so they sign in again with a family member's session. If they had been removed, promotion also restores them. A promoted supporter leaves every group (see "Groups").
- **A removed family member:** they are restored, with the name just entered and the admin choice just made.
- **A current family member:** nothing changes, including whether they're an admin, and no email is sent; the page says they're already a family member.

### Removing family members

Any admin can remove another family member from the People page, after confirming. A family member cannot remove themselves, and a family always keeps at least one admin: the server refuses a removal or demotion that would leave none, even if two happen at the same moment.

Removal works as it does for supporters: it ends the person's sessions, cancels their unused sign-in links, and keeps the record, marked removed, so their email can't sign in or be given by a supporter. Updates they wrote stay, still showing their name. Removed family members aren't listed; adding their email again restores them.

### Admins

A family member is either an **admin** or not. Admins manage the family: they do everything on the People page that changes anything, which is adding, removing, restoring, and verifying people, choosing who is an admin, groups, the community question, the privacy banner, public updates and their banner, the note reaction set, and "New updates allow notes," and they see and answer requests to join (see "Requesting an invite"). A family member who isn't an admin can do everything else a family member can: see every update, post, edit, and delete any update, leave and delete notes, post and resolve requests on How to help, remove offers, and write the family's message there. Their notes are marked "Family," and they sign in and get notification emails like any family member, except the email about requests to join, which only admins get.

- **At least one admin.** A family always keeps one: the server refuses a removal or demotion that would leave none, even if two happen at the same moment.
- **Who is an admin.** Family members the operator's script creates are admins. An admin chooses it when adding a family member (see "Adding family members"), and can change it for any family member, themselves included, with an **Admin** switch on that person's row on the People page, which only admins see. A change applies to the person's next request: they stay signed in, and an admin who turns off their own switch finds the People page read-only when it next loads.
- **What a non-admin sees on the People page.** Read-only lists of the family's family members (name and email) and of its supporters who have an email (name, email, phone number, whether the email is verified, whether notifications are on, and when they joined). No forms, buttons, removed list, device count, groups, community question, privacy banner, or settings. The server doesn't send them those things and refuses the actions. The menu still links to the page. They still choose audiences when posting, so the post form lists the family's groups for them as it does for admins.
- **Notifications.** Their notification checkbox reads "Email me when there's a new update," as every other reader's does. An admin's, on an invite-only family, also covers requests to join (see "Notifications" under "Invite-only families").

## Magic links

Magic links are how supporters with an email sign in as themselves on a new device, and how family members always sign in.

- The email contains a link to a page with a "Sign in" button. Pressing the button spends the link and signs the person in. The link alone never signs anyone in, because email security scanners open links before the recipient does.
- A link expires 15 minutes after it is sent and can be used once.
- Only a hash of the link's token is stored. The token sits after the `#` in the link, which browsers never send to a server, so it never appears in request logs.
- Requests are limited to 5 per email address per hour, so the form cannot be used to flood someone's inbox.
- A link signs the person in to the one family it was sent for, as whoever owns that email there. "Family sign-in" and "Already joined? Sign in by email" send the same link, so a supporter who uses the family form simply signs in as a supporter.

## Sessions

- Signing in creates a session tied to one person in one family. The browser holds a random token in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie; the server stores only its hash.
- Supporter sessions last 180 days. Family member sessions last 30 days, because they can change content.
- Every request for family data checks the session against the database. Removing a person ends all of their sessions immediately.
- A browser can be signed in to more than one family at once, each with its own session. Signing in to a family ends the browser's previous session for that family, if it had one.

## Changing your name

Anyone signed in to a family can change their own name, and only their own. The new name replaces the one on their record. It has to be 1 to 100 characters after trimming; they can't clear it. Notes, reactions, and updates show the name on the author's record, so the new name appears on everything they've already left, not only on what they write next. A family member's notes stay marked "Family," which follows their role and not the name they choose.

Three places save a name:

- **The navigation bar's menu**, on every page signed in to the family. "Edit name" sits with "Signed in as," above the line, once they have a name. It opens a dialog with the name filled in, and a line saying this is the name people see for them. "Save" stores it. "Cancel" leaves it as it was.
- **Leave a note.** The dialog's name field is filled in, and they can change it. The name is saved when the note is, and not if they cancel or the note isn't saved (see [updates.md](updates.md#leaving-a-note)).
- **The feed's email form.** A supporter adding an email can change the name in that form. The name is saved only when they changed it and the email is added to their record. If they leave the name as it was, or the email already belongs to someone in the family, or it can't be added, their name stays as it was (see "Getting notification emails").

Someone with no name doesn't see "Edit name." They give one by leaving a note or adding an email. After saving, the page reloads what it shows, so the new name appears at once.

## Your phone number

A supporter can keep a phone number on their record so the family can call or text them, for example to coordinate on a request they offered to help with. It's optional, and only the family's family members ever see it: on the People page and beside the supporter's offers on "How to help" (see [updates.md](updates.md#who-has-offered)). Nothing is ever sent to it; the app doesn't call or text anyone.

The navigation bar's menu shows supporters "Add phone number," or "Edit phone number" once they have one. It opens a dialog saying only the family will see the number, with the number filled in when there is one. "Save" stores it, and saving an empty box clears it. "Cancel" leaves it as it was. Offering on a request that requires a phone number also asks for one when the supporter has none (see [updates.md](updates.md#offering-to-help)). Those are the only two places a phone number is given; no one else can set or change a person's phone number.

A phone number is kept as typed, after trimming. It can contain only digits, spaces, and `+ - ( ) .`, with 7 to 15 digits, so numbers from any country fit. Two people in a family can share a number. Family members can't add one, since no one would see it, and a supporter who becomes a family member loses theirs.

## Managing supporters

Family members have a **People** page, at `/f/<slug>/people` and linked from the navigation bar's menu. What follows is what an admin sees; a family member who isn't an admin sees only read-only lists (see "Admins"). It lists the family's family members (name and email), each with an Admin switch (see "Admins"), with a form to add one (see "Adding family members"), and the family's supporters who have an email, with a form to add one (see "Added by a family member"): name, email, phone number, when they have one, as a link that calls it on a phone, whether the email is verified, whether notifications are on, and when they joined. Removed supporters are listed separately. On an invite-only family, the "Requests to join" section sits above the lists (see "Requesting an invite"). Below the lists is the Groups section (see "Groups").

Supporters without an email aren't listed, even when they've given a name with a note. Instead the page shows how many devices are signed in without a verified email. Each device counts separately, so one person reading on a phone and a laptop counts twice, and listed supporters who haven't verified yet count too.

Supporters never see this page, the list, the count, or each other's details; the server refuses them to anyone but a family member of that family, and refuses every change on it to anyone but an admin. Supporters never see each other's phone numbers. The one thing supporters see of each other is the name on a reaction or a note (see [updates.md](updates.md#reactions) and [updates.md](updates.md#notes)). Supporters never see who else offered to help (see [updates.md](updates.md#how-to-help)).

An admin can **remove** a supporter after confirming. Removal:

- ends all of the supporter's sessions immediately,
- cancels any unused sign-in links already sent to them,
- stops their notifications,
- keeps the record, marked removed, so the same email can't be given again.

A removed supporter cannot sign in by email: "Already joined? Sign in by email" and "Family sign-in" send them nothing, and the page still says "Check your email." Giving their email in the feed's prompt shows the refusal described in "Getting notification emails."

Removal doesn't stop someone who knows the answer from reading without an email. The removal confirmation says so, and that changing the answer keeps them out (see "Changing the community question").

An admin can **restore** a removed supporter. Restoring lets them sign in by email again and leaves their notifications **off**; they can turn notifications back on themselves once signed in. Restoring does not sign them in anywhere.

An admin can **verify** a listed supporter whose email isn't verified yet, for supporters who never manage the emailed confirmation. A "Verify" button appears only on those rows, and only the server's check decides who may use it. Pressing it verifies the email at once, without a confirmation step. Verifying:

- marks the email verified, exactly as confirming it would: notifications start if they're on, and the supporter stays signed in when an accepted answer changes,
- leaves their sessions and notification setting as they are, so no one is signed out,
- leaves any confirmation link already sent to them working as before; confirming with it again changes nothing.

Only an active supporter with an unverified email in the family member's own family can be verified. Verifying an email that's already verified changes nothing.

Family members are added and removed under "Adding family members" and "Removing family members."

## Groups

A family can sort its supporters into **groups**, such as "Investors" or "Neighbors," and share an update with one or more groups instead of everyone (see [updates.md](updates.md#audience)). A family that never creates a group sees nothing of them beyond the People page's empty Groups section.

### Managing groups

The People page has a **Groups** section, after the supporter lists. Any admin can:

- **create** a group by name, here or from "Who can see this" in Post settings (see [updates.md](updates.md#audience)). A name is 1 to 50 characters after trimming, and no two groups in a family share a name, ignoring capitals. A family can have at most 50 groups.
- **rename** a group, under the same rules.
- **add members**, picking from the family's listed supporters who aren't removed and aren't in the group yet. A supporter can be in any number of groups.
- **remove a member** from a group, at once and without confirmation, since adding them back undoes it.
- **delete** a group (see "Deleting a group").

Each group lists its members by name and email, with "Not verified" beside a member whose email isn't verified and "Removed" beside a removed one, since neither currently sees the group's updates. None of this sends emails, and a supporter is never told they were added to or removed from a group.

### Who can be in a group

Only supporters who appear in the supporter list, and so have an email, can be added, including before their email is verified. A supporter reading without an email can never be in a group, so they only ever see updates shared with everyone. Family members are never in a group: they always see every update. A supporter who becomes a family member leaves every group.

Membership belongs to a supporter's record, not to a device. Someone who answered the question on another device is a separate supporter there (see "Joining") and sees only updates shared with everyone until they sign in by email on it.

### What membership grants

Membership in a group lets a supporter see that group's updates only while their email is verified and they haven't been removed. An unverified member sees the group's updates once they confirm their email or sign in by email, or a family member verifies it. A removed member stays in their groups, and restoring them gives that access back, as it does their reactions and notes.

Every request checks the reader's groups against the database, so taking a supporter out of a group, removing them from the family, or deleting a group cuts their access on their next request. Notes they already left on updates they can no longer see stay, shown to everyone who can still see those updates.

### Groups are invisible to supporters

A supporter is never shown a group's name, which groups exist or which they belong to, or any sign that an update outside their audience exists. To them such an update is exactly like one that doesn't exist:

- The feed leaves it out with no gap, count, or placeholder, and the live check never counts it among new updates.
- Its notes, and its reactions and its notes' reactions, appear nowhere: not on the wall, in a "See all" count, in a list of who reacted, or in the wall's excerpt of an update.
- Its notification email isn't sent to them (see [updates.md](updates.md#notifications)).
- Every request that names it, or one of its notes, gets the same "not found" as for one that doesn't exist: fetching it, reacting to it or its notes, leaving a note, and deleting a note, even the supporter's own.

The same holds inside an update a supporter may read: a note they aren't to see (see "Groups and notes") is treated like a note that doesn't exist, and a reactor they aren't to see by name is only counted.

The server sends an update's audience, and any group's name, only to family members. A View's name and color are sent only on requests that arrive on that View's own domain (see "Views"). All of this is enforced on the server.

### Groups and notes

A group also decides whose notes a supporter reads: supporters who share a group see each other's notes, and supporters in no group see each other's (see [updates.md](updates.md#who-sees-a-note)). Family members see every note, and a family member's note reaches every reader of the update unless it's for family members only. This follows membership as it is on each page load, so sorting a supporter into their first group stops them seeing the notes of supporters in no group, and stops those supporters seeing theirs, and removing a member or deleting a group changes it the same way. Adding or removing members sends no emails and shows no one anything, as above. The People page's Groups section says this where an admin adds members: "Groups also decide whose notes a supporter sees."

### Deleting a group

Deleting a group never shares an update with more people. An update shared with the group and other groups simply loses it.

Deleting asks for confirmation on the page. When some updates are shared only with this group, the confirmation says how many, as in "3 updates are shared only with Investors," and offers one audience picker for all of them: **Family members only**, chosen by default, or one or more of the family's other groups. "Yes" deletes the group and gives those updates the chosen audience, video updates included; "Cancel" changes nothing. The chosen audience applies to every update shared only with this group when the deletion happens, including one posted after the confirmation opened. Deleting a group sends no emails.

### Who may manage groups

Only an admin of that family can create, rename, or delete a group, change its members, or see any of it on the People page; the server refuses anyone else, and accepts only that family's own groups and supporters.

## Views

A **View** is a group with its own front door: a domain of its own, such as `updates.example.org`, a name, and an accent color. An admin sets all three on the People page. A supporter who visits a View's domain sees the family's site under the View's name and color, narrowed to the updates shared with that View's group. Views exist only on invite-only families; a family without one sees nothing of them.

### Setting one up

- **An admin gives a group a domain** on the People page, in the Groups section, of an invite-only family. A group without one shows **"Give this group its own domain"**: a box that takes whatever is pasted into it. The server cleans it: capitals, spaces, a scheme (`https://`), a path, query, or `#`, a port, and trailing slashes or dots are dropped, so `https://Updates.Example.org/news/` becomes `updates.example.org`. What remains must be a hostname with at least two labels that isn't an IP address. The card shows the cleaned domain once saved, and any problem appears under the box with the text still in it. A group has at most one domain, no two groups share one, a domain another group has is refused with "That domain can't be used.", which doesn't say whether another family has it, and the site's own addresses are refused with "That's this site's own address.", since those aren't secret. Changing a domain means removing it and adding the new one.
- **Hosting is still by hand.** Saving doesn't make the domain work: it works once the domain has also been added to the hosting project and its DNS points there. The card says so, and names what to do: add it in Vercel's project settings (Domains), and point a CNAME at `cname.vercel-dns.com`. Until then, the domain shows nothing from this app.
- **Removing a domain** asks for an inline "Yes / Cancel" confirmation, then clears the group's domain, name, and color, so the domain stops being recognized at once (see "Deleting a group"). It doesn't remove the domain from the hosting project.
- **Admins set a View's name and accent color** in the same card, once the group has a domain. A View's name is 1 to 100 characters; with none, the View uses the family's display name. The accent color is chosen from a fixed set of colors that all read clearly under white text, not typed in. The View's name is separate from the group's own name, since a supporter is never shown a group's name (see "Groups are invisible to supporters"), so the group can be named candidly.
- **Deleting a group** deletes its View. Its domain stops being recognized at once, and it should also be removed from the hosting project.

### What a visitor sees

The server decides from the request's host. A host no View claims behaves as it always has: the family's own address, a preview, or a local host. On a View's domain:

- **Only that family is served.** The domain's home page is the root of the site, as for a family shown at the site's root (see "Families"), and its other pages sit under the family's address. A request naming any other family's address gets "not found."
- **Signed out**, a visitor sees the family's signed-out page for an invite-only family (see "Invite-only families") under the View's name and color: the sign-in box, then the family's public updates. It has no "Request an invite" link, and the server refuses requests for an invite that arrive on a View's domain.
- **Signing in** works as "Sign in by email" does, and a link requested here brings the supporter back to this domain. Sessions are per host, so a supporter signs in again on each domain.
- **Family members never sign in on a View's domain.** A family member's email gets the same "Check your email" reply as any other, but its link goes to the family's own address. The server accepts no family member session on a View's host and treats it as signed out.
- **Signed in**, a supporter sees only the updates whose audience is Everyone, Public, or includes this View's group, and never another group's updates or Family members only ones (see [updates.md](updates.md#audience)). Everything on an update stays with it: a request naming an update outside this narrowing, or one of its notes or reactions, gets the same "not found" as for one that doesn't exist, and the feed, its live check, and the wall leave such updates out with no gap or count. How to help isn't narrowed. Whose notes a supporter reads, and whose names they see on reactions, still follows their groups as it does everywhere (see "Groups and notes").
- **Name and color.** The View's name replaces the family's display name in the navigation bar, the browser tab's title, the signed-out page's heading, and as the author of public updates. The accent color replaces the app's primary color. The privacy banner is unchanged.

### Emails

A link in an email goes to a domain stored in the database, never to the host a request happened to name (see "Magic links"). Where a family has a domain of its own, that is the default for links to the family (see "Family domains").

- **A sign-in link** requested on a View's domain uses that View's name and domain.
- **A new-update email** uses the oldest View, by the date its domain was attached, of the recipient's groups on which that update shows (see [updates.md](updates.md#notifications)). Without one, it uses the family's own name and address (its domain, if it has one), as does every email to a family member.
- **Welcome, confirmation, and request emails** always use the family's own name and address.

The unsubscribe links in an email use the same domain as its other links. An email never says which group someone is in.

### Who may manage Views

Only an admin of that family can add or remove a domain or set a View's name and color; the server refuses anyone else, and accepts only that family's own groups. It refuses adding a domain for a family that isn't invite-only; removing one always works.

## Reactions on notes

The People page has a **Reactions on notes** section, above the community question, where a family member chooses the family's note set: the emoji everyone can use to react to notes (see [updates.md](updates.md#reactions)). It explains: "The emoji everyone can use to react to notes, including supporters' notes to you. Changing them keeps reactions already given."

The control is the one from Post settings: a **"Use the usual reactions"** checkbox, checked when the set is exactly the usual six, and, when unchecked, the tray preview and the whole catalog as one grid, allowing up to six and as few as none. Nothing changes until the family member presses **Save reactions**; the new set then applies to every note at once. When two family members save at about the same time, the later save wins.

Only an admin of that family can change the set; the server refuses anyone else, and accepts only up to six distinct emoji from the catalog. Supporters see the set only as the emoji offered when they react to a note.

## Notes on new updates

The People page has a **Notes on new updates** section, beside "Reactions on notes," with one checkbox: **"New updates allow notes,"** checked unless the family turned it off. It explains: "Whether new updates start out allowing notes. You can still change it for each update in Post settings." It decides only that starting point (see [updates.md](updates.md#allowing-notes)); updates already posted keep their own setting.

The checkbox saves as soon as it's changed, and says "Saved" beside it. If saving fails, it returns to the saved value and says so. When two family members change it at about the same time, the later change wins.

Only an admin of that family can change it; the server refuses anyone else. Supporters never see it.

## The privacy banner

Every page starts with a full-width banner asking readers not to share what they read. Its standard wording is:

> Please do not copy or screenshot content from this page to share on social media. The content here is private health information that the family is sharing only with their community of supporters.

A family can replace that wording with its own, for example to name the person the updates are about. People signed in to the family see the family's wording on every page signed in to it. Every other page, including the gate, sign-in, and confirmation pages, shows the standard wording, so nothing a family writes is shown to someone who hasn't answered the question or signed in. The one exception is the signed-out page at the family's address when it shows public updates: it shows the public banner instead (see "Public updates").

The People page has a **Privacy banner** section, after "Notes on new updates," with a text box holding the family's wording and a **Save banner** button. It explains: "Shown across the top of every page to everyone signed in. Leave it empty to use the standard wording," followed by the standard wording. The box starts empty when the family uses the standard wording. The wording is plain text of up to 300 characters, on one line (line breaks are saved as spaces); saving an empty box returns the family to the standard wording. A saved change shows in the banner at once for the family member who saved it, and for everyone else when they next load a page. When two family members save at about the same time, the later save wins.

The banner is always shown; a family can reword it but not turn it off. It is a request, not a protection: nothing stops a reader from taking a screenshot.

To back the request up, the Updates, How to help, and Notes pages discourage copying. Their text can't be selected, and copying, right-clicking, long-pressing for the phone's menu, and dragging images out of the page do nothing. Text boxes and the update editor are exempt, so people can still select, copy, and paste in what they're writing. The People page is exempt as well: only family members see it, and they may need to copy a supporter's email or phone number. This only slows a reader down; a screenshot, the browser's reader mode, or its developer tools still get the text.

Only an admin of that family can change the wording; the server refuses anyone else.

## Public updates

Public updates are off until an admin turns them on (see [updates.md](updates.md#public-updates)). The People page has a **Public updates** section, after "Notes on new updates," with:

- **"Allow public updates,"** unchecked unless the family turned it on. Checking it saves at once, and says "Saved" beside it. It explains: "When this is on, an admin can make an update public, so anyone who visits your family's address can read it without signing in. Everything else stays private." Unchecking it asks for an inline confirmation that says how many updates are public, as in "3 public updates will become Everyone updates, readable only by people signed in," and with "Yes" turns the setting off and gives every public update the Everyone audience in the same step, so no update is ever public while the setting is off. "Cancel" changes nothing. Turning it back on makes nothing public again.
- **Banner for public updates,** a text box with a **Save banner** button, which works like the privacy banner's (plain text of up to 300 characters, on one line; empty returns to the standard wording). It explains: "Shown across the top of your family's address while it shows public updates," followed by the standard wording: "These updates are shared publicly by the family. Please be kind and respect their privacy."

**The banner on the signed-out page.** When the page at the family's address shows at least one public update, its banner is the family's public wording, or the standard public wording when it has none. Otherwise, and on every other page a visitor who isn't signed in can reach, the banner is the standard privacy banner. The public banner never appears to signed-in readers, who see the privacy banner.

Only an admin of that family can change either; the server refuses anyone else. A family member who isn't an admin sees neither. Supporters never do.

## Changing the community question

The People page also shows the community question and its accepted answers, and an admin can change them at any time. A question must not be empty and needs at least one non-empty accepted answer; answers are entered one per line.

Removing or changing an accepted answer signs out every supporter in the family who doesn't have a verified email, including everyone reading without one, so whoever got in with the old answer has to answer again. Supporters with a verified email and family members stay signed in: the family can see them in its lists and remove them one by one.

Adding an answer or rewording the question signs no one out, because every answer that worked still works. Answers are compared after normalizing (see "Answer matching"), so changing only capitals, spacing, or a leading "the" signs no one out. An answer given at the same moment as a change is either checked against the new answers or signed out with everyone else.

Next to the form, the page explains this, with the number of devices a change to the answers would sign out.

## Stated limits

The gate keeps out bots, crawlers, and casual strangers. It does not stop a determined person, because the answer to a community question can often be looked up or passed along.

So the app doesn't add friction, such as confirmation steps or forced sign-outs, to defend against someone who already knows the answer. Supporters are family and friends, many of them elderly, and every extra step costs them more than it stops an insider. When the family wants someone out, the remedy is to remove that person and change the answer. This limits only the gate: server-side authorization, keeping each family's data separate, and the tests for both are never relaxed.

A slug chosen without the random suffix, such as `for-sam`, can be guessed, and the family shown at the site's root can be found by anyone who knows the site's address. Either way, the finder sees the family's display name and question, and can try answers within the wrong-answer limits. At an invite-only family's address, they see only its display name.

Anyone can ask an invite-only family for an invite, with any name and message, and each request tells the family to look. The limits (5 an hour per network, 50 pending, 30-day expiry) keep that from becoming a flood or from filling the family's list for good, but a person with many networks can still send a few. The reply never says whether the email was known, but how long it takes can: a known email waits on a sign-in email, and a new request on the family's. The sign-in form has the same limit. A request grants nothing until a family member approves it, and approval sends the sign-in link only to the email typed in, so someone who types another person's email gets that person an unexpected welcome email and nothing more. Declining deletes the request, so someone the family declines can ask again; the family just declines again.

A family member who isn't an admin is not a lesser-trusted member: they see every update and every supporter's name, email, and phone number, and can delete any update or note. Being an admin only adds managing the family.

An invite-only family's welcome email signs in whoever uses its link, once, for 7 days. Forwarded in that week, it lets the recipient read as that supporter instead, until the family removes them. This trades a little safety for a single step, since many supporters are elderly; the 15-minute link from "Sign in by email" is the safer path after that.

Making a family invite-only locks out, without notice, every reader who answered the question and never gave an email, since the app has no address for them. The family should tell its readers beforehand, or ask them to add an email through the feed's prompt, which verifies it once they confirm it. Supporters who gave an email without confirming it are signed out too, but can sign back in by email, and the family can see them in its list.

Anyone who knows the answer can read without giving a name or email. The family sees how many devices are signed in without a verified email, but not who is behind them. If the number looks too high, or the family suspects the answer has spread, the fix is to change the answer, which signs all of them out.

Supporters who give an email appear in the supporter list with the name and email they gave. When the family sees someone there they don't recognize, the fix is to remove that supporter **and** change the answer, because removal blocks only that email and the person could keep reading without one.

Someone who knows the answer can also give the email of a real person who isn't on the family's list yet. If that person confirms the email, the device that gave it becomes a supporter with a verified email: it stays signed in when the answer changes, and it appears in the supporter list under whatever name it gave. The verification email tells anyone who didn't ask for it to ignore it.

A verified email means either its owner confirmed it or a family member verified it, and a family member's verification is trusted as is. Because the community question keeps casual observers out rather than guarding against someone who already knows the answer, the app adds no confirmation step or sign-out to protect against a mistaken verification. If a family member verifies an entry made by someone posing as a person they know, that device stays signed in when the answer changes, gets notification emails, and sees the updates of any group the family puts it in, until the family removes that supporter and changes the answer. The remaining real cost is a mistyped address: verifying it sends notification emails to whoever owns that address until the supporter is removed.

Anyone who knows the answer sees the names of everyone who has reacted to an update shared with everyone, or to a note on one, so they can learn that a particular person follows this family. Names are whatever each person gave, so someone could also react under another person's name; the family sees named supporters in its supporter list and can remove them. Reactions from readers who never gave a name are counted without a name and can't be removed one by one, since the family can't see who those readers are. They stay even after the reader is signed out, for example by a change to the answer.

Only family members see who offered to help, under the name each person gave, which can be someone else's. Anyone who knows the answer sees how many people offered on each request. On a request that doesn't require a name, anyone who knows the answer can offer as "Someone," one offer per signed-in device, so they can fill a numbered request's places; the family can remove those offers one by one. Family members see an email beside an offer when there is one: either the email on the person's record, which is also on the People page, or one given with that offer, which only family members see, is never verified, and appears nowhere else, so it can be mistyped or belong to someone else. A person who offered without an email on their record isn't on the People page; the family has only the offer. Removing the person, when they have an email on their record, hides their offers. Changing the answer signs out anyone without a verified email, and their offers stay, the same way reactions do.

A photo's link keeps working for anyone who has it until the photo is deleted, like a photo-sharing link. Someone who saves or forwards a link from the feed can show that photo to others, and a supporter who is later removed, taken out of the update's audience, or signed out by a change to the answer, can still open links they saved. Deleting the photo, or the update it's on, ends every link to it within a few minutes. If Cloudinary can't be reached when a photo is deleted, the photo disappears from the app, but links saved earlier keep working until it's deleted from Cloudinary by hand. Browsers also keep copies of photos they've shown, so on a shared device, photos can stay in the browser's cache after signing out. The operator's Cloudinary account can see every family's stored photos, which are the shrunk copies without embedded details.

The date a photo was taken (see [updates.md](updates.md#dating-an-update-from-its-photos)) is sent only to family members, in the feed, and never to a supporter, whatever the update's audience.

Giving an email reveals whether it already belongs to the family: a new email goes on the supporter's record, while a known one gets a sign-in link. Someone who knows the answer could use that to learn whether a particular person follows this family. Each check leaves a trace, since a new email appears in the supporter list and a known one receives an email. Hiding it would mean holding every new email until it's verified, which isn't worth the complexity for most families.

A family member's email isn't verified before notification emails go to it. If it's mistyped and belongs to a real person, that person already gets the email with a sign-in link that adding a family member sends, and now also an email for each new update. Those carry no update content and let them turn the emails off. The fix is to remove that family member and add the right email.

A supporter added by a family member is only as safe as the email typed in. If the address is mistyped and belongs to a real person, that person can sign in by email and read the updates. They appear in the supporter list under the name the family gave, so the family can spot and remove them. Likewise, whoever receives a forwarded welcome email and knows the answer signs in as that supporter rather than under their own name.

A video, on a note or an update, is shown through a link to Cloudinary that the server creates only for someone who can see that note or update. The link is signed, so it can't be guessed or altered, but it doesn't expire: anyone who copies or is forwarded it can watch that video until the note or the update is deleted, including a supporter who has since been removed or taken out of the update's audience. They can't use it to find any other video. Links that expire need a Cloudinary plan the app doesn't use; this is about as much as someone could already keep by recording the screen while they had access. Deleting the note, or the update, deletes its video, and every link to it stops working within minutes, once Cloudinary has cleared its cached copies.

Anyone who knows the answer can leave a note signed with any name, including one that isn't theirs, such as "Mom," and changing their name shows that name on their earlier notes and reactions too. The family can delete any note. A note's author who never gave an email isn't in the supporter list and can't be removed one by one; if it keeps happening, the fix is to change the answer, which signs out everyone without a verified email.

A View's domain narrows what's shown; it never grants access and isn't a wall between groups. A supporter in two groups who learns the other group's domain can read its updates there too, and on the family's own address they read everything their memberships grant. A domain also tells whoever visits it that the family exists, and its name and color tell them what the View is called, since its signed-out page is public. Any admin of an invite-only family can claim a hostname that already reaches the site, first come first served, which makes that hostname serve only their family. That is acceptable while the operator creates every family and knows its admins; self-serve signup would need the operator to approve domains. A hostname that points at the site but that no View claims serves the site's ordinary pages, so a removed domain should also be removed from the hosting project. Family members never sign in on a View's domain, so a domain someone else controls never sees a family member's session. If a domain's DNS goes through a proxying service, the service can read everything sent over it, so keep such records DNS-only.

A family that turns on public updates lets anyone with its address read the updates it marks public, with no gate and no limit on how many people or how often. Its address is no longer a secret worth guarding: the address only has a random suffix to stop guessing, and a family that has published updates will likely share it. The signed-out page then shows that the family exists, that it posts, and when, to anyone who opens it. Pages stay `noindex` and `robots.txt` disallows crawling, which asks search engines to stay away but doesn't stop one that ignores it. Public updates can't be counted or limited per reader, since the readers aren't known. Making an update not public stops the server giving out its text and its photo links, but anyone who has read it may have copied it, and a photo link already given keeps working until the photo is deleted (see the stated limit on photos above). The count of reactions on a public update includes reactions from every signed-in reader, unnamed. A public update's photo link, like any photo link, contains the family's internal ID in its path; the ID grants nothing, since every page and request is addressed by the family's slug and checked against a session.

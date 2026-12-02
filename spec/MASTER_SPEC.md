# Updates and Support — Master Spec

The source of truth for what the app should be. This file covers the concept, the people, the scope, and the rules that apply everywhere. Each area of the app has its own spec, listed in the index at the end.

## Concept

Families going through a sudden hard time, such as a diagnosis or an accident, need to keep a wide support network informed without spending their scarce energy on it. **Updates and Support** lets a family post an update once for their whole support network.

The app hosts many families. Each family has its own private site, its own supporters, and its own updates, and nothing crosses between families.

## People

- **Family Member**: posts, edits, and deletes updates, leaves notes, and posts ways to help. Some family members are **admins**, who also manage the family's supporters, family members, groups, and settings. The person the updates are about is simply one of the family members.
- **Supporter**: someone in the family's support network. Reads the updates shared with them, reacts and leaves notes, and can get an email when a new one is posted.
- **Operator**: the person running the app (Melissa). Creates and renames families with command-line scripts. The operator is not a role inside the app.

A person who is both a supporter and a family member of different families has a separate, unrelated record in each.

## Scope

### MVP

- Operator creates and renames families with scripts. → [access.md](access.md)
- A family can be created invite-only, or made so later by an admin, once and for good: no community question, no anonymous readers, only supporters the family adds, who sign in by email, and a "Family members only" audience choice alongside Everyone and groups. Visitors can request an invite, and family members approve or decline requests on the People page. → [access.md](access.md#invite-only-families), [access.md](access.md#making-a-family-invite-only), [access.md](access.md#requesting-an-invite), [updates.md](updates.md#audience)
- Family members sign in with magic links. Admins add and remove family members, and choose which of them are admins; a family member who isn't an admin posts and reads like any family member but manages nothing. → [access.md](access.md), [access.md](access.md#admins)
- Supporters read the updates as soon as they answer the family's community question. Giving a name and email, to get notifications, is a separate, optional step. → [access.md](access.md)
- Admins add supporters directly, manage the supporter list (including verifying a supporter's email for them), and change the community question. → [access.md](access.md)
- Family members post, edit, and delete updates with simple formatting (bold, italic, strikethrough, links, lists, and quotes); everyone they're shared with reads them in a feed that stays current without a refresh. → [updates.md](updates.md)
- Admins sort supporters into groups on the People page, and family members share an update with everyone (the default) or with one or more groups. Supporters never learn that groups, or updates outside their audience, exist. → [access.md](access.md#groups), [updates.md](updates.md#audience)
- An admin can turn on public updates, and then choose "Public" for a text or photo update: anyone who visits the family's address reads it on the signed-out page, without signing in, as its text, photos, and an unnamed count of reactions, under the family's name and a banner the admin words. → [updates.md](updates.md#public-updates), [access.md](access.md#public-updates)
- On an invite-only family, an admin can give a group its own domain on the People page, making it a View: supporters who visit that domain see the family's site under the View's name and accent color, narrowed to updates shared with Everyone, publicly, or with that group, and emails to them link to it. Family members never sign in there. → [access.md](access.md#views)
- The operator can give a family a domain of its own that serves its whole site, family members included, beside its usual address; emails to its people link to it. → [access.md](access.md#family-domains)
- Photos in updates, with optional captions, up to 10 per update, once the operator turns photos on. A family member can choose several at once, and two or more photos with no text between them show as one swipeable carousel. Test sites can use grey placeholder photos instead. → [updates.md](updates.md#photos)
- A family member can date an update to when its photos were taken, read from the photos on their device before upload, or from a video uploaded from their device, or to any date they choose; only that date is kept, not the photo's other embedded details. → [updates.md](updates.md#dating-an-update-from-its-photos), [videos](updates.md#dating-a-video)
- A family member posts an update as a video of any length, up to 100 MB, with the same recorder as a video note. A video update has no text and can't be edited. → [updates.md](updates.md#video-updates)
- Everyone who can see an update can give it and each of its notes one reaction. A reader sees the names of reactors they can also see notes from, and only a count for the rest. Each update allows up to six emoji from the app's catalog, chosen by the family when posting (the usual six by default, or none); notes share one set an admin chooses on the People page, the usual six by default. → [updates.md](updates.md#reactions)
- Everyone who can see an update can leave colored notes of support on it, written or as a video of up to 60 seconds, and reads its notes under it and together on the family's wall. A supporter reads notes from family members, from supporters who share a group with them, and from supporters in no group when they're in none themselves; family members read every note, and can keep a note for family members only. → [updates.md](updates.md#who-sees-a-note)
- Family members can turn off new notes on any update, and admins choose on the People page whether new updates allow notes by default. → [updates.md](updates.md#allowing-notes)
- Family members post ways to help, each with a formatted description, an optional date and time and a choice of whether offers need a name or an email, and anyone signed in can offer to take one. A numbered request shows a check once enough people have offered, and a family member can mark any request resolved, which shows the same check and stops new offers while keeping the ones made. → [updates.md](updates.md#resolving-a-request)
- Family members can keep a formatted message at the top of How to help, with an introduction and optional "Do" and "Don't" lists, for everyone signed in to read. → [updates.md](updates.md#the-familys-message)
- A privacy banner across the top of every page asks readers not to copy or screenshot what they read; admins can reword it for their own family. → [access.md](access.md#the-privacy-banner)
- Supporters can keep a phone number on their record for the family to reach them; only family members see it. → [access.md](access.md#your-phone-number)
- Family members, and supporters with a verified email in the update's audience, get a notification email when a new update is posted; the family member who posted it doesn't. → [updates.md](updates.md#notifications)

### Later

These are planned but not yet specified. Each gets its own area spec when it becomes the next feature.

- Self-serve family signup, replacing the operator script.
- Paid tiers: a custom address path and a custom domain chosen by the family itself.
- Export of a family's updates, so they never lose their journal if the app goes away.
- For the wall of notes: unread markers, filtering by supporter and time, text search, and editing a note.
- Supporters sharing contact details with each other, and reaching out for their own support.
- Supporters deleting their own record.
- Posting one update to more than one family's site.
- Scheduling an update to post later.

## Product-wide rules

These apply to every page, endpoint, and feature.

- **Health information is sensitive.** An update, and everything on it, is shown only to people signed in to that family who are in its audience, and only the server decides who that is. See [access.md](access.md). The one exception is an update an admin has deliberately made public, which anyone can read without signing in (see [updates.md](updates.md#public-updates)).
- **Families are isolated.** Being signed in to one family grants nothing in another, and no page or response reveals one family's data to another family's members or supporters.
- **No third-party tracking.** No analytics, tracking pixels, ad scripts, or third-party embeds on any page. Videos play in the browser's own video player, never Cloudinary's.
- **Everything is served from the app's own domain, except photos and videos.** Fonts, scripts, styles, and images are bundled with the app. The exceptions are photos in updates and videos, in updates and in notes, which Cloudinary stores and serves (see [updates.md](updates.md#photos), [updates.md](updates.md#video-updates), and [updates.md](updates.md#video-notes)); pages send it no referrer, so Cloudinary never learns which family's page a request came from.
- **Content is never inserted as HTML.** Updates, the family's message, and ways to help are stored as checked documents and drawn by the app's own code, so nothing a family member writes or pastes can run as code on a reader's page.
- **Not indexable.** Every page sends `noindex`, and `robots.txt` disallows all crawling.
- **Emails carry no update content.** Notification and sign-in emails name the family and contain a link, nothing more, because emails are forwarded and shown in lock-screen previews. The exceptions are how many photos a new update has, and that a new update is a video. No email says who an update is shared with.
- **Email is sent through Resend** from a subdomain of `orbul.com`, so deliverability problems cannot affect the root domain.

## Look and feel

The app follows the visual language of Vercel's Geist design system: the Geist Sans typeface, a quiet neutral palette, generous spacing, and plain, clearly labeled controls. Every page uses the same shared components, so new features look consistent without new design work.

- **Light mode only.**
- **Phone first.** Every page works at 360px wide without the page scrolling sideways. A wide table may scroll sideways within its own box.
- **A privacy banner on every page.** A full-width strip across the very top of every page, above everything else, asks readers not to share what they read (see [access.md](access.md#the-privacy-banner)). It scrolls away with the page and can't be dismissed.
- **One frame for a family's pages.** Every page signed in to a family (the feed, How to help, the wall, and People) shares the same centered container and, at its top, the family's navigation bar: the family's name on the left and, on the right, "Updates," "How to help," "Notes," and a menu button. The family's name is also a link to Updates. The current page's link is highlighted, and any link to the current page, including the family's name on Updates and People in the menu, does nothing when pressed. Moving between these pages keeps the bar in place: only the content below it changes, without reloading the page, and the browser's Back and Forward buttons move between them the same way. Opening a link in a new tab still works. The page always keeps room for a scrollbar, so the bar doesn't shift sideways between pages long enough to scroll and pages that aren't, or when a menu or dialog opens. Family members always see "How to help"; supporters see it once the family has a message there or at least one request. The menu shows who is signed in (when they've given a name), "Edit name" for anyone who has a name (see [access.md](access.md#changing-your-name)), a link to the People page for family members, and "Sign out." On a phone the links wrap below the name. Each page other than the feed starts with its own heading under the bar.
- **Confirmations happen on the page.** A destructive action, such as deleting an update or removing a person, asks for confirmation with an inline "Yes / Cancel" step, never a browser dialog, because some in-app email browsers silently suppress dialogs.

## Area specs

- [access.md](access.md): families, invite-only families and requests for an invite, the community question, supporter and family member sign-in, sessions, names and phone numbers, managing people, groups and Views, and the privacy banner.
- [updates.md](updates.md): posting, editing, and deleting updates, audiences, photos, video updates, the feed, reactions, notes, ways to help, and notifications.

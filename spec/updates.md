# Updates

How a family posts updates, how everyone reads them, reacts to them, and leaves notes on them, and how supporters learn a new one is up. Who may see an update is its audience (see "Audience"): everyone signed in to the family unless a family member shares it only with some groups. How the server enforces that is in [access.md](access.md).

## An update

An update is either formatted text, with optional photos, or a video (see "Video updates"). It is never both. It has:

- its **content**, when it is text: formatted text with optional photos, in the order the family member wrote them. The formatting is deliberately small:
  - paragraphs and line breaks
  - **bold**, *italic*, and ~~strikethrough~~
  - links, to web addresses (`http:` or `https:`) and email addresses (`mailto:`)
  - bulleted and numbered lists, which can be nested
  - block quotes, which can hold paragraphs and lists, shown indented behind a grey line on the left in muted text
  - photos, each with an optional **caption** of plain text up to 300 characters (see "Photos")
- its **audience**: everyone signed in to the family, one or more groups, or family members only (see "Audience")
- its **author**, a family member, shown by the name on their record (see [access.md](access.md#changing-your-name))
- when it was **posted**, which is when it was written unless a family member chose an earlier date (see "Dating an update from its photos"), and when it was last **edited**, if ever

There are no headings, colors, fonts, tables, code, or images from other websites. A text update can't be empty, and it has at most 20,000 characters of text, at most 10 photos, and lists nested at most three levels deep.

## The feed

The feed is the family's main page. Everyone signed in to the family sees every update whose audience includes them (see "Audience"), newest first, each showing its author, posted time, content, and an "edited" mark if it was edited. Text appears as written: formatted text, lists, quotes, and photos with their captions, if any. A photo on its own shows at the full width of the feed, and two or more photos with no text between them show together as one carousel (see "Photos"). A video update shows its video instead (see "Video updates"). Links open in a new tab. An update written before formatting existed shows as it always did, with its web addresses as links.

The feed, like every page signed in to a family, sits under the family's navigation bar (see "Look and feel" in [MASTER_SPEC.md](MASTER_SPEC.md)).

Each update has a footer of actions in one row: **React** (unless the update allows no reactions; see "Reactions") and **Leave a note** (unless the update doesn't allow notes; see "Allowing notes") for everyone signed in, and **Edit** and **Delete** as well for family members, on the right. A video update has no Edit. On a phone the row wraps rather than shrinking the buttons. Family members also see a "Post an update" button above the feed. Notes sit beside the update on a wide screen, and below it on a phone (see "Reactions" and "Notes"). While a family member is editing an update or confirming a delete, the footer shows only that step.

**The feed stays current without a refresh.** While the page is open and visible, it checks for changes every 30 seconds, and immediately when the reader returns to the tab. A hidden tab doesn't check, so a forgotten tab costs nothing. Changes to updates already on screen (edits, reactions, notes, and deletions) appear in place. New updates don't appear on their own, because inserting one at the top would move whatever the reader is in the middle of; instead a "1 new update" (or "3 new updates") button appears at the top of the screen, and pressing it shows them and scrolls to the top. A family member's own post appears at once. An update that comes into a reader's audience, for example because it was widened or they were added to a group, counts toward that button like a new post; one that leaves their audience drops out like a deleted one. A failed check shows nothing and simply tries again at the next one. If the reader has been signed out, for example because they were removed or the community question's answer changed, the next check takes them to the gate. The wall doesn't update itself; it's current each time it's opened.

## Writing an update

Posting and editing use the same editor: a text box with a toolbar of **Bold**, *Italic*, ~~Strikethrough~~, **Link**, **Bulleted list**, **Numbered list**, and **Quote**, and, once photos are on, **Add photos**. Toolbar buttons are large enough to tap easily and show which formatting is on where the cursor is. The usual keyboard shortcuts work, such as Ctrl or ⌘ with B for bold, and with Shift and S for strikethrough. **Quote** quotes the line the cursor is on (or the selected lines), splitting it from the lines around it. "Link" opens a small field under the toolbar for the address, with "Remove link" when the cursor is on one. Typing or pasting a web address makes it a link, and typing `> ` at the start of a line makes it a quote.

Pasting from another app or a website keeps only formatting the editor allows (paragraphs, line breaks, bold, italic, strikethrough, links, lists, and quotes) and drops everything else, keeping the text. Pasted images are dropped; photos are added with "Add photos."

## Posting

A family member writes the update and posts. The form has two tabs, **Write** and **Video**, starting on Write. Write is the editor. Video posts a video instead (see "Video updates"). Under either tab, beside **Post**, is a **Post settings** button that opens and closes a section of settings, closed each time the form opens. Whether it's open or closed, the button shows the settings as icons after its label, so what's about to happen is visible without opening it: a bell with a check when everyone will be emailed, or a bell with a minus when they won't; then a slightly smiling face for the usual reactions, or the same face with a plus for a chosen set, including none; then a speech bubble when the update will allow notes, or the same bubble crossed out when it won't. Screen readers hear each icon's meaning, such as "Emails everyone," "Chosen reactions," or "No notes." The settings apply to either tab:

- **"Who can see this,"** once the family has a group, and for an admin always, so an admin can create the first group there (see "Audience").
- **"Notify everyone by email,"** checked by default, so a small follow-up can go out without emailing everyone.
- **"Use the usual reactions,"** checked by default, which gives the update the six usual reactions (see "Reactions"). Unchecking it shows the whole reaction catalog as one grid, in catalog order with no group headings, with the six usual ones already selected. Above the grid, a preview of the tray shows the selected emoji as supporters will see them, or "No reactions" when none are selected; screen readers hear how many of six are chosen. Tapping an emoji selects or deselects it. Up to six can be selected; once six are, the others can't be selected until one is deselected. Zero is allowed and means the update allows no reactions. Checking the box again returns to the usual six.
- **"Allow notes,"** which starts checked or unchecked according to the family's default (see "Allowing notes").
- **"Use the date from my photos,"** once photos are on, or **"Use the date from my video,"** once a video has been uploaded from the device, unchecked by default (see "Dating an update from its photos" and "Dating a video").

Posting resets the settings to their defaults.

## Editing

A family member can edit any text update in their family, including one written by another family member. Editing can change anything in the content, including adding and removing photos and changing captions. It records the edit time and never sends notifications. The editor also has Post settings with the reactions and "Allow notes" settings, showing the update's current ones: "Use the usual reactions" is checked when they are exactly the usual six. Changing the reactions keeps the reactions already given (see "Reactions"), and changing "Allow notes" keeps the notes already left (see "Allowing notes"). Post settings also shows "Who can see this" when the family has a group or the update isn't shared with everyone (see "Audience"), and, once photos are on, a **Posted** date and time showing when the update is dated, which can be changed to any allowed date (see "Dating an update from its photos"), along with the "Use the date from my photos" checkbox. A video update can't be edited, so its reactions, "Allow notes," and audience stay as they were posted.

## Deleting

A family member can delete any update in their family after confirming. Deletion is permanent: the update is removed from the database, not hidden, along with its reactions, its notes and the reactions on those notes, and its photos (see "Photos"). Its notes' videos, and the update's own video when it has one, are deleted from Cloudinary before the update is removed; if Cloudinary can't delete one of them, the update stays so it can be tried again. When the update has notes, the confirmation says they'll be deleted too.

## Audience

Each update has an **audience**, the people who can see it:

- **Everyone**: everyone signed in to the family. This is the default, and the only audience a family without groups or public updates ever uses.
- **One or more groups** (see [access.md](access.md#groups)): family members, plus the supporters in at least one of those groups who have a verified email and haven't been removed.
- **Public**: everyone signed in to the family, and anyone who visits the family's address without signing in (see "Public updates"). Only on a family that has turned public updates on, only for text and photo updates, and only an admin can choose it.
- **Family members only**: on an invite-only family, a choice when posting or editing. Elsewhere, an update gets this audience only when the one group it was shared with is deleted and the family chooses it (see [access.md](access.md#deleting-a-group)), and the post form never offers it.

On an invite-only family (see [access.md](access.md#invite-only-families)), "Everyone" means every supporter the family has added, since no one can read there without being added.

Family members see every update, whatever its audience. Everything on an update stays inside its audience: its photos, its video, its notes, and the reactions on it and on its notes are seen only by people who can see the update, and only they can react or leave a note. Within an audience, a supporter still sees only some of its notes (see "Who sees a note"). To anyone else the update doesn't exist (see [access.md](access.md#groups-are-invisible-to-supporters)).

**Choosing it.** Once the family has at least one group, Post settings starts with **"Who can see this"**: **Everyone**, selected by default, or **Only these groups**, which shows a checkbox for each of the family's groups, at least one of which must be checked to post. Post settings' button then shows the audience as its first icon: two people for Everyone, or a padlock otherwise, which screen readers hear as "Everyone," "Only some groups," or "Family members only." While the audience is groups, "Notify everyone by email" reads "Notify these groups by email," and its bell is heard as "Emails these groups." A family without groups sees none of this, except an admin, who always sees "Who can see this."

**Creating a group from here.** An admin's **Only these groups** is always offered, and under its checkboxes is a **New group** box with an Add button (Enter does the same). The name follows the People page's rules (see [access.md](access.md#managing-groups)), and a refusal, such as a name already taken, shows beside the box. Adding creates the group, which appears in the list already checked, and shows "Nobody is in this group yet. Add supporters on the People page; until then only family members can see updates shared with it." A family member who isn't an admin never sees the box, and the server refuses them.

An invite-only family always sees "Who can see this," even with no groups yet: **Everyone**, selected by default, **Family members only**, and, once it has groups, **Only these groups**. Family members only shows the padlock, and its email checkbox reads "Notify family members by email."

A family that has turned on public updates always sees "Who can see this" for an admin, with **Public** after the other choices (see "Public updates"). Public shows a globe, which screen readers hear as "Public."

**Changing it.** Editing a text update shows its audience and can change it to Everyone or to any groups. An update shared with family members only shows that as a third choice, selected, until it's changed; an invite-only family always has that choice. Changing an audience never sends emails, even when it widens. Notes and reactions already on the update stay, including ones left by people outside the new audience, and are shown to whoever can now see it. A video update can't be edited, so its audience stays as posted, except when a group is deleted; to change it, delete it and post it again.

If a chosen group is deleted while the form is open, posting or saving is refused with "A group you chose was deleted. Please choose again," and the form keeps the update.

**Telling them apart.** In the feed, family members see a small, muted label under the author and time on every update not shared with everyone, such as "Shared with Investors, Neighbors" "Family members only," or "Public." Supporters never see a label, and the server never sends them an update's audience.

**On a View's domain** (see [access.md](access.md#views)), a supporter reads only updates whose audience is Everyone, Public, or includes that View's group. Other groups' updates and Family members only ones don't appear there, though the same supporter may read them on the family's own address or another View's domain.

Only family members choose or change an audience; the server refuses anyone else, accepts only the family's own groups, and accepts Family members only as a choice only from an invite-only family.

## Public updates

A family can share some updates with anyone who visits its address, without signing in. It's off until an admin turns it on (see [access.md](access.md#public-updates)), and an update is public only because an admin chose it for that update.

**Choosing it.** An admin of a family with public updates on sees **Public** under "Who can see this" when posting or editing a text update, never selected unless the update already is. Choosing it shows: "Anyone who visits this family's address can read this update without signing in. Once someone has read it, you can't take it back from them," and a checkbox, "I understand," that must be checked to post or save. A video update can't be public, so a video update's form never offers it, and the server refuses it. A family member who isn't an admin sees a public update's audience as Public, can edit its text, and can't change its audience or make another update public; the server refuses both. Making an update public, or not, sends no emails, as with any audience change. Posting a public update emails the same people as posting one for Everyone (see "Notifications").

**Signed-in readers** see a public update exactly as they would an Everyone update, reading it, reacting to it, and leaving notes on it. Family members see the "Public" label (see "Audience").

**The signed-out page.** The page at the family's address, below the gate (or, on an invite-only family, the sign-in box), shows a **Public updates** heading and the family's latest 20 public updates, newest first. Each shows:

- the family's display name in place of an author, never a person's name, and when it was posted,
- its text, with formatting, and its photos with their captions, shown as in the feed (see "Photos"),
- its reactions as the summary the feed shows beside the React button (up to three emoji, most-used first) and the total, without names, "and others," or a list.

It shows no notes and no one who left one, no "edited" mark, no audience, no taken dates, and no buttons other than a carousel's arrows. A visitor can't react or leave a note: that needs signing in. The page loads them once and doesn't refresh itself. A family with no public updates shows no heading and nothing else. The page's banner is the family's public wording (see [access.md](access.md#public-updates)). The Updates, How to help, and Notes pages, and every other page, stay for signed-in readers only. The pages that show public updates don't block selecting or copying text, since the family chose to publish them.

**Photos.** The server signs a photo's link for a visitor who isn't signed in only when its update is public at that moment, checked on every request. A photo of any other update gets no link, and the request is answered "not found."

**Taking it back.** An admin can change a public update's audience to anything else or turn off public updates (which makes every public update an Everyone update), and any family member can delete it, as with any update. It leaves the signed-out page and the server stops giving out its photo links at once. Anyone who has read it may have copied it, and a photo link already given keeps working until the photo is deleted (see "Stated limits" in [access.md](access.md#stated-limits)).

## Photos

Photos are available once the operator turns them on with a setting (see the README). Until then, no "Add photos" button appears and the server accepts no photos.

**Adding.** "Add photos" opens the device's photo picker, where one or more photos can be chosen at once, including iPhone photos. The chosen photos are added where the cursor is, one after another in the order the picker gives them, each as a card with the photo and a caption field. Afterwards the cursor sits below the last one, so adding more photos puts them right after these, and typing continues below them. Adding photos never replaces a photo already in the update. An X in a photo's upper-right corner removes it. On a device with a pointer the X appears when the photo is hovered; on a phone, where there is no hover, it stays visible. Each photo uploads as soon as it's chosen, and its card shows "Uploading…" until it's done; saving waits until every photo has finished uploading. Before it uploads, the device shrinks the photo to at most 1600 pixels wide (see "How they're kept private"), so a photo's original size doesn't matter. A photo that is already 1600 pixels wide or less and 10 MB or less uploads as it is. A browser that can't read a photo's format, such as HEIC in a desktop browser other than Safari, uploads the file as it is when it's 10 MB or less, and otherwise leaves that photo out with a message saying it's too large for this browser and suggesting Safari or a JPEG copy; the other photos chosen with it are still added. Photos can't be dragged; to move one, remove it and add it again. Removing a photo deletes it permanently once the update is saved.

**How many.** An update can have up to 10 photos, and the server refuses more. Once it has 10, "Add photos" is disabled and reads "10 photos is the most." When more photos are chosen than there's room for, the first ones, in the order the picker gives them, are added up to 10 in all, and a message says how many weren't, such as "An update can have up to 10 photos, so the last 2 you chose weren't added," or, for one, "An update can have up to 10 photos, so the last one you chose wasn't added."

**How they're shown.** Wherever an update is read, in the feed and on the signed-out page (see "Public updates"), two or more photos with no text between them (empty lines don't count) show together as one **carousel**, and empty lines right after a photo or a carousel aren't shown. A photo that isn't in a carousel, such as an update's only photo or one with text above and below it, shows at full width with its caption, if any, beneath it. Which way a photo shows depends only on where it sits in the update. Screen readers hear each photo by its place among the update's photos, such as "Photo 2 of 5." In the editor, photos are always full-size cards, one under another (see "Adding").

A carousel shows one photo at a time:

- **One frame.** The carousel's photos share one frame, at full width, that keeps its shape while the reader moves between them, so nothing on the page moves. The frame takes the shape of the carousel's first photo once it has loaded, but no taller than a 3:4 portrait shape and no wider than a 16:9 landscape one. Until then it's a grey 4:3 box, and when the first photo is a placeholder it stays 4:3. Whatever its shape, the frame is never taller than 70% of the window's height, so the frame, its captions, and the dots fit on screen together; a first photo taller than that is still shown whole, with the blurred fill beside it.
- **Nothing is cropped.** Each photo is shown whole and centered in the frame, and any space beside it, or above and below it, is filled with a blurred, enlarged copy of the same photo, as on a video note (see "Video notes"). A placeholder is a grey box filling the frame.
- **Moving between photos.** On a touch screen, each swipe moves one photo along and settles on it. On a device with a pointer, round arrow buttons for the previous and next photo sit over the photo at the frame's left and right edges. They're always shown, not only on hover, except the previous arrow on the first photo and the next arrow on the last. They're large enough to tap easily, work from the keyboard, and screen readers hear them as "Previous photo" and "Next photo."
- **Where the reader is.** A small counter, such as "2 / 5," sits in the frame's top-right corner, and a row of dots below the carousel, under the captions, has one dot per photo, with the current one darker. The dots only mark the place; they aren't buttons.
- **Captions.** Each photo's caption sits under it and moves with it. The carousel keeps the height of its tallest caption, so nothing below it moves as the reader goes from photo to photo.

**Who sees them.** Photos and captions are seen by exactly the people who can see the update (see [access.md](access.md)). They never appear on the gate or in emails, except the photos of public updates, which appear on the signed-out page (see "Public updates").

**How they're kept private.** Photos are stored privately with Cloudinary, a photo-hosting service.
- Before a photo leaves the device, the browser shrinks it to at most 1600 pixels wide and saves it as a JPEG, which also drops its embedded details. Animated GIFs, and photos already 1600 pixels wide or less and 10 MB or less, are the exceptions and upload as they are (Cloudinary removes their embedded details, below). The photo's date is read from the original first (see "Dating an update from its photos").
- Before storing a photo, Cloudinary shrinks it to at most 1600 pixels wide and removes its embedded details, such as location and camera, so the file as taken is never kept.
- Nobody can view a stored photo without a link the server signs with the app's secret key, and the server creates those links only in the feed it sends to someone who can see the update. A link can't be guessed or altered to show a different photo or size.
- While a photo loads, a grey box holds its place.

**Deleting.** Deleting an update, or removing a photo while editing, deletes the photo from Cloudinary as well as from the app. If Cloudinary can't be reached at that moment, the photo still disappears from the app at once (see "Stated limits" in [access.md](access.md)).

**Placeholder photos, for testing.** On test sites (previews and local development) where the operator has turned on placeholder photos with their own setting, choosing photos uploads nothing: each one is saved as a placeholder, shown as a plain grey box in a 4:3 shape, or filling the frame in a carousel, with its caption beneath. Placeholders behave like photos in every other way: they count toward the 10, take captions, can be removed, and count in notification subjects. The production site never accepts placeholders, whatever its settings. Where real photos are also turned on, new photos are real, and placeholders saved earlier stay grey boxes.

There is no reordering or full-screen view, and supporters can't add photos. A video is its own kind of update (see "Video updates"), not a photo.

## Dating an update from its photos

A family member adding photos from the past can date the update to when they were taken instead of when it's posted. Under Post settings, once photos are on, **"Use the date from my photos"** is unchecked by default, so ordinary updates are dated when they're posted.

- **Checking it** dates the update to the earliest date and time found in the embedded details of its photos, and unchecks "Notify everyone by email" so a post about the past doesn't email the network. The email box can be checked again. A **Posted** date and time field appears showing the chosen date; it can be changed by hand, and once it has been, adding or removing photos no longer changes it. While it hasn't been changed by hand, adding or removing photos updates it to the earliest date among the photos that remain.
- **The date is read on the device**, from each photo as it's chosen, before it's uploaded. Cloudinary removes the embedded details when it stores the photo (see "Photos"), so the only thing kept is that one date, stored with the photo as its **taken date**, and only when it falls within the allowed dates below (otherwise the photo has none). Dates are read in the device's time zone, since photos record the camera's local time without one. A photo's taken date is shown only to family members, in the editor, never to supporters.
- **When no photo has a date**, which is common for screenshots, photos forwarded through messaging apps, and scans, a note under the checkbox says so, and the Posted field starts at the current time, to be set by hand.
- **Allowed dates** run from 1 January 1900 up to the current time. The server refuses anything outside them, and only family members can choose one. A date from a camera with a wrong clock, such as 1 January 1970, is allowed, so it's shown for the family member to correct.
- **Editing** an update shows its Posted date and time, which can be changed to any allowed date. Changing it never sends emails. "Use the date from my photos" works there too, using the taken dates of the photos already in the update as well as those added during the edit. A photo posted before taken dates were kept has none.
- **The feed** places an update by its posted date, so one dated in the past appears among the older updates, not at the top. For readers whose page is open it still counts as a new update (see "The feed"), and the "posted" time on it is the chosen date.
- **Nothing requires text.** A photos-only update can be posted at any date, and edited later to add text.

Placeholder photos have no embedded dates.

## Video updates

A family member can post an update that is a video instead of text. It has no text and no photos. Everyone in its audience sees it in the feed in place of the update's text, in the same player as a video note: a still in a 16:9 shape, shown whole over a blurred backdrop, playing in place with sound and the browser's controls. It has no note color. Starting one video pauses any other that's playing, including a video note. Videos never play on their own. If a video can't be shown, its place says "This video can't be shown right now," and the rest of the page works as usual.

The post form's Video tab holds the same recorder as a video note, so opening the tab turns the camera on and shows the live preview with "Start recording" at its bottom. "Start recording" begins a 3, 2, 1 countdown, then records until "Stop." There is no time limit. While recording, the tab shows how long the recording has run. Recording also stops if the page is hidden, and if the recording reaches 100 MB, which can still be posted. Review plays the video back unmirrored, with "Post" and "Re-record." "Re-record" discards it and returns to the live preview. Nothing uploads until "Post." "Upload a video instead" works the same way as for a note, including when the camera can't be used. A file over 100 MB is refused. A file of any length is accepted, as long as it is under 100 MB. If the upload fails, the form keeps the video and offers "Try again."

A video update can't be edited, and can't be public (see "Public updates"). To change it, delete it and post another. Deleting it deletes the video from Cloudinary first; if that fails, the update stays.

### Dating a video

A video uploaded from the device can date its update the way photos do (see "Dating an update from its photos"). Once one is chosen with "Upload a video instead," Post settings shows **"Use the date from my video."** It is unchecked by default, and a recorded video doesn't offer it, because it was made now. Checking it dates the update to when the file says it was recorded, unchecks "Notify everyone by email" (which can be checked again), and shows a **Posted** date and time that can be changed by hand.

- **The date is read on the device** from the file's embedded details, before upload. Only the resulting date is kept, as the update's posted date; nothing else is read or stored. Files that carry no date, or one outside the allowed dates, have none. The file's last-modified time is never used, because a copied or forwarded file would silently take the copy's date.
- **When the file has no date,** a note under the checkbox says so, and the Posted field starts at the current time, to be set by hand.
- **Allowed dates and the feed** are the same as for photos. The server refuses a date outside them, and only family members can choose one.
- **It can't be corrected after posting,** because a video update can't be edited. To change the date, delete the update and post it again.

The wall's filter bar quotes `[Video]`, the way a photo-only update is quoted as `[Photo]`.

Videos are stored and delivered the same way as video notes (see [access.md](access.md#stated-limits)). The server refuses a video over 100 MB. One that isn't finished uploading, or that was already posted as a note or an update, is refused, and the file stays where it is.

## Reactions

Everyone who can see an update can react to it and to its notes: family members and supporters, including readers who haven't given a name or email (see "Audience"). Reactions are shown only as emoji, with no labels.

**The catalog.** Every reaction comes from a fixed catalog in the app, with no images or data from any other service. The **usual reactions** are ❤️ 🤗 💪 👏 🎉 😂. Its order, listed here in groups for reading, is the order reactions appear everywhere; the app shows it as one list:

- **Love:** ❤️ 🧡 💛 💚 💙 💜 🤍 💖 ❤️‍🩹 🫶 🥰 😘
- **Support:** 🤗 🫂 💪 🙏 🙌 👏 👍 🤝 🤞 🫡 🕯️ 🕊️
- **Hope:** 🌻 💐 🌹 🌈 ☀️ ⭐ ✨ 🌱 🦋 🍀
- **Joy:** 🎉 🎊 😂 🤣 😊 😁 🤩 🏆 💯 🔥
- **Sad:** 😢 😭 💔 🥀 😔 🥺 🥹 😟 😮‍💨
- **Angry:** 😠 😡 🤬 🙄 😒 😩 😫 🤯 🖕
- **Dark humor:** 💀 ⚰️ 👻 🙃 🫠 😅 😬 🤡 🤦 🤷

Each emoji has a name for screen readers, such as "Red heart" or "Skull." Emoji have no skin-tone variants.

**Each update has its own set** of up to six reactions from the catalog, chosen when it's posted and, for a text update, changeable by editing it (see "Posting" and "Editing"). It's the usual six unless the family chose otherwise. An update can allow no reactions.

**Notes share one family-wide set** of up to six reactions from the catalog, chosen by family members on the People page (see [access.md](access.md#reactions-on-notes)). It's the usual six unless the family chose otherwise, and it can be empty, which allows no reactions on notes. It applies to every note, whoever wrote it.

Each person has at most one reaction on a given update, and at most one on a given note. Picking a different emoji replaces it; picking the same one again removes it. Editing an update keeps its reactions and its notes' reactions, and changing the family's note set keeps every note's reactions, including reactions with emoji no longer allowed: those stay shown and counted, but no one can pick them again. Anyone can always remove their own reaction, even when its emoji is no longer allowed.

The React button and the summary work the same way on an update and on a note.

- **A React button.** It's round and shows a heart with a plus until the viewer has reacted, then shows their emoji. On a computer, resting the pointer on it briefly opens a tray of the allowed emoji, in catalog order, which stays open while the pointer moves onto it; clicking the button opens it too. On a phone, tapping the button opens the tray. The tray floats above the button, or just below it when there isn't room above. Tapping an emoji picks it and closes the tray; the viewer's current emoji is highlighted in the tray, and is in the tray even when it's no longer allowed, so it can be removed. Pressing Escape or tapping elsewhere closes the tray. The button and emoji are large enough to tap easily, work from the keyboard, and are described for screen readers. On an update or note that allows no reactions, the button is hidden, except for a viewer who already reacted, whose button shows their emoji and opens a tray of just that one, to remove it.
- **A summary** in plain text next to the React button, once anyone has reacted, such as "❤️🤗👏": up to three of the emoji used, most-used first, with ties in catalog order, a little smaller than the button's emoji. It's shown even on an update or note that allows no reactions. Screen readers also hear how many people reacted. On a computer, resting the pointer on it shows who reacted. Tapping it shows the same list under that row, and tapping again hides it. The list has one line per person with their emoji, such as "Ana Rivera ❤️", with the viewer first as "You ❤️" and everyone who isn't named to the viewer counted at the end, as in "and 2 others."

On an update, that row is the footer's, with **Leave a note**, and for family members **Edit** and **Delete** (see "The feed"). On a note, it sits under the note, with either **Delete** and the time, or the author control holding **Delete** (see "Reacting to a note").

**The server enforces the set.** A new reaction is accepted only when its emoji is in the update's current set, or, for a note, the family's current note set. Removing one's own reaction is always accepted. Only family members choose an update's set, and only admins choose the family's note set.

**A reader sees who reacted only among the people they can see notes from.** Every reaction on an update or a note is counted, and the summary and the total include all of them, but a reactor is named only to a reader who sees that person's notes (see "Who sees a note"): family members are named to everyone, and a family member sees every name. A supporter sees the names of family members, of supporters who share a group with them, of other supporters in no group when they're in none themselves, and their own. Every other reactor is counted without a name, under "and 2 others." The server never sends a name the reader isn't to see, and never a group. Only names are shown, never emails. Family members and supporters appear under the name on their record. A reader who hasn't given a name is never named, only counted; once they give a name, their earlier reaction shows it to the readers who may see it, and a later change of name shows there too (see [access.md](access.md#changing-your-name)). Who may be named is decided when the page loads, from the groups as they are then.

A removed person's reactions are neither shown nor counted, and a removed person can't react, since they can't sign in. Restoring a supporter brings their reactions back.

Reacting never asks for confirmation, and reactions send no emails or notifications. Others' new reactions appear when the page is reloaded.

## Notes

Everyone who can see an update, family members and supporters alike, can leave notes of support on it (see "Audience"). A reader sees the notes their family and their own part of the support network leave (see "Who sees a note"): sharing them is the point, and keeping each group's notes among its own lets people write freely.

A note is either a written note or a video note. It has:

- for a written note, a **body** of plain text, 1 to 1,000 characters. Line breaks are kept, and web addresses become links.
- for a video note, a **video** of up to 60 seconds, with sound, and no text (see "Video notes").
- a **color** from a fixed palette of six. A written note's card is filled with the color, and its text uses a darker shade of the same hue that meets WCAG AA contrast. A video note's card is framed in the color (see "Video notes").
- its **author**. A video note shows the author's name as a signature, such as "— Ana Rivera." A written note doesn't, because people sign their written notes themselves; its author and when it was left are behind a small author control instead (see "The written note's author"). A family member's note is always marked "Family," on the card itself, so a supporter can't pass as a family member by signing a name in their text.
- when it was **left**

### Who sees a note

A note is seen only by someone who can see its update (see "Audience"), and then only if one of these is true:

- The reader is a **family member**. Family members see every note on every update they can see, including notes for family members only.
- The reader is the note's **author**.
- The note's author is a family member, and the note is shared with the update's audience (see "Leaving a note"). Every reader of the update sees it.
- The reader and the author are both supporters, and they **share a group**, or both are **in no group**.

A supporter's groups are the groups they belong to (see [access.md](access.md#groups)), counted only while their email is verified and they haven't been removed, as when a group's updates are shown to them. A supporter with none, including one in a group whose email isn't verified yet, and anyone who reads without an email, is **in no group**. Supporters in no group see each other's notes, as everyone did before a family had groups, so a family with no groups sees no difference. A supporter in several groups sees the notes of everyone they share any of them with.

This is decided for each note at the moment a page is loaded, from the groups as they are then, not as they were when the note was left: adding a supporter to a group, removing them, or deleting a group changes who sees their notes, and what they see, on the next page load. Their notes stay on the update and no one is told. An author always sees their own notes and can delete them, even when no other supporter can see them. When a supporter becomes a family member, the notes they left before stay on their updates but become notes for family members only, so what was written for a group's eyes never reaches everyone.

A reader who can't see a note never learns it exists. It isn't in the feed, the wall, or a "See all 14 notes" count, no reaction on it is shown or counted, a request that names it gets the same "not found" as a note that doesn't exist (reacting to it, deleting it), and nothing says why some notes aren't shown. The server decides this on every request and never sends a note, or an author's groups, that the reader isn't to see.

### Leaving a note

Each update's footer has a round "Leave a note" button showing a speech bubble with a heart, in the same row as React. It opens a dialog with two tabs, "Written note" and "Video note," starting on "Written note," which has a text box. Below either tab are a row of the palette's colors with one chosen at random and the name, then "Leave note" for a written note or "Post" for a video. The dialog shows the note in its chosen color as it's written, and picking a different color changes it at once. "Cancel" closes the dialog and discards the note.

A note needs a name. The dialog shows "Your name", filled in with the name on their record, or empty if they haven't given one, and they can change it. Leaving the note saves that name on their record (see [access.md](access.md#changing-your-name)). Cancelling, or a note that isn't saved, leaves the name as it was. The dialog never asks for an email.

**A family member also chooses who sees the note.** Under the name and color, the dialog asks "Who sees this note?" with two choices: **Everyone who can see this update**, selected to begin with, and **Family members only**, which shows a padlock on the note. The server requires the choice from a family member and refuses it from anyone else; a supporter's note is seen as set out under "Who sees a note." A note for family members only is seen only by family members, and so is every reaction on it. Family members see it with a small padlock and "Family only" beside the "Family" mark. The choice can't be changed later: delete the note and leave another.

A person can leave any number of notes on an update that allows notes, up to 20 notes an hour across the family, written and video notes together, so one person can't flood the wall. Notes send no emails or notifications. Others' new notes appear when the page is reloaded.

### Allowing notes

Each update either allows notes or doesn't, set by "Allow notes" in Post settings when it's posted and changeable by editing a text update (see "Posting" and "Editing"). On an update that doesn't allow notes, no one can leave a new one: its footer has no "Leave a note" button, it has no "Leave a note" button beside it (see "Notes beside an update"), and the server refuses a new note on it, so posting from a note dialog opened before notes were turned off says "Notes are turned off for this update". The notes already on it stay: they're shown beside the update and on the wall, and anyone can still react to them, and their authors and family members can still delete them. Turning notes back on brings back "Leave a note."

**The family's default.** The People page has a "New updates allow notes" setting (see [access.md](access.md#notes-on-new-updates)). It decides only whether "Allow notes" starts checked in Post settings. Changing it never changes an update already posted. It's on unless the family turned it off, and updates posted before it existed allow notes.

Only family members can set "Allow notes" on an update, and only admins can change the family's default; the server refuses anyone else.

### Video notes

The note dialog's "Video note" tab holds the recorder; "Written note" switches back, keeping what was written. The name and color work the same in both. The camera is on only while the "Video note" tab is open and nothing has been recorded or chosen; switching tabs, closing the dialog, or finishing a recording turns it off.

**Recording.** Opening the tab turns the camera on; the first time, the browser asks for the camera and microphone, and until it's allowed the space where the camera view will be says "Waiting for camera access…". Once allowed, that space shows the live camera view, mirrored like a selfie, so the person can see themselves and their background before recording. Nothing is recorded yet. The recorder's controls sit over the bottom of the camera view, one at a time in the same place: "Start recording," which begins a 3, 2, 1 countdown over the view and then records; "Cancel countdown" during the countdown, which returns to the live view with "Start recording"; and "Stop" while recording. While recording, the dialog also shows the time left out of 60 seconds. Recording stops at "Stop" or when the 60 seconds run out.

**Reviewing.** As soon as recording stops, the dialog plays the video back, unmirrored, as everyone else will see it, with "Post" and "Re-record" buttons. "Re-record" discards the video and returns to the live camera view with "Start recording." Nothing leaves the device until "Post." "Cancel," at any point, closes the dialog and discards the video.

**Posting.** "Post" uploads the video, showing its progress, and the note appears once the upload finishes. If the upload fails, the dialog keeps the video and offers "Try again."

**Uploading instead.** The recorder also offers "Upload a video instead" for anyone whose browser can't use the camera, such as when they've refused access or are in an email app's built-in browser. It picks a video file from the device, which goes to the same review step. A video longer than 60 seconds is refused with a message saying so. If the camera can't be used, the recorder says why and offers only the upload.

**The card.** A video note's card shows a still from the video in a 16:9 landscape shape, filling the card edge to edge inside a thin frame in the note's color, with a play button over it. A video of another shape, such as one recorded upright on a phone, is shown whole and centered, and the space beside it is filled with a blurred, enlarged copy of its still, so nothing is cropped and there are no empty bars. While it plays, that blurred backdrop stays the still. Below the video, a strip in the note's color carries the signature, with a "Family" mark beside it for a family member's note, and when it was left. Tapping the play button plays the video right there in the card, in the same shape, with sound and the browser's video controls, including full screen. Starting one video pauses any other that's playing. Videos never play on their own. If a video can't be shown, for example because the video host is misconfigured, its card says "This video can't be shown right now," and the rest of the page works as usual.

Video notes are stored and delivered by Cloudinary, which also converts them to a format every browser plays (see [access.md](access.md#stated-limits) for how links to them work).

### Notes beside an update

The notes the reader sees (see "Who sees a note") on an update are always shown, newest first, as colored cards: beside the update's card on a wide screen, and below it on a phone. Up to six are shown; when there are more, a "See all 14 notes" link opens the wall showing only that update's notes.

On a wide screen, an update with no notes shown to the reader that allows notes has a round "Leave a note" button beside it instead, at the top, filled with the palette's Oak color. It opens the same dialog as the footer's. A phone doesn't show it, because there notes stack below the update and an extra button under every note-less update would crowd the feed; the footer's button serves instead. The button goes away when the update's first note appears, including when that note arrives through the feed's regular check, and when the update stops allowing notes.

### The wall

The wall, at `/f/<slug>/wall` and linked from "Notes" in the navigation bar, is headed "Notes of support." It shows every note the reader sees (see "Who sees a note"), newest first, as colored cards in columns of uneven heights: one column on a phone, up to three on a computer. Each card shows the note as described under "Notes": a video note with its signature and when it was left, a written note with its author control. Opened from an update's "See all" link, it shows only that update's notes, under a bar that says so, naming the update by its author, date, and first line, with a "Show all notes" button that clears the filter. Filtered to an update outside the reader's audience, it shows what it shows for an update that doesn't exist. Everyone signed in to the family can open it; anyone else sees the gate.

### Reacting to a note

The rules, the React button, the tray, and the summary are the ones under "Reactions," with the family's note set: the usual six unless the family chose otherwise on the People page. Everyone who can see a note's update can react to the note, supporters included. On a video note they sit under the signature, with the time and Delete on that row. On a written note they sit under the text, with the "Family" mark and the author control on that row; Delete is behind the author control.

### The written note's author

A written note's card doesn't show its author's name or the time. Its bottom row ends in a quiet "···" author control, small and muted but with a full-size tap area. On a computer, resting the pointer on it shows the author's name and when the note was left, such as "Ana Rivera · Oct 17, 2026, 3:04 PM," in the same floating style as the list of who reacted, with "Delete note" on a second line for those who may delete the note; the pointer can move onto it to press it. On a phone, tapping it shows the same lines under that row, and tapping again hides it. Screen readers hear the author and time as the control's name. A family member's note keeps its "Family" mark on the card, beside the control.

### Deleting a note

The note's author, and any family member, can delete a note, after an inline confirmation. Deletion is permanent, and it deletes the note's reactions. Deleting a video note also deletes its video from Cloudinary, as does deleting the update it's on. Notes can't be edited; to change one, delete it and leave another.

A removed person's notes are neither shown nor counted, and a removed person can't leave a note, since they can't sign in. Restoring a supporter brings their notes back.

## How to help

The page at `/f/<slug>/help`, headed "How to Help" under the navigation bar, starts with the family's message, when there is one (see "The family's message"), and lists what the family needs. Anyone signed in to the family can read it, whatever groups they're in: requests and the family's message are never shared with groups only. Anyone else sees the gate.

A request has:

- a **description**: formatted text of up to 2,000 characters, with the same formatting as an update except photos (see "An update"). It can't be empty. A request written before descriptions could be formatted shows as it always did, with line breaks kept and web addresses as links.
- how many people can take it: **1**, a **number up to 99**, or **many** (the form's "Everyone can help with this" checkbox). In smaller, lighter text, the page shows the count in parentheses, kept together on one line (see "Who has offered"). When the description ends in a paragraph, the count follows that paragraph's last word; when it ends in a list or quote, the count goes on its own line below it.
- whether an offer needs a name: the form's **Require name** checkbox, checked by default. Unchecked suits requests like prayers or "be kind to a stranger," where anyone can offer without saying who they are.
- whether an offer needs an email: the form's **Require email** checkbox, unchecked by default, for when the family needs a way to reach whoever helps.
- whether an offer needs a phone number: the form's **Require phone** checkbox, unchecked by default, for when the family needs to call or text whoever helps.
- an optional **date**, and an optional **time** that can be given only with a date. Both are kept exactly as typed, with no time zone, because the need happens where the family is. They show above the body in smaller, lighter text, such as "Sat, Oct 17" or "Sat, Oct 17 · 5:30 PM."

Family members add, edit, and delete requests. Only they see the form for adding one, below the family's message under the heading "What Would Help," with the requests below it under "All Requests." The form starts with the update editor, without **Add photos**, for the description, then the date and time, then "Who Can Help," with "Everyone can help with this," "How many people are needed?", Require name, Require email, and Require phone. Edit, Mark as resolved, and Delete are in a ⋮ menu at the top right of each request, shown only to family members. Editing can change anything, including the checkboxes, date, and time; offers already made stay as they are. Deleting asks for confirmation on the page and removes every offer on that request. A family can have at most 100.

Requests are shown in this order:

1. Upcoming dated requests, soonest first. On the same date, one without a time comes before those with one.
2. Requests without a date, oldest first.
3. Resolved requests, most recently resolved first, whatever their date.
4. Past requests, most recently past first.

A request is past, by the clock of the device showing it, from the start of the next day when it has only a date, and from its time when it has both. A past request's text is struck through, like a covered one but without the check, and **✋ I can help with this** is hidden from anyone who hasn't offered on it. Since "past" depends on the viewer's clock, the server doesn't refuse offers on a past request.

### Resolving a request

A family member marks a request resolved when the need is met, for example an "Everyone can help with this" request the community has answered, which never fills on its own. Resolving keeps the request and everyone who offered on it, so the family can still see and thank them, where deleting would remove both.

**Mark as resolved** is in the request's ⋮ menu. It takes effect at once, with no confirmation, because **Reopen**, in the same menu once a request is resolved, undoes it. Any family member can resolve or reopen any request. Editing a resolved request leaves it resolved.

Everyone signed in to the family sees a resolved request the way they see a covered one: its text struck through, with a green check in front of it, and the count beside it unchanged and not struck through. **✋ I can help with this** is hidden from anyone who hasn't offered on it.

The server refuses a new offer on a resolved request and stores nothing for it. Someone who already offered still sees "You are helping" and can still withdraw, and family members still see who offered and can remove an offer. Reopening lets people offer again. Resolving and reopening send no emails, and a resolved request still counts toward showing supporters "How to help" in the navigation bar. Others see the change when they next load the page.

### The family's message

Above everything else on the page, the family can keep a message for everyone who opens it, in up to three parts, each optional:

1. **An introduction**, as plain text on the page with no box or heading of its own, such as "Thank you for your care and support! We deeply appreciate it, and are so grateful for you all."
2. **Do**, under the heading "Do:", in a shaded box: what helps, such as "Send a card" or "Drop off a meal."
3. **Don't**, under the heading "Don't:", in a shaded box: what they'd rather people not send or do, such as "Please don't send flowers, and please hold off on visits for now."

Each part is formatted text of up to 2,000 characters, with the same formatting as an update except photos (see "An update"). An empty part isn't shown, and with nothing written the page starts with the requests. A message written before the page had parts is the introduction, and one written before it could be formatted shows as it always did, with line breaks kept and web addresses as links.

Any family member can write, change, or remove the message. They see an **Edit** button at the top right of the message or, when it's empty, an **Add a message for supporters** button in its place. Either one turns the whole message into three update editors, without **Add photos**, one under the other: the introduction's, whose empty box shows the grey hint "Thank you for your care and support! We deeply appreciate it, and are so grateful for you all.", then "Do:" and "Don't:" with an editor under each. One **Save** and **Cancel** below them cover all three. Saving a part empty removes it. If two family members edit at once, the last save wins.

Everyone signed in to the family reads the message, the same as the requests. It never appears on the gate or in emails, and writing or changing it sends no emails or notifications. Others see a change when they next load the page.

Supporters see "How to help" in the navigation bar once any part of the family's message is written or there is at least one request (see "Look and feel" in [MASTER_SPEC.md](MASTER_SPEC.md)).

### Offering to help

Anyone signed in can press **✋ I can help with this**. What happens next depends on the request and on what's already on the person's record:

- **A name**, when the request requires one and the person doesn't have one: pressing the button shows "Your name" on that request, the same way a note asks. The name goes on their record. A person who already has a name offers under it and can't change it here. On a request that doesn't require a name, a person without one offers without one, and a person with one still offers under it.
- **An email**, when the request requires one and the person has no email on their record: pressing the button shows "Your email," saying only the family will see it. It's kept with that offer, as a way for the family to reach them, and nowhere else: it doesn't go on their record, isn't verified, sends nothing, doesn't appear on the People page, and doesn't sign them up for notifications. Withdrawing deletes it. A person with an email on their record, verified or not, isn't asked; the family sees that one.
- **A phone number**, when the request requires one, the person is a supporter, and they have no phone number on their record: pressing the button shows "Your phone number," saying only the family will see it. Unlike an email given here, it goes on their record (see [access.md](access.md#your-phone-number)), so it stays after they withdraw, and they can change or clear it from the menu. Family members aren't asked.

Whatever is asked for shows together on that request, and **✋ I can help with this** becomes a solid black **Confirm** button with a Cancel button beside it. Pressing Confirm makes the offer; Cancel puts the original button back. Once someone has offered, the button goes away and "👍 You are helping" takes its place, whether or not the request is covered.

To withdraw, the person presses the **×** just after "You are helping." On a computer it appears when resting on that line or reaching it with the keyboard; on a touch screen it is always shown. It opens a dialog, "Need to bow out? No problem — thanks for letting us know," with **Cancel** and **Confirm**. Confirming withdraws the offer.

One offer per person per request. When a numbered request already has that many offers, another person is told someone else just took it, and nothing is stored for them. If two people take the last place at the same moment, one offer is kept. Withdrawing, or a family member removing an offer, opens the place again. Lowering the number does not remove offers already made. The request is covered once at least that many active offers exist. A "many" request never fills.

### Who has offered

The count beside the request says how many people it needs and how it stands:

- "(1 person)," "(4 people)," or "(everyone)" before anyone offers, and "(everyone)" always for a "many" request
- "(4 people, need 3 more)" once a numbered request has some offers but isn't covered
- "(4 people)" again once it is covered

A covered request's text is struck through, with a green check in front of it. The count isn't struck through.

**✋ I can help with this** is hidden from anyone who hasn't offered on a covered request.

Only family members see who offered. Under each request, they see the list of everyone who offered, with **Remove** on each name. An offer from someone without a name shows as "Someone"; once they give a name, for example on another request, it shows that name, as reactions do. Removing asks for confirmation. Supporters see the count and their own "You are helping," never anyone else's name, so offering doesn't invite comparison between supporters, while the family can still coordinate with and thank each person.

The server sends a supporter only the number of offers and whether one of them is theirs: never another person's name, email, phone number, or id, and not the email they gave with their own offer. Family members see each name, with an email beside it when there is one: the email given with the offer, or else the one on the person's record. A supporter's phone number, when they have one on their record, shows beside it too, as a link that calls it on a phone, whether or not the request requires one. A supporter can't add, edit, or delete a request, and can't remove someone else's offer.

A removed person's offers are hidden and don't fill a place, and a removed person can't offer. Restoring a supporter brings their offers back, which can leave a numbered request with more offers than its number.

Offering on a numbered request emails the family's other family members that someone offered to help, with a link to this page and none of the request's text. It does not email the person who offered, supporters, or removed family members. Offering again, withdrawing, a family member removing an offer, and any offer on a "many" request send nothing. The offer is kept if the email can't be sent. Others' new offers appear when the page is reloaded.

## Notifications

When an update is posted with "Notify everyone by email" (or "Notify these groups by email") checked, one email goes to each person in its audience who has notifications on and has not been removed, except the family member who posted it:

- every family member, whether or not they have signed in yet, since family members are added on purpose by the operator or another family member;
- every supporter with a verified email (see [access.md](access.md#getting-notification-emails)) who can see the update: all of them for an update shared with everyone, or those in at least one of its groups. A public update goes to the same people as one shared with everyone.

Changing an update's audience, by editing it or deleting a group, sends no emails.

Notifications are on when someone is added or gives an email, and anyone signed in with an email can turn them off or back on (see [access.md](access.md#signing-out-and-notifications)).

- The subject and body say only that there is a new update from the family, using the family's display name, with a link to the family's site. A supporter who belongs to a group with a View gets the email under that View's name, linking to its domain (see [access.md](access.md#emails)). They never include any update content, or who the update is shared with. When the update has photos, the subject says how many, as in "Sam's Updates has a new update (2 photos)"; the photos themselves are never attached or linked. When the update is a video, the subject says so, as in "Sam's Updates has a new update (video)"; the video is never attached or linked.
- Each email has an unsubscribe link to a page with a "Turn off notifications" button, which works without signing in. The button, rather than the link alone, keeps email security scanners that open links from unsubscribing people.
- Each email also has `List-Unsubscribe` and `List-Unsubscribe-Post` headers, so mail apps that offer their own "Unsubscribe" button can turn notifications off in one click. Scanners don't send that request.
- If the emails can't be sent, the update is still posted.

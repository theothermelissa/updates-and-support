# Implementation plan: create a group from Post settings

Spec: [updates.md](spec/updates.md) ("Choosing it", "Creating a group from here"), [access.md](spec/access.md) ("Managing groups").

## Approach

All client work; the server already has `POST groups` (`createGroup`), which requires an admin and enforces name length, uniqueness and the 50-group limit. No server, schema, or API change.

1. **`src/pages/FamilyHome.tsx`**: pass `canCreateGroup={me.person.role === "family" && me.person.isAdmin}` to `Feed`.
2. **`src/pages/Feed.tsx`**: `Feed` takes `canCreateGroup`, and defines `createGroup(name)`: `api(slug, "groups", POST {name})`; on success, adds the group to `groups` state (sorted by name) and calls `load()`; returns `{ group }` or `{ error }`. Passes `canCreateGroup` and `onCreateGroup` down to `PostForm` and `UpdateItem`, and on to `PostSettings`.
3. **`src/components/postSettings.tsx`**:
   - `choosingAudience` is also true when `canCreateGroup`.
   - "Only these groups" shows when `groups.length > 0 || canCreateGroup`.
   - In `AudienceChooser`, under the checkboxes, a **New group** input and Add button (not a nested `<form>`; Enter is handled with `onKeyDown`). On success it checks the new group (`onAudience`), clears the box, and shows the "Nobody is in this group yet…" note. A refusal shows beside the box.
   - Name input uses `maxLength` 50 (same constant as the People page).

## Tests

- Server rule unchanged and already covered by the existing `createGroup` admin/duplicate tests; I'll confirm they exist before relying on that.
- No new unit test: the UI is glue. Verify by hand in the preview as an admin (create first group in a family with none; create a duplicate name; check the new group is selected and posting works) and as a non-admin family member (no box).

## Cut for speed

- No inline member picking: a new group is empty until an admin adds supporters on the People page.
- The "nobody is in this group" note disappears when the form is reset or reloaded.

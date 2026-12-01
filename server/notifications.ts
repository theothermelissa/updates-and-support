import { canSeeUpdate } from "./audience.js";
import { newVerificationLink } from "./auth.js";
import type { Db } from "./db.js";
import { notificationEmail, verificationEmail, type SendEmails } from "./email.js";
import { RequestError } from "./errors.js";
import { familyBase, familyHome } from "./familyDomain.js";
import type { Audience, Person } from "./generated/prisma/client.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Emails the people who can see a new update (see canSeeUpdate) that it's there, with how many
// photos it has: every opted-in, active family member but its author, and every verified,
// opted-in, active supporter in its audience. Family members aren't verified first, since
// they're added on purpose. The email never names the update's audience.
export async function notifyNewUpdate(db: Db, send: SendEmails, updateId: string, photos = 0, video = false): Promise<void> {
  const update = await db.update.findUniqueOrThrow({
    where: { id: updateId },
    select: { familyId: true, authorId: true, audience: true, groups: { select: { groupId: true } } },
  });
  const audience = canSeeUpdate({
    familyId: update.familyId,
    audience: update.audience,
    groupIds: update.groups.map((g) => g.groupId),
  });
  const family = await db.family.findUniqueOrThrow({
    where: { id: update.familyId },
    include: {
      people: {
        where: {
          AND: [
            audience,
            // These matter beyond the audience: canSeeUpdate doesn't check removal or
            // verification for everyone-updates or for family members.
            {
              id: { not: update.authorId },
              email: { not: null },
              OR: [{ role: "family" }, { emailVerifiedAt: { not: null } }],
              notificationsOn: true,
              removedAt: null,
            },
          ],
        },
        select: { id: true, role: true, email: true, unsubscribeToken: true },
      },
    },
  });
  const groupIds = update.groups.map((g) => g.groupId);
  const views = await viewsFor(db, family, family.people, update.audience, groupIds);
  await send(
    family.people.flatMap(({ id, email, unsubscribeToken }) => {
      if (!email) return [];
      // A supporter in a View's group, where this update shows, hears from that View.
      const view = views.get(id);
      const site = view ? `https://${view.domain}` : familyBase(family);
      return [
        notificationEmail(
          email,
          view?.name ?? family.displayName,
          photos,
          {
            site: view ? site : familyHome(family),
            unsubscribePage: `${site}/f/${family.slug}/unsubscribe#token=${unsubscribeToken}`,
            oneClickUnsubscribe: `${site}/api/f/${family.slug}/unsubscribe?token=${unsubscribeToken}`,
          },
          video,
        ),
      ];
    }),
  );
}

// Which View each supporter's email comes from: the oldest View (by when its domain was attached,
// then by id) whose group they're in and on which this update shows, which is any View for an
// update shared with everyone or publicly, and one of its groups otherwise. Anyone missing from the
// result gets the family's own name and address, as do family members. A family with no Views
// costs one query.
async function viewsFor(
  db: Db,
  family: { id: string; inviteOnly: boolean },
  people: { id: string; role: string }[],
  audience: Audience,
  updateGroupIds: string[],
): Promise<Map<string, { domain: string; name: string | null }>> {
  const chosen = new Map<string, { domain: string; name: string | null }>();
  if (!family.inviteOnly) return chosen;
  const views = await db.group.findMany({
    where: { familyId: family.id, domain: { not: null } },
    orderBy: [{ domainAttachedAt: "asc" }, { id: "asc" }],
    select: { id: true, domain: true, viewName: true },
  });
  if (views.length === 0) return chosen;
  const memberships = await db.groupMember.findMany({
    where: { groupId: { in: views.map((v) => v.id) }, personId: { in: people.filter((p) => p.role === "supporter").map((p) => p.id) } },
    select: { groupId: true, personId: true },
  });
  const showsOn = (groupId: string) => audience !== "groups" || updateGroupIds.includes(groupId);
  for (const view of views) {
    if (!view.domain || !showsOn(view.id)) continue;
    for (const m of memberships) {
      if (m.groupId === view.id && !chosen.has(m.personId)) chosen.set(m.personId, { domain: view.domain, name: view.viewName });
    }
  }
  return chosen;
}

// Turns off notifications for the person with this token, only at their own
// family's address. Returns nothing either way, so tokens can't be probed.
export async function unsubscribe(db: Db, slug: string, token: string): Promise<void> {
  // Postgres raises an error comparing a non-UUID to a UUID column, so turn those away first.
  if (!UUID.test(token)) return;
  await db.person.updateMany({
    where: { unsubscribeToken: token, family: { slug } },
    data: { notificationsOn: false },
  });
}

// Anyone signed in turning their own notifications on or off.
export async function setNotifications(db: Db, person: Person, on: unknown): Promise<Person> {
  if (typeof on !== "boolean") throw new RequestError(400, "Expected on: true or false");
  return db.person.update({ where: { id: person.id }, data: { notificationsOn: on } });
}

// Active supporters with an email they haven't verified, for the one-time verification send.
// Not in invite-only families, which have no question to sign in with a verification link.
export function unverifiedSupporters(db: Db) {
  return db.person.findMany({
    where: {
      role: "supporter",
      email: { not: null },
      emailVerifiedAt: null,
      removedAt: null,
      family: { inviteOnly: false },
    },
    include: { family: true },
  });
}

// Creates a verification link for each person and emails it, with links on the family's domain
// when it has one, otherwise on siteUrl.
export async function sendVerifications(
  db: Db,
  send: SendEmails,
  people: Awaited<ReturnType<typeof unverifiedSupporters>>,
  siteUrl: string,
): Promise<void> {
  const emails = [];
  for (const person of people) {
    if (!person.email) continue;
    const link = newVerificationLink();
    await db.magicLink.create({ data: { personId: person.id, ...link.data } });
    const url = `${person.family.domain ? familyBase(person.family) : siteUrl}/f/${person.family.slug}/verify#token=${link.token}`;
    emails.push(verificationEmail(person.email, person.family.displayName, url));
  }
  await send(emails);
}

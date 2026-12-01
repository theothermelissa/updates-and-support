import type { Db } from "./db.js";
import { appUrl, signInEmail, type SendEmail } from "./email.js";
import { familyBase } from "./familyDomain.js";
import { normalizeEmail } from "./families.js";
import type { LinkPurpose, MagicLink, Person, Prisma } from "./generated/prisma/client.js";
import { hashToken, newToken } from "./tokens.js";
import type { View } from "./views.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LINK_LIFETIME = 15 * MINUTE;
const LINKS_PER_HOUR = 5;
export const VERIFY_LINK_LIFETIME = 7 * DAY;
// The sign-in link in an invite-only family's welcome email, which people may not open at once.
export const WELCOME_LINK_LIFETIME = 7 * DAY;
export const SESSION_LIFETIME = { family: 30 * DAY, supporter: 180 * DAY } as const;

// Sends a magic link if the email belongs to someone in the family who hasn't been
// removed, within the rate limit. Returns nothing either way, so callers can't learn who is a member.
// Asked on a View's domain, a supporter's link goes back to that domain under the View's name;
// a family member's goes to the family's own address, since they never sign in on a View.
export async function requestSignInLink(
  db: Db,
  send: SendEmail,
  slug: string,
  email: string,
  view: View | null = null,
): Promise<void> {
  const address = normalizeEmail(email);
  const person = await db.person.findFirst({
    where: { email: address, family: { slug }, removedAt: null },
    include: { family: true },
  });
  if (!person) return;

  const recent = await db.magicLink.count({
    where: { personId: person.id, createdAt: { gt: new Date(Date.now() - 60 * MINUTE) } },
  });
  if (recent >= LINKS_PER_HOUR) return;

  const link = newSignInLink();
  await db.magicLink.create({ data: { personId: person.id, ...link.data } });
  const onView = view && person.role === "supporter" && view.familyId === person.familyId ? view : null;
  await send(
    signInEmail(
      address,
      onView?.name ?? person.family.displayName,
      signInLinkUrl(slug, link.token, onView ? `https://${onView.domain}` : familyBase(person.family)),
    ),
  );
}

// A new sign-in link's data, for creating alongside the person it belongs to.
export function newSignInLink(lifetime = LINK_LIFETIME) {
  const token = newToken();
  return {
    token,
    data: { purpose: "sign_in" as const, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + lifetime) },
  };
}

// After "#", which browsers never send to a server: the token stays out of request
// logs and survives redirects, such as Vercel's login check on previews.
export function signInLinkUrl(slug: string, token: string, base = appUrl()): string {
  return `${base}/f/${slug}/sign-in#token=${token}`;
}

// Spends an unused, unexpired sign-in link for this family, starts a session, and
// marks the email verified. Returns the new session's token and person, or null.
export async function signInWithLink(
  db: Db,
  slug: string,
  token: string,
  options: LinkOptions = {},
): Promise<{ sessionToken: string; person: Person } | null> {
  return db.$transaction(async (tx) => {
    const found = await findUsableLink(tx, slug, token, "sign_in", options);
    if (!found) return null;
    // Removal and promotion update this row, so they take turns with this transaction:
    // removal's cleanup then sees the session created here, and spendLink re-reads the
    // person as they stand. Without the lock, removal could miss the session, or deadlock.
    await tx.$executeRaw`SELECT 1 FROM "Person" WHERE id = ${found.person.id} FOR UPDATE`;
    // Again with the option: a supporter promoted to family member since the check above must
    // not get a family session on a View.
    const person = await spendLink(tx, slug, token, "sign_in", options);
    if (!person) return null;

    const sessionToken = newToken();
    await tx.session.create({
      data: {
        personId: person.id,
        tokenHash: hashToken(sessionToken),
        expiresAt: new Date(Date.now() + SESSION_LIFETIME[person.role]),
      },
    });
    return { sessionToken, person: await markVerified(tx, person) };
  });
}

// Marks the email verified with an unexpired verification link for this family. Doesn't
// spend the link, so confirming can be repeated, and never starts a session. Returns null
// for an unusable link, or whether the link can still sign this person in with the
// community question (see signInWithVerifyLink).
export async function verifyEmail(db: Db, slug: string, token: string): Promise<{ canSignIn: boolean } | null> {
  return db.$transaction(async (tx) => {
    const found = await findUsableLink(tx, slug, token, "verify", { allowUsed: true });
    if (!found) return null;
    await markVerified(tx, found.person);
    return { canSignIn: !found.link.usedAt && found.person.role === "supporter" };
  });
}

// A new verification link's data, for creating alongside the person it belongs to.
export function newVerificationLink() {
  const token = newToken();
  return {
    token,
    data: {
      purpose: "verify" as const,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + VERIFY_LINK_LIFETIME),
    },
  };
}

// supportersOnly refuses a family member's link, before anything is spent: used on a View's domain,
// where family members never sign in. allowUsed accepts a link that was already used.
export type LinkOptions = { allowUsed?: boolean; supportersOnly?: boolean };

// The unexpired link for this token, purpose, and family, with its person, or null after
// logging why it was refused. Used links are refused unless allowUsed. Every check comes
// before any link is spent, so a link pressed on the wrong page, or at another family's
// address, still works where it belongs.
export async function findUsableLink(
  tx: Prisma.TransactionClient,
  slug: string,
  token: string,
  purpose: LinkPurpose,
  { allowUsed = false, supportersOnly = false }: LinkOptions = {},
): Promise<{ link: MagicLink; person: Person } | null> {
  const link = await tx.magicLink.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { person: { include: { family: true } } },
  });
  // Logs the reason, never the token itself, so stuck links can be diagnosed.
  const refusal = !link
    ? `no link matches the token (${token.length} characters received)`
    : link.purpose !== purpose
      ? `link is a ${link.purpose} link`
      : link.usedAt && !allowUsed
        ? "link already used"
        : link.expiresAt <= new Date()
          ? "link expired"
          : link.person.family.slug !== slug
            ? "link is for another family"
            : link.person.removedAt
              ? "person removed"
              : supportersOnly && link.person.role === "family"
                ? "family member's link on a View"
                : null;
  if (refusal || !link) {
    console.warn(`${purpose} link refused at ${slug}: ${refusal}`);
    return null;
  }
  const { person: { family: _family, ...person }, ...rest } = link;
  return { link: rest, person };
}

// Marks a usable link used and returns its person, or null.
export async function spendLink(
  tx: Prisma.TransactionClient,
  slug: string,
  token: string,
  purpose: LinkPurpose,
  options: LinkOptions = {},
): Promise<Person | null> {
  const found = await findUsableLink(tx, slug, token, purpose, options);
  if (!found) return null;
  // Conditional update: if two requests race, only one marks the link used.
  const spent = await tx.magicLink.updateMany({
    where: { id: found.link.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return spent.count === 1 ? found.person : null;
}

export async function markVerified(tx: Prisma.TransactionClient, person: Person): Promise<Person> {
  if (person.emailVerifiedAt) return person;
  return tx.person.update({ where: { id: person.id }, data: { emailVerifiedAt: new Date() } });
}

// The person signed in with this session token in this family, or null. A removed
// person's sessions are deleted on removal; checking here too covers any that slip past.
// A session lasts as long as the person's current role allows, so a supporter promoted
// to family member never keeps a supporter-length session.
export async function getSession(db: Db, slug: string, token: string): Promise<Person | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { person: { include: { family: true } } },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  if (session.person.family.slug !== slug || session.person.removedAt) return null;
  if (session.createdAt.getTime() + SESSION_LIFETIME[session.person.role] <= Date.now()) return null;
  const { family: _family, ...person } = session.person;
  return person;
}

export async function signOut(db: Db, token: string): Promise<void> {
  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

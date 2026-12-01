import type { VercelRequest } from "@vercel/node";
import { isAccentKey } from "../src/lib/accent.js";
import type { Db } from "./db.js";
import { appUrl } from "./email.js";
import { RequestError } from "./errors.js";
import type { Person } from "./generated/prisma/client.js";
import { requireAdmin } from "./people.js";

// Views: a group with a domain of its own, a name, and an accent color (see spec/access.md,
// "Views"). A View's domain only narrows what a supporter is shown; it never grants access.

export type View = {
  groupId: string;
  familyId: string;
  domain: string;
  // The View's own name, or null to use the family's display name.
  name: string | null;
  // An accent color key (see src/lib/accent.ts), or null for the app's own color.
  accent: string | null;
};

const MAX_VIEW_NAME = 100;
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

// The host a request was made to: lowercased, without a port. Only the Host header, so a client
// has no second way to change whether a request counts as one made to a View.
export function hostOf(req: Pick<VercelRequest, "headers">): string {
  const host = req.headers.host;
  const value = Array.isArray(host) ? (host[0] ?? "") : (host ?? "");
  return value.trim().toLowerCase().replace(/:\d+$/, "");
}

// A domain as stored: a lowercase hostname with at least two labels, no scheme, path, port, or
// trailing dot, and not an IP address. The message never includes the input.
export function normalizeDomain(input: string): string {
  const domain = input.trim().toLowerCase();
  const labels = domain.split(".");
  const valid =
    domain.length <= 253 &&
    labels.length >= 2 &&
    labels.every((label) => LABEL.test(label)) &&
    !/^\d+$/.test(labels[labels.length - 1] ?? "");
  if (!valid) {
    throw new RequestError(
      400,
      "That doesn't look like a domain. Use a name such as updates.example.org (for a name with accents, use its xn-- form).",
    );
  }
  return domain;
}

const MAX_DOMAIN_INPUT = 300;

// Whatever an admin pasted, cleaned down to a domain: capitals, spaces, a scheme, a path, query,
// or #, a login, a port, and trailing dots are dropped. Then it must be a valid domain.
export function cleanDomainInput(raw: unknown): string {
  if (typeof raw !== "string") throw new RequestError(400, "Expected a domain");
  if (raw.length > MAX_DOMAIN_INPUT) throw new RequestError(400, "That domain is too long.");
  const host = raw
    .trim()
    .toLowerCase()
    .replace(/^(?:[a-z][a-z0-9+.-]*:)?\/\//, "")
    .replace(/[/?#].*$/s, "")
    .replace(/^.*@/s, "")
    .replace(/:\d*$/, "")
    .replace(/\.+$/, "");
  return normalizeDomain(host);
}

// The hosts that are the site itself, which no View may take: it would turn the whole site into a
// View and lock family members out. Hosts that can't be read are skipped.
export function siteHosts(): Set<string> {
  const hosts = new Set<string>();
  const add = (value: string | undefined) => {
    if (!value) return;
    try {
      hosts.add(new URL(value.includes("://") ? value : `https://${value}`).hostname.toLowerCase().replace(/\.+$/, ""));
    } catch {
      // not a host; nothing to refuse
    }
  };
  add(appUrl());
  for (const host of [...hosts]) hosts.add(host.startsWith("www.") ? host.slice(4) : `www.${host}`);
  add(process.env.VERCEL_URL);
  add(process.env.VERCEL_BRANCH_URL);
  add(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  return hosts;
}

// The View whose domain this is, or null for any other host, which behaves as the site always
// has. Only an invite-only family's group counts, whatever the row says.
export async function viewForHost(db: Db, host: string): Promise<View | null> {
  if (!host) return null;
  const group = await db.group.findUnique({
    where: { domain: host },
    select: { id: true, familyId: true, domain: true, viewName: true, accentColor: true, family: { select: { inviteOnly: true } } },
  });
  if (!group?.domain || !group.family.inviteOnly) return null;
  return { groupId: group.id, familyId: group.familyId, domain: group.domain, name: group.viewName, accent: group.accentColor };
}

// What a page shows as the family's name and color: the View's, when the request came to one.
export function lookOf(family: { displayName: string }, view: View | null) {
  return { displayName: view?.name ?? family.displayName, accent: view?.accent ?? null };
}

// A domain another group has. The same words whoever has it, so this never says whether another
// family uses it.
const DOMAIN_UNAVAILABLE = "That domain can't be used.";
// The site's own hosts aren't secret, so refusing one says plainly why.
const SITE_OWN_ADDRESS = "That's this site's own address.";

// An admin gives their family's group a domain, making it a View. Refuses a family that isn't
// invite-only, a group that already has a domain, a domain another group has, and the site's own
// host. A taken domain gets the same reply whoever has it, so it never says whether another family
// has one; the site's own host says so plainly. Returns the stored domain.
export async function attachDomain(db: Db, person: Person, groupId: string, input: unknown): Promise<string> {
  requireAdmin(person);
  const domain = cleanDomainInput(input);
  if (siteHosts().has(domain)) throw new RequestError(400, SITE_OWN_ADDRESS);
  if (await db.family.findUnique({ where: { domain } })) throw new RequestError(409, DOMAIN_UNAVAILABLE);
  const family = await db.family.findUniqueOrThrow({ where: { id: person.familyId } });
  if (!family.inviteOnly) throw new RequestError(403, "Only an invite-only family can have Views.");
  let count: number;
  try {
    // A name or color left by a concurrent change never carries over to a new domain.
    ({ count } = await db.group.updateMany({
      where: { id: groupId, familyId: person.familyId, domain: null },
      data: { domain, domainAttachedAt: new Date(), viewName: null, accentColor: null },
    }));
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") throw new RequestError(409, DOMAIN_UNAVAILABLE);
    throw err;
  }
  if (count === 0) {
    const group = await db.group.findFirst({ where: { id: groupId, familyId: person.familyId } });
    if (!group) throw new RequestError(404, "Group not found");
    throw new RequestError(409, "This group already has a domain. Remove it first.");
  }
  return domain;
}

// An admin removes their family's group's domain, and its View name and color, so a later add
// starts fresh. Works for any family, so a leftover domain can always be cleared.
export async function detachDomain(db: Db, person: Person, groupId: string) {
  requireAdmin(person);
  const { count } = await db.group.updateMany({
    where: { id: groupId, familyId: person.familyId },
    data: { domain: null, domainAttachedAt: null, viewName: null, accentColor: null },
  });
  if (count === 0) throw new RequestError(404, "Group not found");
}

// An admin setting the name and accent color shown on a View's domain. Only for that family's
// own group, and only once it has a domain.
export async function setViewLook(db: Db, person: Person, groupId: string, input: { name?: unknown; accent?: unknown }) {
  requireAdmin(person);
  const name = parseViewName(input.name);
  const accent = parseAccent(input.accent);
  const group = await db.group.findFirst({ where: { id: groupId, familyId: person.familyId } });
  if (!group) throw new RequestError(404, "Group not found");
  if (!group.domain) throw new RequestError(409, "This group has no domain.");
  // The domain condition keeps a removal landing since the read from leaving a look on no domain.
  const { count } = await db.group.updateMany({
    where: { id: group.id, familyId: person.familyId, domain: { not: null } },
    data: { viewName: name, accentColor: accent },
  });
  if (count === 0) throw new RequestError(409, "This group has no domain.");
}

function parseViewName(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (typeof input !== "string") throw new RequestError(400, "Expected a name");
  const name = input.trim();
  if (name.length > MAX_VIEW_NAME) throw new RequestError(400, `A View's name can be at most ${MAX_VIEW_NAME} characters.`);
  return name.length === 0 ? null : name;
}

function parseAccent(input: unknown): string | null {
  if (input === undefined || input === null) return null;
  if (!isAccentKey(input)) throw new RequestError(400, "Choose one of the listed colors");
  return input;
}

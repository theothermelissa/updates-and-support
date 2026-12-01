import type { Db } from "./db.js";
import { appUrl } from "./email.js";
import { RequestError } from "./errors.js";
import { findFamilyBySlug, familyHomePath } from "./families.js";
import type { Family } from "./generated/prisma/client.js";
import { cleanDomainInput, siteHosts } from "./views.js";

// A family's own domain, set by the operator (see spec/access.md, "Family domains"). It serves
// the whole family's site, and narrows nothing.

const UNAVAILABLE = "That domain can't be used.";

// The family whose domain this is, or null for any other host.
export async function familyForHost(db: Db, host: string): Promise<Family | null> {
  if (!host) return null;
  return db.family.findUnique({ where: { domain: host } });
}

// Where links to the family go: its domain when it has one, otherwise the site's own address.
export function familyBase(family: Pick<Family, "domain">): string {
  return family.domain ? `https://${family.domain}` : appUrl();
}

// The full address of the family's home page.
export function familyHome(family: Pick<Family, "domain" | "slug">): string {
  return family.domain ? `https://${family.domain}` : `${appUrl()}${familyHomePath(family.slug)}`;
}

// Operator: sets the domain of the family at this address, or clears it with null. Refuses the
// site's own hosts, a domain a group (a View) has, and one another family has.
export async function setFamilyDomain(db: Db, slug: string, input: string | null): Promise<string | null> {
  const family = await findFamilyBySlug(db, slug);
  if (!family) throw new RequestError(404, "Family not found");
  const domain = input === null ? null : cleanDomainInput(input);
  if (domain !== null) {
    if (siteHosts().has(domain)) throw new RequestError(400, UNAVAILABLE);
    if (await db.group.findUnique({ where: { domain } })) throw new RequestError(409, UNAVAILABLE);
  }
  try {
    await db.family.update({ where: { id: family.id }, data: { domain } });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") throw new RequestError(409, UNAVAILABLE);
    throw err;
  }
  return domain;
}

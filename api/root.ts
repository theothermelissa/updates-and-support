import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDb } from "../server/db.js";
import { rootFamilySlug } from "../server/families.js";
import { methodNotAllowed } from "../server/http.js";
import { hostOf, viewForHost } from "../server/views.js";

// GET: the address of the family the site's root shows. On a View's domain that is the View's
// family; elsewhere, the family the deployment names, if any.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return methodNotAllowed(res);
  res.setHeader("Cache-Control", "no-store");
  const view = await viewForHost(getDb(), hostOf(req));
  const family = view ? await getDb().family.findUnique({ where: { id: view.familyId }, select: { slug: true } }) : null;
  const slug = family?.slug ?? rootFamilySlug();
  if (!slug) return res.status(404).json({ error: "Not found" });
  res.status(200).json({ slug });
}

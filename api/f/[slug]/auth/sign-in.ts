import type { VercelRequest, VercelResponse } from "@vercel/node";
import { SESSION_LIFETIME, signInWithLink } from "../../../../server/auth.js";
import { getDb } from "../../../../server/db.js";
import { familyContext, jsonBody, methodNotAllowed, personView, startSession } from "../../../../server/http.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return methodNotAllowed(res);
  const body = jsonBody(req, res);
  if (!body) return;
  const ctx = await familyContext(getDb(), req, res);
  if (!ctx) return;
  // On a View's domain a family member's link isn't accepted, or even spent.
  const result =
    typeof body.token === "string" ? await signInWithLink(getDb(), ctx.family.slug, body.token, { supportersOnly: ctx.view !== null }) : null;
  if (!result) {
    return res.status(400).json({ error: "This link has expired or was already used." });
  }
  await startSession(getDb(), req, res, ctx.family.slug, result.sessionToken, SESSION_LIFETIME[result.person.role]);
  res.status(200).json({ person: personView(result.person) });
}

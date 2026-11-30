import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDb } from "../../../server/db.js";
import { familyContext, methodNotAllowed, sendRequestError, unauthorized } from "../../../server/http.js";
import { makeInviteOnly } from "../../../server/people.js";

// POST: an admin makes the family invite-only, once and for good. Replies with how many devices
// were signed out.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return methodNotAllowed(res);
  const ctx = await familyContext(getDb(), req, res);
  if (!ctx) return;
  if (!ctx.person) return unauthorized(res);
  try {
    res.status(200).json(await makeInviteOnly(getDb(), ctx.person));
  } catch (err) {
    sendRequestError(res, err);
  }
}

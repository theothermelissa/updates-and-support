import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDb } from "../../../../server/db.js";
import {
  familyContext,
  jsonBody,
  methodNotAllowed,
  param,
  sendRequestError,
  unauthorized,
} from "../../../../server/http.js";
import { attachDomain, detachDomain, setViewLook } from "../../../../server/views.js";
import { addGroupMember, deleteGroup, removeGroupMember, renameGroup } from "../../../../server/groups.js";

const CHANGES = ["name", "add", "remove", "view", "domain"] as const;

// PATCH: an admin renaming a group ({ name }), adding ({ add: personId }) or removing
// ({ remove: personId }) a member, one at a time, or setting its View's look ({ view: { name, accent } }), or giving it a domain ({ domain: "updates.example.org" }) or removing it ({ domain: null }). DELETE: deleting it ({ moveTo: groupIds }),
// where the updates shared only with it get the groups in moveTo, or family members only if empty.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "PATCH" && req.method !== "DELETE") return methodNotAllowed(res);
  const body = jsonBody(req, res);
  if (!body) return;
  const ctx = await familyContext(getDb(), req, res);
  if (!ctx) return;
  if (!ctx.person) return unauthorized(res);
  const id = param(req, "id");
  try {
    if (req.method === "DELETE") {
      await deleteGroup(getDb(), ctx.person, id, body.moveTo);
      return res.status(200).json({ ok: true });
    }
    const changes = CHANGES.filter((key) => key in body);
    if (changes.length !== 1) return res.status(400).json({ error: "Send one of name, add, remove, view, or domain" });
    if ("name" in body) await renameGroup(getDb(), ctx.person, id, body.name);
    else if ("domain" in body) {
      if (body.domain === null) await detachDomain(getDb(), ctx.person, id);
      else await attachDomain(getDb(), ctx.person, id, body.domain);
    } else if ("view" in body) {
      const view = typeof body.view === "object" && body.view !== null ? (body.view as Record<string, unknown>) : {};
      await setViewLook(getDb(), ctx.person, id, view);
    } else if ("add" in body) await addGroupMember(getDb(), ctx.person, id, body.add);
    else await removeGroupMember(getDb(), ctx.person, id, body.remove);
    res.status(200).json({ ok: true });
  } catch (err) {
    sendRequestError(res, err);
  }
}

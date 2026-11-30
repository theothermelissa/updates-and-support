import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDb } from "../../../server/db.js";
import { hasHelpMessage, hasHelpRequests, helpMessage } from "../../../server/help.js";
import { familyContext, methodNotAllowed, personView, unauthorized } from "../../../server/http.js";
import { photoMode, photoSettingsFromEnv } from "../../../server/photoSettings.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return methodNotAllowed(res);
  const ctx = await familyContext(getDb(), req, res);
  if (!ctx) return;
  if (!ctx.person) return unauthorized(res);
  res.status(200).json({
    family: {
      displayName: ctx.view?.name ?? ctx.family.displayName,
      // Only on a View's domain.
      ...(ctx.view ? { accent: ctx.view.accent } : {}),
      photos: photoMode(photoSettingsFromEnv()),
      hasHelpRequests: await hasHelpRequests(getDb(), ctx.family.id),
      hasHelpMessage: hasHelpMessage(await helpMessage(getDb(), ctx.person)),
      privacyNotice: ctx.family.privacyNotice,
      inviteOnly: ctx.family.inviteOnly,
      // Only family members choose an audience, so only they need to know whether Public is offered.
      ...(ctx.person.role === "family" ? { publicUpdates: ctx.family.publicUpdatesOn } : {}),
    },
    person: personView(ctx.person),
  });
}

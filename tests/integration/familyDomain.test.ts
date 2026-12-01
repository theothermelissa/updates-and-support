import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import gateHandler from "../../api/f/[slug]/gate.js";
import meHandler from "../../api/f/[slug]/me.js";
import updatesHandler from "../../api/f/[slug]/updates/index.js";
import rootHandler from "../../api/root.js";
import { requestSignInLink } from "../../server/auth.js";
import { appUrl } from "../../server/email.js";
import { familyForHost, setFamilyDomain } from "../../server/familyDomain.js";
import { notifyNewUpdate } from "../../server/notifications.js";
import { createUpdate } from "../../server/updates.js";
import { hashToken, newToken } from "../../server/tokens.js";
import { attachDomain } from "../../server/views.js";
import { createTestDb } from "./db.js";
import { addedSupporter, fakeMailer, makeFamily, makeGroup, resetDb } from "./fixtures.js";

const db = createTestDb();
const savedUrl = process.env.DATABASE_URL;
beforeAll(() => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
});
afterAll(async () => {
  process.env.DATABASE_URL = savedUrl;
  await db.$disconnect();
});
beforeEach(() => resetDb(db));

const DOMAIN = "updates.rivera.example";
const MAIN = "app.example.org";

async function sessionFor(personId: string) {
  const token = newToken();
  await db.session.create({
    data: { personId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  return token;
}

async function call(
  handler: (req: VercelRequest, res: VercelResponse) => Promise<unknown>,
  o: { host: string; slug: string; token?: string },
) {
  const req = {
    method: "GET",
    query: { slug: o.slug },
    headers: { host: o.host, "content-type": "application/json" },
    cookies: o.token ? { [`session_${o.slug}`]: o.token } : {},
    socket: { remoteAddress: "203.0.113.9" },
  };
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    setHeader() {},
    appendHeader() {},
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  await handler(req as unknown as VercelRequest, res as unknown as VercelResponse);
  return { status: res.statusCode, body: res.body as Record<string, any> };
}

// The Rivera family (invite-only, with a domain) and the Okafor family, and a supporter, Gia.
async function setUp() {
  const { family, people } = await makeFamily(db, "Rivera", ["Ana"], { inviteOnly: true });
  const { family: okafor } = await makeFamily(db, "Okafor", ["Chidi"], { inviteOnly: true });
  const ana = people[0]!;
  const gia = await addedSupporter(db, family, "Gia");
  await setFamilyDomain(db, family.slug, DOMAIN);
  return { family: (await db.family.findUniqueOrThrow({ where: { id: family.id } })), okafor, ana, gia };
}

describe("a family's own domain", () => {
  it("serves that family's pages, and no other family's", async () => {
    const s = await setUp();
    expect((await call(gateHandler, { host: DOMAIN, slug: s.family.slug })).status).toBe(200);
    expect((await call(gateHandler, { host: DOMAIN, slug: s.okafor.slug })).status).toBe(404);
    // The family's own address and other families keep working elsewhere.
    expect((await call(gateHandler, { host: MAIN, slug: s.family.slug })).status).toBe(200);
    expect((await call(gateHandler, { host: MAIN, slug: s.okafor.slug })).status).toBe(200);
  });

  it("makes the root and the home page the family's", async () => {
    const s = await setUp();
    expect(await call(rootHandler, { host: DOMAIN, slug: "" })).toEqual({ status: 200, body: { slug: s.family.slug } });
    expect((await call(rootHandler, { host: MAIN, slug: "" })).status).toBe(404);
    expect((await call(gateHandler, { host: DOMAIN, slug: s.family.slug })).body.home).toBe("/");
    expect((await call(gateHandler, { host: MAIN, slug: s.family.slug })).body.home).toBe(`/f/${s.family.slug}`);
  });

  it("lets family members sign in there and shows them everything, unlike a View's domain", async () => {
    const s = await setUp();
    const token = await sessionFor(s.ana.id);
    const me = await call(meHandler, { host: DOMAIN, slug: s.family.slug, token });
    expect(me.status).toBe(200);
    expect(me.body.person.role).toBe("family");

    const group = await makeGroup(db, s.family.id, "Neighbors", [s.gia.id]);
    await attachDomain(db, s.ana, group.id, "neighbors.rivera.example");
    expect((await call(meHandler, { host: "neighbors.rivera.example", slug: s.family.slug, token })).status).toBe(401);
  });

  it("doesn't narrow what a supporter reads", async () => {
    const s = await setUp();
    const group = await makeGroup(db, s.family.id, "Neighbors");
    const hidden = await createUpdate(db, s.ana, { body: "Neighbors only", audience: "everyone" });
    await db.update.update({ where: { id: hidden.id }, data: { audience: "groups" } });
    await db.updateGroup.create({ data: { updateId: hidden.id, groupId: group.id } });
    const everyone = await createUpdate(db, s.ana, { body: "For all", audience: "everyone" });
    const token = await sessionFor(s.gia.id);
    // Gia isn't in the group: the same updates reach her on both hosts.
    for (const host of [DOMAIN, MAIN]) {
      const r = await call(updatesHandler, { host, slug: s.family.slug, token });
      expect((r.body.updates as { id: string }[]).map((u) => u.id)).toEqual([everyone.id]);
    }
  });

  it("stops being recognized once cleared", async () => {
    const s = await setUp();
    expect((await familyForHost(db, DOMAIN))?.id).toBe(s.family.id);
    await setFamilyDomain(db, s.family.slug, null);
    expect(await familyForHost(db, DOMAIN)).toBeNull();
    expect((await call(rootHandler, { host: DOMAIN, slug: "" })).status).toBe(404);
  });
});

describe("who may hold a domain", () => {
  it("refuses a domain another family or a group has, and a group can't take a family's", async () => {
    const s = await setUp();
    await expect(setFamilyDomain(db, s.okafor.slug, DOMAIN)).rejects.toMatchObject({ status: 409 });
    const group = await makeGroup(db, s.okafor.id, "Friends");
    const chidi = await db.person.findFirstOrThrow({ where: { familyId: s.okafor.id } });
    await attachDomain(db, chidi, group.id, "friends.okafor.example");
    await expect(setFamilyDomain(db, s.family.slug, "friends.okafor.example")).rejects.toMatchObject({ status: 409 });

    const rivera = await makeGroup(db, s.family.id, "Neighbors");
    await expect(attachDomain(db, s.ana, rivera.id, DOMAIN)).rejects.toMatchObject({ status: 409 });
  });

  it("refuses the site's own host", async () => {
    const s = await setUp();
    const own = new URL(appUrl()).hostname;
    await expect(setFamilyDomain(db, s.family.slug, own)).rejects.toMatchObject({ status: 400 });
  });
});

describe("emails", () => {
  it("link to the domain for family members and supporters, however the request came", async () => {
    const s = await setUp();
    const mail = fakeMailer();
    await requestSignInLink(db, mail.send, s.family.slug, "ana.rivera@example.com");
    await requestSignInLink(db, mail.send, s.family.slug, "gia@example.com");
    expect(mail.sent).toHaveLength(2);
    for (const email of mail.sent) expect(email.text).toContain(`https://${DOMAIN}/f/${s.family.slug}/sign-in#token=`);
  });

  it("use the site's own address when the family has no domain", async () => {
    const s = await setUp();
    await setFamilyDomain(db, s.family.slug, null);
    const mail = fakeMailer();
    await requestSignInLink(db, mail.send, s.family.slug, "gia@example.com");
    expect(mail.sent[0]!.text).toContain(`${appUrl()}/f/${s.family.slug}/sign-in#token=`);
    expect(mail.sent[0]!.text).not.toContain(DOMAIN);
  });

  it("send new-update links and unsubscribe links to the domain", async () => {
    const s = await setUp();
    const update = await createUpdate(db, s.ana, { body: "News", audience: "everyone" });
    const mail = fakeMailer();
    await notifyNewUpdate(db, mail.sendMany, update.id);
    const gia = mail.sent.find((e) => e.to === "gia@example.com");
    expect(gia).toBeDefined();
    expect(gia!.text).toContain(`https://${DOMAIN}`);
    expect(gia!.headers?.["List-Unsubscribe"]).toContain(`https://${DOMAIN}/api/f/${s.family.slug}/unsubscribe`);
  });
});

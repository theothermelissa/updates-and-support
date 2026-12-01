import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import gateHandler from "../../api/f/[slug]/gate.js";
import meHandler from "../../api/f/[slug]/me.js";
import updatesHandler from "../../api/f/[slug]/updates/index.js";
import rootHandler from "../../api/root.js";
import { requestSignInLink } from "../../server/auth.js";
import { appUrl } from "../../server/email.js";
import { familyForHost, setFamilyDomain } from "../../server/familyDomain.js";
import { addEmail } from "../../server/gate.js";
import { offerHelp, createHelp } from "../../server/help.js";
import { notifyInviteRequest } from "../../server/inviteRequests.js";
import { notifyNewUpdate, sendVerifications, unverifiedSupporters } from "../../server/notifications.js";
import { addFamilyMember, addSupporter, sendSupporterWelcome } from "../../server/people.js";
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

  it("lets family members sign in there, which a View's domain doesn't", async () => {
    const s = await setUp();
    const token = await sessionFor(s.ana.id);
    const me = await call(meHandler, { host: DOMAIN, slug: s.family.slug, token });
    expect(me.status).toBe(200);
    expect(me.body.person.role).toBe("family");
    // The same session on this family's View domain is refused: the contrast is the domain's kind.
    const group = await makeGroup(db, s.family.id, "Neighbors", [s.gia.id]);
    await attachDomain(db, s.ana, group.id, "neighbors.rivera.example");
    expect((await call(meHandler, { host: "neighbors.rivera.example", slug: s.family.slug, token })).status).toBe(401);
  });

  it("doesn't narrow what a supporter in two groups reads", async () => {
    const s = await setUp();
    const neighbors = await makeGroup(db, s.family.id, "Neighbors", [s.gia.id]);
    const cousins = await makeGroup(db, s.family.id, "Cousins", [s.gia.id]);
    const ids: string[] = [];
    for (const [body, group] of [["For all", null], ["Neighbors only", neighbors], ["Cousins only", cousins]] as const) {
      const update = await createUpdate(db, s.ana, { body, audience: "everyone" });
      if (group) {
        await db.update.update({ where: { id: update.id }, data: { audience: "groups" } });
        await db.updateGroup.create({ data: { updateId: update.id, groupId: group.id } });
      }
      ids.push(update.id);
    }
    const token = await sessionFor(s.gia.id);
    // A View for one group would show Gia only that group's updates; the family's domain shows all she can see.
    for (const host of [MAIN, DOMAIN]) {
      const r = await call(updatesHandler, { host, slug: s.family.slug, token });
      expect((r.body.updates as { id: string }[]).map((u) => u.id).sort(), host).toEqual([...ids].sort());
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
    const saved = process.env.APP_URL;
    process.env.APP_URL = "https://site.example.org";
    try {
      await expect(setFamilyDomain(db, s.family.slug, "site.example.org")).rejects.toMatchObject({ status: 400 });
      expect((await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).domain).toBe(DOMAIN);
    } finally {
      if (saved === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = saved;
    }
  });
});

describe("a host that is both a family's domain and a group's", () => {
  it("is served as neither", async () => {
    const s = await setUp();
    const both = "both.rivera.example";
    // Inserted directly: the setters refuse this, but a race could still produce it.
    const group = await makeGroup(db, s.family.id, "Neighbors", [s.gia.id]);
    await db.group.update({ where: { id: group.id }, data: { domain: both, viewName: "Neighbors" } });
    await db.family.update({ where: { id: s.family.id }, data: { domain: both } });
    const token = await sessionFor(s.ana.id);
    expect((await call(gateHandler, { host: both, slug: s.family.slug })).status).toBe(404);
    expect((await call(meHandler, { host: both, slug: s.family.slug, token })).status).toBe(404);
    expect((await call(rootHandler, { host: both, slug: "" })).status).toBe(404);
  });
});

describe("emails", () => {
  it("link to the domain for family members and supporters", async () => {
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

describe("the other family emails", () => {
  const OTHER = "updates.lopez.example";

  // Each case sends one kind of email to a family with a domain and returns what was sent.
  const cases: { name: string; run: (s: Awaited<ReturnType<typeof setUp>>, mail: ReturnType<typeof fakeMailer>) => Promise<unknown> }[] = [
    {
      name: "an invite-only supporter's welcome",
      run: (s, mail) => addSupporter(db, mail.send, s.ana, { name: "Bea", email: "bea@example.com" }),
    },
    {
      name: "a community family's supporter welcome",
      run: async (s, mail) => {
        const family = await db.family.update({ where: { id: s.family.id }, data: { inviteOnly: false } });
        await sendSupporterWelcome(mail.send, family, "bea@example.com", "token");
      },
    },
    {
      name: "an added family member's",
      run: (s, mail) => addFamilyMember(db, mail.send, s.ana, { name: "Ben Rivera", email: "ben@example.com", admin: false }),
    },
    {
      name: "an invite request's, to the admins",
      run: (s, mail) => notifyInviteRequest(db, mail.sendMany, s.family),
    },
    {
      name: "a help offer's, to the family",
      run: async (s, mail) => {
        const request = await createHelp(db, s.ana, { requireName: true, requireEmail: false, requirePhone: false, date: null, time: null, body: "A ride", slots: 1 });
        await offerHelp(db, mail.sendMany, s.gia, request.id, { helping: true });
      },
    },
    {
      name: "a new email's verification",
      run: async (_s, mail) => {
        const { family } = await makeFamily(db, "Lopez", ["Lia"]);
        await setFamilyDomain(db, family.slug, OTHER);
        const supporter = await db.person.create({ data: { familyId: family.id, role: "supporter", name: "Una" } });
        await addEmail(db, mail.send, await db.family.findUniqueOrThrow({ where: { id: family.id } }), supporter, { name: "Una", email: "una@example.com" });
      },
    },
  ];

  for (const c of cases) {
    it(`link ${c.name} email to the domain, not the site's address`, async () => {
      const s = await setUp();
      const mail = fakeMailer();
      await c.run(s, mail);
      expect(mail.sent.length).toBeGreaterThan(0);
      for (const email of mail.sent) {
        expect(email.text).toMatch(new RegExp(`https://(${DOMAIN}|${OTHER})`));
        expect(email.text).not.toContain(appUrl());
      }
    });
  }

  it("sends the one-time verification script's links to the domain", async () => {
    const { family } = await makeFamily(db, "Lopez", ["Lia"]);
    const other = await makeFamily(db, "Okafor", ["Chidi"]);
    await setFamilyDomain(db, family.slug, OTHER);
    for (const f of [family, other.family]) {
      await db.person.create({ data: { familyId: f.id, role: "supporter", name: "Una", email: `una.${f.slug}@example.com` } });
    }
    const mail = fakeMailer();
    await sendVerifications(db, mail.sendMany, await unverifiedSupporters(db), "https://site.example.org");
    const bySlug = (slug: string) => mail.sent.find((e) => e.to === `una.${slug}@example.com`)!.text;
    expect(bySlug(family.slug)).toContain(`https://${OTHER}/f/${family.slug}/verify#token=`);
    expect(bySlug(other.family.slug)).toContain(`https://site.example.org/f/${other.family.slug}/verify#token=`);
  });
});

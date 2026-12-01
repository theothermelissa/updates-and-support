import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import groupHandler from "../../api/f/[slug]/groups/[id].js";
import gateHandler from "../../api/f/[slug]/gate.js";
import inviteRequestsHandler from "../../api/f/[slug]/invite-requests/index.js";
import meHandler from "../../api/f/[slug]/me.js";
import noteHandler from "../../api/f/[slug]/notes/[id].js";
import notesHandler from "../../api/f/[slug]/notes/index.js";
import publicUpdatesHandler from "../../api/f/[slug]/public-updates.js";
import reactionsHandler from "../../api/f/[slug]/reactions.js";
import requestLinkHandler from "../../api/f/[slug]/auth/request-link.js";
import signInHandler from "../../api/f/[slug]/auth/sign-in.js";
import updatesHandler from "../../api/f/[slug]/updates/index.js";
import rootHandler from "../../api/root.js";
import { spendLink, newSignInLink, requestSignInLink, signInWithLink } from "../../server/auth.js";
import type { Reader } from "../../server/audience.js";
import { appUrl } from "../../server/email.js";
import { createUpdate, listUpdates } from "../../server/updates.js";
import { notifyNewUpdate } from "../../server/notifications.js";
import type { Person } from "../../server/generated/prisma/client.js";
import { hashToken, newToken } from "../../server/tokens.js";
import { attachDomain, detachDomain, setViewLook, viewForHost } from "../../server/views.js";
import { createTestDb } from "./db.js";
import { addedSupporter, fakeMailer, makeFamily, makeGroup, makeNonAdmin, queuedOrDone, resetDb } from "./fixtures.js";

const db = createTestDb();
// The handlers read DATABASE_URL, which CI doesn't set.
const savedUrl = process.env.DATABASE_URL;
beforeAll(() => {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
});
afterAll(async () => {
  process.env.DATABASE_URL = savedUrl;
  await db.$disconnect();
});
beforeEach(() => resetDb(db));

const NEIGHBORS = "neighbors.example.org";
const INVESTORS = "investors.example.org";
const MAIN = "app.example.org";
const UNKNOWN_ID = "cunknown00000000000000000";

async function sessionFor(personId: string) {
  const token = newToken();
  await db.session.create({
    data: { personId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  return token;
}

// Calls a handler as a request to this host, signed in as whoever holds the session token.
async function call(
  handler: (req: VercelRequest, res: VercelResponse) => Promise<unknown>,
  o: { host: string; slug: string; token?: string; method?: string; body?: unknown; id?: string },
) {
  const req = {
    method: o.method ?? "GET",
    query: o.id ? { slug: o.slug, id: o.id } : { slug: o.slug },
    headers: { host: o.host, "content-type": "application/json" },
    body: o.body,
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

// The Rivera family (invite-only), supporters Gia (Neighbors and Investors), Hal (Investors), Ivy
// (Neighbors and Cousins), and groups Neighbors and Investors, each a View. Cousins is a plain group.
// Updates: E (everyone), P (public), A (Neighbors), B (Investors), AB (both), C (Cousins), F (family only).
// The Okafor family is also invite-only, with a View of its own.
async function setUp() {
  const { family, people } = await makeFamily(db, "Rivera", ["Ana", "Ben"], { inviteOnly: true });
  const [ana, ben] = people as [Person, Person];
  const { family: okafor, people: [chidi] } = await makeFamily(db, "Okafor", ["Chidi"], { inviteOnly: true });
  const gia = await addedSupporter(db, family, "Gia");
  const hal = await addedSupporter(db, family, "Hal");
  const ivy = await addedSupporter(db, family, "Ivy");
  const neighbors = await makeGroup(db, family.id, "Neighbors", [gia.id, ivy.id]);
  const investors = await makeGroup(db, family.id, "Investors", [gia.id, hal.id]);
  const cousins = await makeGroup(db, family.id, "Cousins", [ivy.id]);
  const okaforFriends = await makeGroup(db, okafor.id, "Friends");
  await attachDomain(db, ana, neighbors.id, NEIGHBORS);
  await attachDomain(db, ana, investors.id, INVESTORS);
  await attachDomain(db, chidi!, okaforFriends.id, "friends.example.org");
  await setViewLook(db, ana, neighbors.id, { name: "Rivera Updates for Friends", accent: "teal" });

  const post = async (body: string, audience: "everyone" | "public" | string[]) => {
    const u = await createUpdate(db, ana, { body, audience: "everyone" });
    if (audience === "public") await db.update.update({ where: { id: u.id }, data: { audience: "public" } });
    else if (audience !== "everyone") {
      await db.update.update({ where: { id: u.id }, data: { audience: "groups" } });
      await db.updateGroup.createMany({ data: audience.map((groupId) => ({ updateId: u.id, groupId })) });
    }
    return u.id;
  };
  const updates = {
    E: await post("Everyone news", "everyone"),
    P: await post("Public news", "public"),
    A: await post("Neighbors news", [neighbors.id]),
    B: await post("Investors news", [investors.id]),
    AB: await post("News for two", [neighbors.id, investors.id]),
    C: await post("Cousins news", [cousins.id]),
    F: await post("Family news", []),
  };
  return { family, okafor, okaforFriends, ana, ben, chidi: chidi!, gia, hal, ivy, neighbors, investors, cousins, updates };
}

type S = Awaited<ReturnType<typeof setUp>>;

function labels(s: S, ids: string[]) {
  const byId = Object.fromEntries(Object.entries(s.updates).map(([label, id]) => [id, label]));
  return ids.map((id) => byId[id]).sort();
}

async function feed(s: S, host: string, personId: string) {
  const r = await call(updatesHandler, { host, slug: s.family.slug, token: await sessionFor(personId) });
  expect(r.status).toBe(200);
  return labels(s, (r.body.updates as { id: string }[]).map((u) => u.id));
}

describe("what a supporter reads on a View's domain", () => {
  it("narrows the feed to Everyone, Public, and the View's group, for members only", async () => {
    const s = await setUp();
    expect(await feed(s, NEIGHBORS, s.gia.id)).toEqual(["AB", "A", "E", "P"].sort());
    expect(await feed(s, INVESTORS, s.gia.id)).toEqual(["AB", "B", "E", "P"].sort());
    expect(await feed(s, NEIGHBORS, s.ivy.id)).toEqual(["AB", "A", "E", "P"].sort());
    // Hal isn't in Neighbors, so its group's updates aren't his on its domain, and he reads no others there.
    expect(await feed(s, NEIGHBORS, s.hal.id)).toEqual(["E", "P"]);
    // Away from a View, memberships alone decide.
    expect(await feed(s, MAIN, s.gia.id)).toEqual(["AB", "A", "B", "E", "P"].sort());
    expect(await feed(s, MAIN, s.ivy.id)).toEqual(["AB", "A", "C", "E", "P"].sort());
  });

  it("narrows even a family member's reader that carries a View", async () => {
    const s = await setUp();
    const all = await listUpdates(db, s.ana);
    expect(all).toHaveLength(7);
    const reader: Reader = { ...s.ana, viewGroupId: s.neighbors.id };
    const narrowed = await listUpdates(db, reader);
    expect(labels(s, narrowed.map((u) => u.id))).toEqual(["AB", "A", "E", "P"].sort());
  });

  it("treats an update outside the narrowing as one that doesn't exist, on every route", async () => {
    const s = await setUp();
    const token = await sessionFor(s.gia.id);
    const slug = s.family.slug;
    const base = { host: NEIGHBORS, slug, token };
    const outside = await db.note.create({
      data: { updateId: s.updates.B, authorId: s.ana.id, body: "Investor note", color: "sky" },
    });
    const inside = await db.note.create({
      data: { updateId: s.updates.A, authorId: s.ana.id, body: "Neighbor note", color: "sky" },
    });
    const mine = await db.note.create({
      data: { updateId: s.updates.B, authorId: s.gia.id, body: "Gia's own note", color: "sky" },
    });

    // Each route answers an outside id exactly as it answers one that never existed.
    const react = (target: object) => call(reactionsHandler, { ...base, method: "POST", body: { ...target, kind: "heart" } });
    const unknownUpdate = await react({ updateId: UNKNOWN_ID });
    const unknownNote = await react({ noteId: UNKNOWN_ID });
    expect(unknownUpdate.status).toBe(404);
    expect(unknownNote.status).toBe(404);
    expect(await react({ updateId: s.updates.B })).toEqual(unknownUpdate);
    expect(await react({ noteId: outside.id })).toEqual(unknownNote);

    const leave = (updateId: string) =>
      call(notesHandler, { ...base, method: "POST", body: { updateId, body: "Hello", color: "sky", name: "Gia" } });
    const unknownLeave = await leave(UNKNOWN_ID);
    expect(unknownLeave.status).toBe(404);
    expect(await leave(s.updates.B)).toEqual(unknownLeave);

    const del = (id: string) => call(noteHandler, { ...base, method: "DELETE", id });
    const unknownDelete = await del(UNKNOWN_ID);
    expect(unknownDelete.status).toBe(404);
    expect(await del(mine.id)).toEqual(unknownDelete);

    // The wall leaves the outside updates' notes out, and what's inside stays.
    const wall = await call(notesHandler, base);
    expect((wall.body.notes as { id: string }[]).map((n) => n.id)).toEqual([inside.id]);

    // Away from the View, those same routes work: it's the domain that narrows.
    const away = { ...base, host: MAIN };
    expect((await call(noteHandler, { ...away, method: "DELETE", id: mine.id })).status).toBe(200);
    expect((await call(reactionsHandler, { ...away, method: "POST", body: { updateId: s.updates.B, kind: "heart" } })).status).toBe(200);
  });
});

describe("family members on a View's domain", () => {
  it("are treated as signed out, whatever session they hold", async () => {
    const s = await setUp();
    const token = await sessionFor(s.ana.id);
    const slug = s.family.slug;
    for (const handler of [meHandler, updatesHandler, notesHandler]) {
      expect((await call(handler, { host: NEIGHBORS, slug, token })).status).toBe(401);
      expect((await call(handler, { host: MAIN, slug, token })).status).toBe(200);
    }
  });

  it("can't use a sign-in link there, and the link isn't spent", async () => {
    const s = await setUp();
    const link = newSignInLink();
    await db.magicLink.create({ data: { personId: s.ana.id, ...link.data } });
    const refused = await call(signInHandler, { host: NEIGHBORS, slug: s.family.slug, method: "POST", body: { token: link.token } });
    expect(refused.status).toBe(400);
    expect((await db.magicLink.findFirstOrThrow({ where: { personId: s.ana.id } })).usedAt).toBeNull();
    expect(await db.session.count({ where: { personId: s.ana.id } })).toBe(0);
    // The same link works at the family's own address.
    const ok = await call(signInHandler, { host: MAIN, slug: s.family.slug, method: "POST", body: { token: link.token } });
    expect(ok.status).toBe(200);
  });

  it("can't have a link spent after the first check, as when promoted meanwhile", async () => {
    const s = await setUp();
    const link = newSignInLink();
    await db.magicLink.create({ data: { personId: s.ana.id, ...link.data } });
    const spent = await db.$transaction((tx) => spendLink(tx, s.family.slug, link.token, "sign_in", { supportersOnly: true }));
    expect(spent).toBeNull();
    expect((await db.magicLink.findFirstOrThrow({ where: { personId: s.ana.id } })).usedAt).toBeNull();
    expect(await signInWithLink(db, s.family.slug, link.token, { supportersOnly: true })).toBeNull();
  });

  it("doesn't give a family session to a supporter promoted while their sign-in waits", async () => {
    const s = await setUp();
    const link = newSignInLink();
    await db.magicLink.create({ data: { personId: s.gia.id, ...link.data } });
    let signingIn!: ReturnType<typeof signInWithLink>;
    // Holding the person's row makes the sign-in pass its first check and then wait at the lock;
    // promoting them before releasing it is the race, played the same way every time.
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Person" WHERE id = ${s.gia.id} FOR UPDATE`;
      signingIn = signInWithLink(db, s.family.slug, link.token, { supportersOnly: true });
      await queuedOrDone(db, signingIn, "transactionid");
      await tx.person.update({ where: { id: s.gia.id }, data: { role: "family" } });
    });
    expect(await signingIn).toBeNull();
    expect(await db.session.count({ where: { personId: s.gia.id } })).toBe(0);
    expect((await db.magicLink.findFirstOrThrow({ where: { personId: s.gia.id } })).usedAt).toBeNull();
  });

  it("lets a supporter's link sign them in there", async () => {
    const s = await setUp();
    const link = newSignInLink();
    await db.magicLink.create({ data: { personId: s.gia.id, ...link.data } });
    const ok = await call(signInHandler, { host: NEIGHBORS, slug: s.family.slug, method: "POST", body: { token: link.token } });
    expect(ok.status).toBe(200);
  });
});

describe("which family a View's domain serves", () => {
  it("refuses another family's address on every route", async () => {
    const s = await setUp();
    const token = await sessionFor(s.gia.id);
    for (const handler of [gateHandler, meHandler, updatesHandler, publicUpdatesHandler, notesHandler]) {
      expect((await call(handler, { host: NEIGHBORS, slug: s.okafor.slug, token })).status).toBe(404);
    }
  });

  it("compares families, not address strings, when an old address leads to another family", async () => {
    const s = await setUp();
    const saved = process.env.FAMILY_REDIRECTS;
    // The Rivera address now leads to the Okafor family, as if the address had been given away.
    process.env.FAMILY_REDIRECTS = `${s.family.slug}=${s.okafor.slug}`;
    try {
      const gate = await call(gateHandler, { host: NEIGHBORS, slug: s.family.slug });
      expect(gate.status).toBe(404);
      expect(gate.body).toEqual({ error: "Not found" });
      // Without the View, that address resolves to the Okafor family as the redirect says.
      expect((await call(gateHandler, { host: MAIN, slug: s.family.slug })).status).toBe(200);
    } finally {
      if (saved === undefined) delete process.env.FAMILY_REDIRECTS;
      else process.env.FAMILY_REDIRECTS = saved;
    }
  });

  it("answers the root with the View's family", async () => {
    const s = await setUp();
    const root = await call(rootHandler, { host: NEIGHBORS, slug: "" });
    expect(root).toEqual({ status: 200, body: { slug: s.family.slug } });
    const other = await call(rootHandler, { host: "friends.example.org", slug: "" });
    expect(other.body).toEqual({ slug: s.okafor.slug });
    expect((await call(rootHandler, { host: MAIN, slug: "" })).status).toBe(404);
  });
});

describe("what a View shows of itself", () => {
  it("gives its name and color only on its own domain, and never a group's name", async () => {
    const s = await setUp();
    const view = await call(gateHandler, { host: NEIGHBORS, slug: s.family.slug });
    expect(view.body).toMatchObject({
      displayName: "Rivera Updates for Friends",
      accent: "teal",
      view: true,
      home: "/",
      inviteOnly: true,
    });
    // A View without a name uses the family's, and no color.
    const plain = await call(gateHandler, { host: INVESTORS, slug: s.family.slug });
    expect(plain.body).toMatchObject({ displayName: "The Rivera Family", accent: null, view: true });
    const main = await call(gateHandler, { host: MAIN, slug: s.family.slug });
    expect(main.body).not.toHaveProperty("accent");
    expect(main.body).not.toHaveProperty("view");
    expect(main.body.displayName).toBe("The Rivera Family");

    const me = await call(meHandler, { host: NEIGHBORS, slug: s.family.slug, token: await sessionFor(s.gia.id) });
    expect(me.body.family).toMatchObject({ displayName: "Rivera Updates for Friends", accent: "teal" });
    const meMain = await call(meHandler, { host: MAIN, slug: s.family.slug, token: await sessionFor(s.gia.id) });
    expect(meMain.body.family.displayName).toBe("The Rivera Family");
    expect(meMain.body.family).not.toHaveProperty("accent");

    for (const text of [JSON.stringify(view.body), JSON.stringify(plain.body), JSON.stringify(me.body)]) {
      expect(text).not.toMatch(/Neighbors|Investors|Cousins/);
    }
  });

  it("shows only the public updates of its own family to a visitor", async () => {
    const s = await setUp();
    await db.family.update({ where: { id: s.family.id }, data: { publicUpdatesOn: true } });
    const r = await call(publicUpdatesHandler, { host: NEIGHBORS, slug: s.family.slug });
    expect(r.status).toBe(200);
    expect(r.body.updates).toHaveLength(1);
    expect(JSON.stringify(r.body.updates)).toContain("Public news");
  });

  it("takes no requests for an invite", async () => {
    const s = await setUp();
    const body = { name: "Zed", email: "zed@example.com" };
    const refused = await call(inviteRequestsHandler, { host: NEIGHBORS, slug: s.family.slug, method: "POST", body });
    expect(refused.status).toBe(404);
    expect(await db.inviteRequest.count()).toBe(0);
    const ok = await call(inviteRequestsHandler, { host: MAIN, slug: s.family.slug, method: "POST", body });
    expect(ok.status).toBe(200);
    expect(await db.inviteRequest.count()).toBe(1);
  });
});

describe("sign-in links", () => {
  it("send a supporter back to the View's domain under its name, and a family member to the family's address", async () => {
    const s = await setUp();
    const view = (await viewForHost(db, NEIGHBORS))!;
    const mail = fakeMailer();
    await requestSignInLink(db, mail.send, s.family.slug, "gia@example.com", view);
    await requestSignInLink(db, mail.send, s.family.slug, "ana.rivera@example.com", view);
    await requestSignInLink(db, mail.send, s.family.slug, "nobody@example.com", view);
    expect(mail.sent).toHaveLength(2);
    const [supporter, member] = mail.sent;
    expect(supporter!.text).toContain(`https://${NEIGHBORS}/f/${s.family.slug}/sign-in#token=`);
    expect(supporter!.subject).toContain("Rivera Updates for Friends");
    expect(member!.text).toContain(`${appUrl()}/f/${s.family.slug}/sign-in#token=`);
    expect(member!.subject).toContain("The Rivera Family");
  });

  it("take their base from the database, so a host that isn't a View's can't pick one", async () => {
    const s = await setUp();
    const mail = fakeMailer();
    // The handler sends through the real mailer, which logs without a key; check the choice directly.
    expect(await viewForHost(db, "evil.example.com")).toBeNull();
    await requestSignInLink(db, mail.send, s.family.slug, "gia@example.com", await viewForHost(db, "evil.example.com"));
    expect(mail.sent[0]!.text).toContain(`${appUrl()}/f/${s.family.slug}/sign-in#token=`);
    expect(mail.sent[0]!.text).not.toContain("evil.example.com");
    const handlerReply = await call(requestLinkHandler, {
      host: "evil.example.com",
      slug: s.family.slug,
      method: "POST",
      body: { email: "nobody@example.com" },
    });
    expect(handlerReply).toEqual({ status: 200, body: { ok: true } });
  });
});

describe("new-update emails", () => {
  async function emailsFor(updateId: string) {
    const mail = fakeMailer();
    await notifyNewUpdate(db, mail.sendMany, updateId);
    return Object.fromEntries(mail.sent.map((e) => [e.to, e]));
  }

  it("come from the oldest View the supporter is in where the update shows", async () => {
    const s = await setUp();
    // Everyone: Gia is in both Views and hears from the older, Neighbors.
    const e = await emailsFor(s.updates.E);
    expect(e["gia@example.com"]!.subject).toContain("Rivera Updates for Friends");
    expect(e["gia@example.com"]!.text).toContain(`https://${NEIGHBORS}`);
    expect(e["ivy@example.com"]!.subject).toContain("Rivera Updates for Friends");
    // Hal is only in Investors, which has no name of its own.
    expect(e["hal@example.com"]!.subject).toContain("The Rivera Family has a new update");
    expect(e["hal@example.com"]!.text).toContain(`https://${INVESTORS}`);
    expect(e["hal@example.com"]!.headers!["List-Unsubscribe"]).toContain(`https://${INVESTORS}/api/f/${s.family.slug}/unsubscribe?token=`);
    expect(e["hal@example.com"]!.text).toContain(`https://${INVESTORS}/f/${s.family.slug}/unsubscribe#token=`);
    // A family member always hears from the family itself.
    expect(e["ben.rivera@example.com"]!.text).toContain(appUrl());
    expect(e["ben.rivera@example.com"]!.text).not.toContain("example.org");

    // Investors only: Gia's Neighbors View doesn't show it, so she hears from Investors.
    const b = await emailsFor(s.updates.B);
    expect(b["gia@example.com"]!.text).toContain(`https://${INVESTORS}`);
    expect(b["gia@example.com"]!.subject).toContain("The Rivera Family");
    expect(b["ivy@example.com"]).toBeUndefined();
  });

  it("use the family's own name and address when no View of the supporter's shows the update", async () => {
    const s = await setUp();
    // Ivy is in Neighbors (a View) and Cousins (not one); a Cousins-only update shows on no View of hers.
    const c = await emailsFor(s.updates.C);
    expect(c["ivy@example.com"]!.subject).toContain("The Rivera Family");
    expect(c["ivy@example.com"]!.text).toContain(appUrl());
    expect(c["ivy@example.com"]!.text).not.toContain("example.org");
  });

  it("never name a group", async () => {
    const s = await setUp();
    for (const id of Object.values(s.updates)) {
      for (const email of Object.values(await emailsFor(id))) {
        expect(`${email.subject}\n${email.text}`).not.toMatch(/Neighbors|Investors|Cousins/);
      }
    }
  });
});

describe("managing Views", () => {
  it("lets only an admin of that family set a View's look", async () => {
    const s = await setUp();
    const nia = await makeNonAdmin(db, s.family, "Nia");
    const look = { name: "Hello", accent: "blue" };
    await expect(setViewLook(db, nia, s.neighbors.id, look)).rejects.toMatchObject({ status: 403 });
    await expect(setViewLook(db, s.gia, s.neighbors.id, look)).rejects.toMatchObject({ status: 403 });
    // Another family's admin finds no such group.
    await expect(setViewLook(db, s.chidi, s.neighbors.id, look)).rejects.toMatchObject({ status: 404 });
    // A group with no domain has no look to set.
    await expect(setViewLook(db, s.ana, s.cousins.id, look)).rejects.toMatchObject({ status: 409 });
    expect((await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).viewName).toBe("Rivera Updates for Friends");

    await setViewLook(db, s.ana, s.investors.id, { name: "  Rivera Investors  ", accent: "slate" });
    expect(await db.group.findUniqueOrThrow({ where: { id: s.investors.id } })).toMatchObject({ viewName: "Rivera Investors", accentColor: "slate" });
    await setViewLook(db, s.ana, s.investors.id, { name: "   ", accent: null });
    expect(await db.group.findUniqueOrThrow({ where: { id: s.investors.id } })).toMatchObject({ viewName: null, accentColor: null });
  });

  it("refuses a name that is too long or a color outside the set", async () => {
    const s = await setUp();
    await expect(setViewLook(db, s.ana, s.neighbors.id, { name: "x".repeat(101), accent: null })).rejects.toMatchObject({ status: 400 });
    await expect(setViewLook(db, s.ana, s.neighbors.id, { name: "Ok", accent: "#ff0000" })).rejects.toMatchObject({ status: 400 });
    await expect(setViewLook(db, s.ana, s.neighbors.id, { name: 5, accent: null })).rejects.toMatchObject({ status: 400 });
  });

  it("is set through the group's endpoint by admins, and by no one else", async () => {
    const s = await setUp();
    const body = { view: { name: "Via the endpoint", accent: "rose" } };
    const base = { host: MAIN, slug: s.family.slug, method: "PATCH", id: s.neighbors.id, body };
    expect((await call(groupHandler, { ...base, token: await sessionFor(s.gia.id) })).status).toBe(403);
    expect((await call(groupHandler, { ...base, token: await sessionFor(s.ana.id) })).status).toBe(200);
    expect(await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).toMatchObject({ viewName: "Via the endpoint", accentColor: "rose" });
  });

  it("shows the domain and look to admins on the People page, and no one else's family", async () => {
    const s = await setUp();
    const { listAdminPeople } = await import("./fixtures.js");
    const people = await listAdminPeople(db, s.ana);
    const group = people.groups.find((g) => g.id === s.neighbors.id)!;
    expect(group).toMatchObject({ domain: NEIGHBORS, viewName: "Rivera Updates for Friends", accentColor: "teal" });
    expect(people.groups.find((g) => g.id === s.cousins.id)).toMatchObject({ domain: null, viewName: null });
  });
});

describe("a View's domain", () => {
  it("ignores a domain on a family that isn't invite-only, whatever the row says", async () => {
    const { family } = await makeFamily(db, "Open");
    const group = await makeGroup(db, family.id, "Friends");
    await db.group.update({ where: { id: group.id }, data: { domain: "open.example.org" } });
    expect(await viewForHost(db, "open.example.org")).toBeNull();
    const gate = await call(gateHandler, { host: "open.example.org", slug: family.slug });
    expect(gate.body).not.toHaveProperty("view");
    expect(gate.body.question).toBeTruthy();
  });

  it("is adopted from whatever an admin pastes, and returned cleaned", async () => {
    const s = await setUp();
    expect(await attachDomain(db, s.ana, s.cousins.id, " https://Cousins.Example.org./news/?a=1#x ")).toBe("cousins.example.org");
    expect(await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).toMatchObject({ domain: "cousins.example.org" });
    expect(await viewForHost(db, "cousins.example.org")).toMatchObject({ groupId: s.cousins.id });
  });

  it("is added and removed by an admin of that family only", async () => {
    const s = await setUp();
    const nia = await makeNonAdmin(db, s.family, "Nia");
    for (const who of [nia, s.gia]) {
      await expect(attachDomain(db, who, s.cousins.id, "cousins.example.org")).rejects.toMatchObject({ status: 403 });
      await expect(detachDomain(db, who, s.neighbors.id)).rejects.toMatchObject({ status: 403 });
    }
    expect((await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).domain).toBeNull();
    expect((await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).domain).toBe(NEIGHBORS);
  });

  it("can't be added to or removed from another family's group", async () => {
    const s = await setUp();
    // Chidi (Okafor's admin) can't give a Rivera group a domain, or take one away.
    await expect(attachDomain(db, s.chidi, s.cousins.id, "cousins.example.org")).rejects.toMatchObject({ status: 404 });
    await expect(detachDomain(db, s.chidi, s.neighbors.id)).rejects.toMatchObject({ status: 404 });
    expect((await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).domain).toBeNull();
    expect(await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).toMatchObject({ domain: NEIGHBORS, viewName: "Rivera Updates for Friends" });
    expect(await viewForHost(db, NEIGHBORS)).not.toBeNull();
  });

  it("is only for an invite-only family, though a leftover one can be removed", async () => {
    const { family, people: [ana] } = await makeFamily(db, "Open");
    const group = await makeGroup(db, family.id, "Friends");
    await expect(attachDomain(db, ana!, group.id, "open.example.org")).rejects.toMatchObject({ status: 403 });
    expect((await db.group.findUniqueOrThrow({ where: { id: group.id } })).domain).toBeNull();
    await db.group.update({ where: { id: group.id }, data: { domain: "open.example.org", viewName: "Old" } });
    await detachDomain(db, ana!, group.id);
    expect(await db.group.findUniqueOrThrow({ where: { id: group.id } })).toMatchObject({ domain: null, viewName: null });
  });

  it("is refused when the group has one already or another group has the domain", async () => {
    const s = await setUp();
    await expect(attachDomain(db, s.ana, s.neighbors.id, "other.example.org")).rejects.toMatchObject({ status: 409, message: /already has a domain/ });
    expect((await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).domain).toBe(NEIGHBORS);
    // Another group of this family, and another family's group, each have INVESTORS / friends.
    await expect(attachDomain(db, s.ana, s.cousins.id, INVESTORS)).rejects.toMatchObject({ status: 409, message: "That domain can't be used." });
    await expect(attachDomain(db, s.ana, s.cousins.id, "friends.example.org")).rejects.toMatchObject({ status: 409, message: "That domain can't be used." });
    expect((await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).domain).toBeNull();
    expect((await db.group.findUniqueOrThrow({ where: { id: s.okaforFriends.id } })).domain).toBe("friends.example.org");
  });

  it("refuses the site's own address, in the forms an admin might type", async () => {
    const s = await setUp();
    const saved = { APP_URL: process.env.APP_URL, VERCEL_URL: process.env.VERCEL_URL, VERCEL_BRANCH_URL: process.env.VERCEL_BRANCH_URL };
    process.env.APP_URL = "https://site.example.org";
    process.env.VERCEL_URL = "app-abc123.vercel.app";
    process.env.VERCEL_BRANCH_URL = "app-git-branch.vercel.app";
    try {
      for (const own of ["https://SITE.example.org.:443/x", "www.site.example.org", "app-abc123.vercel.app", "App-Git-Branch.vercel.app"]) {
        await expect(attachDomain(db, s.ana, s.cousins.id, own), own).rejects.toMatchObject({ status: 400, message: "That's this site's own address." });
      }
      expect((await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).domain).toBeNull();
      // Any other *.vercel.app host is fine, so the project's own address can be used while testing.
      await attachDomain(db, s.ana, s.cousins.id, "uas-demo.vercel.app");
      expect((await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).domain).toBe("uas-demo.vercel.app");
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("is a 404 when the group was deleted meanwhile, and starts without a look left behind", async () => {
    const s = await setUp();
    await db.group.delete({ where: { id: s.cousins.id } });
    await expect(attachDomain(db, s.ana, s.cousins.id, "cousins.example.org")).rejects.toMatchObject({ status: 404 });

    // A look saved by a change that raced a removal never carries over to the next domain.
    await db.group.update({ where: { id: s.neighbors.id }, data: { domain: null, domainAttachedAt: null } });
    await attachDomain(db, s.ana, s.neighbors.id, "again.example.org");
    expect(await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).toMatchObject({ domain: "again.example.org", viewName: null, accentColor: null });
  });

  it("is removed with its name and color, the domain stops being recognized, and removing again changes nothing", async () => {
    const s = await setUp();
    expect(await viewForHost(db, NEIGHBORS)).toMatchObject({ groupId: s.neighbors.id, name: "Rivera Updates for Friends" });
    await detachDomain(db, s.ana, s.neighbors.id);
    expect(await viewForHost(db, NEIGHBORS)).toBeNull();
    expect(await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).toMatchObject({ domain: null, domainAttachedAt: null, viewName: null, accentColor: null });
    // Unrecognized, the host behaves as any other: a View's narrowing is gone.
    expect(await feed(s, NEIGHBORS, s.gia.id)).toEqual(["AB", "A", "B", "E", "P"].sort());
    await detachDomain(db, s.ana, s.neighbors.id);
    expect(await db.group.findUniqueOrThrow({ where: { id: s.investors.id } })).toMatchObject({ domain: INVESTORS });

    await db.group.delete({ where: { id: s.investors.id } });
    expect(await viewForHost(db, INVESTORS)).toBeNull();
  });

  it("goes through the group's endpoint for admins only, with bad input refused", async () => {
    const s = await setUp();
    const send = async (token: string, body: unknown, id = s.cousins.id, host = MAIN) =>
      call(groupHandler, { host, slug: s.family.slug, method: "PATCH", id, body, token });
    const domainOf = async (id: string) => (await db.group.findUniqueOrThrow({ where: { id } })).domain;

    expect((await send(await sessionFor(s.gia.id), { domain: "cousins.example.org" })).status).toBe(403);
    expect((await send(await sessionFor(s.gia.id), { domain: null }, s.neighbors.id)).status).toBe(403);
    expect(await domainOf(s.cousins.id)).toBeNull();
    expect(await domainOf(s.neighbors.id)).toBe(NEIGHBORS);

    const ana = await sessionFor(s.ana.id);
    // A number or object is a bad request, never a removal.
    expect((await send(ana, { domain: 5 }, s.neighbors.id)).status).toBe(400);
    expect((await send(ana, { domain: {} }, s.neighbors.id)).status).toBe(400);
    expect((await send(ana, { domain: "not a domain" })).status).toBe(400);
    expect(await domainOf(s.neighbors.id)).toBe(NEIGHBORS);
    expect(await domainOf(s.cousins.id)).toBeNull();

    expect((await send(ana, { domain: "Cousins.Example.org" })).status).toBe(200);
    expect(await domainOf(s.cousins.id)).toBe("cousins.example.org");
    const { listAdminPeople } = await import("./fixtures.js");
    expect((await listAdminPeople(db, s.ana)).groups.find((g) => g.id === s.cousins.id)).toMatchObject({ domain: "cousins.example.org" });
    expect((await send(ana, { domain: null })).status).toBe(200);
    expect(await domainOf(s.cousins.id)).toBeNull();
  });

  it("can't be changed from a View's own host, where a family member's session doesn't count", async () => {
    const s = await setUp();
    const ana = await sessionFor(s.ana.id);
    const onView = (body: unknown, id: string) => call(groupHandler, { host: NEIGHBORS, slug: s.family.slug, method: "PATCH", id, body, token: ana });
    expect((await onView({ domain: null }, s.neighbors.id)).status).toBe(401);
    expect((await onView({ domain: "cousins.example.org" }, s.cousins.id)).status).toBe(401);
    expect(await db.group.findUniqueOrThrow({ where: { id: s.neighbors.id } })).toMatchObject({ domain: NEIGHBORS });
    expect((await db.group.findUniqueOrThrow({ where: { id: s.cousins.id } })).domain).toBeNull();
  });
});

afterEach(() => {
  delete process.env.FAMILY_REDIRECTS;
});

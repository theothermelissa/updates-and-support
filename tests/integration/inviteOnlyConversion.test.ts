import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import inviteOnlyHandler from "../../api/f/[slug]/invite-only.js";
import { getSession, requestSignInLink, signInWithLink } from "../../server/auth.js";
import { answerGate, lockGate, signInWithVerifyLink } from "../../server/gate.js";
import { changeQuestion, makeInviteOnly } from "../../server/people.js";
import { hashToken, newToken } from "../../server/tokens.js";
import { createUpdate, listUpdates } from "../../server/updates.js";
import { createTestDb } from "./db.js";
import {
  answerCorrectly,
  fakeMailer,
  joinWithEmail,
  makeFamily,
  makeNonAdmin,
  queuedOrDone,
  resetDb,
  tokenFrom,
  verifiedSupporter,
} from "./fixtures.js";

const db = createTestDb();
const savedUrl = process.env.DATABASE_URL;
beforeAll(() => {
  // The endpoint reads DATABASE_URL, which CI doesn't set.
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
});
afterAll(async () => {
  process.env.DATABASE_URL = savedUrl;
  await db.$disconnect();
});
beforeEach(() => resetDb(db));

const CLIENT = { browserId: "browser-a", network: "203.0.113.1" };

async function sessionFor(personId: string) {
  const token = newToken();
  await db.session.create({
    data: { personId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
  return token;
}

// A question family (The Rivera Family, answer "Biscuit") with admins Ana and Ben, an update shared
// with everyone, and these readers, each with a session: Anon (answered, no email), Una (an email she
// never confirmed), and Vera (a verified email). Ana and Ben have sessions too.
async function setUp() {
  const { family, people } = await makeFamily(db, "Rivera", ["Ana", "Ben"]);
  const [ana, ben] = people as [(typeof people)[number], (typeof people)[number]];
  const anon = await answerCorrectly(db, family);
  const una = await joinWithEmail(db, family, "Una");
  const vera = await verifiedSupporter(db, family, "Vera");
  const veraToken = await sessionFor(vera.id);
  const anaToken = await sessionFor(ana.id);
  const update = await createUpdate(db, ana, { body: "News for everyone" });
  return { family, ana, ben, anon, una, vera, veraToken, anaToken, update };
}

async function tableCounts() {
  return {
    people: await db.person.count(),
    updates: await db.update.count(),
    groups: await db.group.count(),
    notes: await db.note.count(),
    reactions: await db.reaction.count(),
  };
}

// Waits until at least this many transactions are queued on advisory locks.
async function waitForQueued(count: number) {
  for (let i = 0; i < 400; i++) {
    const [row] = await db.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`;
    if (row!.waiting >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("The work never queued on the gate lock");
}

describe("making a family invite-only", () => {
  it("ends the question and signs out readers without a verified email, and changes nothing else", async () => {
    const s = await setUp();
    const before = await tableCounts();

    const result = await makeInviteOnly(db, s.ana);

    // Anon (no email) and Una (unconfirmed email) are signed out; Vera and the family members stay.
    expect(result).toEqual({ signedOut: 2 });
    expect(await getSession(db, s.family.slug, s.anon.sessionToken)).toBeNull();
    expect(await getSession(db, s.family.slug, s.una.sessionToken)).toBeNull();
    expect((await getSession(db, s.family.slug, s.veraToken))?.id).toBe(s.vera.id);
    expect((await getSession(db, s.family.slug, s.anaToken))?.id).toBe(s.ana.id);

    // The family has no question and no answers, and is invite-only for good.
    expect(await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).toMatchObject({
      inviteOnly: true,
      question: "",
      acceptedAnswers: [],
    });
    expect(await tableCounts()).toEqual(before);

    // A verified supporter still reads an update shared with everyone.
    const feed = await listUpdates(db, s.vera);
    expect(feed.map((u) => u.id)).toEqual([s.update.id]);
  });

  it("is for an admin of that family only", async () => {
    const s = await setUp();
    const nia = await makeNonAdmin(db, s.family, "Nia");
    await expect(makeInviteOnly(db, nia)).rejects.toMatchObject({ status: 403 });
    await expect(makeInviteOnly(db, s.vera)).rejects.toMatchObject({ status: 403 });
    expect((await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).inviteOnly).toBe(false);
  });

  it("can't be done twice", async () => {
    const s = await setUp();
    await makeInviteOnly(db, s.ana);
    await expect(makeInviteOnly(db, s.ben)).rejects.toMatchObject({ status: 409 });
    expect(await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).toMatchObject({ inviteOnly: true, question: "" });
  });

  it("refuses an admin demoted a moment before, rather than trusting the request's copy of them", async () => {
    const s = await setUp();
    let converting!: Promise<unknown>;
    // The family row is held, as a demotion holds it, so the conversion queues on it.
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "Family" WHERE id = ${s.family.id} FOR UPDATE`;
      converting = makeInviteOnly(db, s.ana).catch((err) => err);
      await queuedOrDone(db, converting, "transactionid");
      await tx.person.update({ where: { id: s.ana.id }, data: { isAdmin: false } });
    });
    expect(await converting).toMatchObject({ status: 403 });
    expect((await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).inviteOnly).toBe(false);
  });
});

describe("after it", () => {
  it("accepts no answer, whatever the request loaded before", async () => {
    const s = await setUp();
    const stale = await db.family.findUniqueOrThrow({ where: { id: s.family.id } });
    await makeInviteOnly(db, s.ana);
    const fresh = await db.family.findUniqueOrThrow({ where: { id: s.family.id } });
    const people = await db.person.count();

    await expect(answerGate(db, fresh, CLIENT, { answer: "Biscuit" })).rejects.toMatchObject({ status: 403 });
    // A request that loaded the family before sees an old copy; the answer is still refused.
    expect(await answerGate(db, stale, CLIENT, { answer: "Biscuit" })).toEqual({ result: "wrong" });
    expect(await db.person.count()).toBe(people);
  });

  it("accepts no answer from an invite-only family even if its row still holds one", async () => {
    const s = await setUp();
    const stale = await db.family.findUniqueOrThrow({ where: { id: s.family.id } });
    // As if answers were written back by a change that raced the conversion.
    await db.family.update({ where: { id: s.family.id }, data: { inviteOnly: true } });
    const people = await db.person.count();
    expect(await answerGate(db, stale, CLIENT, { answer: "Biscuit" })).toEqual({ result: "wrong" });
    expect(await db.person.count()).toBe(people);
    // A refusal by the family's kind records no attempt, so it can't lock anyone out.
    expect(await db.gateAttempt.count({ where: { familyId: s.family.id } })).toBe(0);
  });

  it("refuses a question change that passed its check just before", async () => {
    const s = await setUp();
    let changing!: Promise<unknown>;
    await db.$transaction(async (tx) => {
      await lockGate(tx, s.family.id);
      changing = changeQuestion(db, s.ben, { question: "What is the cat's name?", answers: ["Mittens"] }).catch((err) => err);
      await queuedOrDone(db, changing);
      await tx.family.update({
        where: { id: s.family.id },
        data: { inviteOnly: true, question: "", acceptedAnswers: [] },
      });
    });
    expect(await changing).toMatchObject({ status: 403 });
    expect(await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).toMatchObject({
      question: "",
      acceptedAnswers: [],
    });
  });

  it("refuses a verification link's answer that was checked just before", async () => {
    const s = await setUp();
    const mail = fakeMailer();
    const tess = await joinWithEmail(db, s.family, "Tess", mail.send);
    const stale = await db.family.findUniqueOrThrow({ where: { id: s.family.id } });
    const token = tokenFrom(mail.sent[0]!);
    const sessions = await db.session.count({ where: { personId: tess.person.id } });
    let signingIn!: ReturnType<typeof signInWithVerifyLink>;
    await db.$transaction(async (tx) => {
      await lockGate(tx, s.family.id);
      signingIn = signInWithVerifyLink(db, stale, CLIENT, token, "Biscuit");
      await queuedOrDone(db, signingIn);
      await tx.family.update({
        where: { id: s.family.id },
        data: { inviteOnly: true, question: "", acceptedAnswers: [] },
      });
    });
    expect(await signingIn).toEqual({ result: "wrong" });
    expect(await db.session.count({ where: { personId: tess.person.id } })).toBe(sessions);
    expect((await db.person.findUniqueOrThrow({ where: { id: tess.person.id } })).emailVerifiedAt).toBeNull();
    expect((await db.magicLink.findFirstOrThrow({ where: { personId: tess.person.id, purpose: "verify" } })).usedAt).toBeNull();
  });

  it("signs out an answer given just before, with everyone else", async () => {
    const s = await setUp();
    const stale = await db.family.findUniqueOrThrow({ where: { id: s.family.id } });
    let answering!: ReturnType<typeof answerGate>;
    let converting!: Promise<{ signedOut: number }>;
    // The answer queues first, then the conversion; both wait on the gate lock held here.
    await db.$transaction(async (tx) => {
      await lockGate(tx, s.family.id);
      answering = answerGate(db, stale, { browserId: "browser-z", network: "203.0.113.9" }, { answer: "Biscuit" });
      await waitForQueued(1);
      converting = makeInviteOnly(db, s.ana);
      await waitForQueued(2);
    });
    const answered = await answering;
    expect(answered.result).toBe("joined");
    // The new reader is one of the signed-out: Anon, Una, and this one.
    expect(await converting).toEqual({ signedOut: 3 });
    const joined = answered as Extract<typeof answered, { result: "joined" }>;
    expect(await getSession(db, s.family.slug, joined.sessionToken)).toBeNull();
  });

  it("lets a supporter with an unconfirmed email sign back in by email", async () => {
    const s = await setUp();
    await makeInviteOnly(db, s.ana);
    const mail = fakeMailer();
    await requestSignInLink(db, mail.send, s.family.slug, s.una.email);
    const back = await signInWithLink(db, s.family.slug, tokenFrom(mail.sent[0]!));
    expect(back?.person.id).toBe(s.una.person.id);
    expect(back?.person.emailVerifiedAt).not.toBeNull();
  });
});

describe("the endpoint", () => {
  async function post(slug: string, token?: string) {
    const req = {
      method: "POST",
      query: { slug },
      headers: { "content-type": "application/json" },
      body: {},
      cookies: token ? { [`session_${slug}`]: token } : {},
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
    await inviteOnlyHandler(req as unknown as VercelRequest, res as unknown as VercelResponse);
    return { status: res.statusCode, body: res.body };
  }

  it("is for an admin of the family named in the address", async () => {
    const s = await setUp();
    const { family: okafor, people: [chidi] } = await makeFamily(db, "Okafor", ["Chidi"]);
    const chidiToken = await sessionFor(chidi!.id);

    expect(await post(s.family.slug)).toMatchObject({ status: 401 });
    expect(await post(s.family.slug, s.veraToken)).toMatchObject({ status: 403 });
    // Another family's admin, at this family's address, is signed out there.
    expect(await post(s.family.slug, chidiToken)).toMatchObject({ status: 401 });
    expect((await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).inviteOnly).toBe(false);
    expect((await db.family.findUniqueOrThrow({ where: { id: okafor.id } })).inviteOnly).toBe(false);

    expect(await post(s.family.slug, s.anaToken)).toEqual({ status: 200, body: { signedOut: 2 } });
    expect((await db.family.findUniqueOrThrow({ where: { id: s.family.id } })).inviteOnly).toBe(true);
    // The other family is untouched.
    expect((await db.family.findUniqueOrThrow({ where: { id: okafor.id } })).inviteOnly).toBe(false);
  });
});

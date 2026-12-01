import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { PageTitle } from "@/components/familyShell";
import { Groups } from "@/components/groups";
import { InviteRequests } from "@/components/inviteRequests";
import { Confirm, EmailInput, ErrorMessage, Field, PhoneLink } from "@/components/page";
import { ReactionChooser } from "@/components/postSettings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, type PeopleData, type PeopleFamilyMember, type PeopleSupporter } from "../api.js";
import { MAX_PRIVACY_NOTICE, STANDARD_PRIVACY_NOTICE, STANDARD_PUBLIC_NOTICE } from "../lib/privacyNotice.js";
import { isUsual } from "../lib/reactionCatalog.js";
import { followLink } from "../navigate.js";
import type { FamilyPageProps } from "./FamilyFrame.js";
import { NotFound } from "./NotFound.js";

type Supporter = PeopleSupporter;
type FamilyMember = PeopleFamilyMember & { isAdmin?: boolean };

function date(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function devices(count: number) {
  return count === 1 ? "1 device" : `${count} devices`;
}

// Family members' page for family members, supporters, groups, note reactions, notes on new updates, the privacy banner, and the community question. The server
// refuses the data to anyone else; this page only shows what it's given. An invite-only family
// has no community question, so nothing about it shows.
export function People({ slug, home, me, reloadMe }: FamilyPageProps) {
  const inviteOnly = me.family.inviteOnly;
  const [people, setPeople] = useState<PeopleData | "loading" | "forbidden" | "signed-out" | "not-found">("loading");
  const [question, setQuestion] = useState("");
  const [converting, setConverting] = useState<"idle" | "confirm" | "busy">("idle");
  const [answers, setAnswers] = useState("");
  const [noteReactions, setNoteReactions] = useState<string[]>([]);
  const [choosingNoteReactions, setChoosingNoteReactions] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [allowNotesByDefault, setAllowNotesByDefault] = useState(true);
  // Shown beside the checkbox, since it saves on its own without a button.
  const [notesDefaultStatus, setNotesDefaultStatus] = useState<{ text: string; error: boolean } | null>(null);
  const [privacyNotice, setPrivacyNotice] = useState("");
  const [publicOn, setPublicOn] = useState(false);
  const [publicCount, setPublicCount] = useState(0);
  const [publicNotice, setPublicNotice] = useState("");
  const [confirmingPublicOff, setConfirmingPublicOff] = useState(false);
  const [publicStatus, setPublicStatus] = useState<{ text: string; error: boolean } | null>(null);
  const [publicNoticeStatus, setPublicNoticeStatus] = useState<{ text: string; error: boolean } | null>(null);
  // Shown beside the button, near the box, since the page's own message sits at the top.
  const [privacyNoticeStatus, setPrivacyNoticeStatus] = useState<{ text: string; error: boolean } | null>(null);

  function load() {
    return api<PeopleData>(slug, "people").then(({ status, data }) => {
      if (status === 200) {
        setPeople(data);
        if (!data.admin) return;
        setQuestion(data.question);
        setAnswers(data.acceptedAnswers.join("\n"));
        setNoteReactions(data.noteReactions);
        setChoosingNoteReactions(!isUsual(data.noteReactions));
        setAllowNotesByDefault(data.allowNotesByDefault);
        setPrivacyNotice(data.privacyNotice ?? "");
        setPublicOn(data.publicUpdatesOn);
        setPublicCount(data.publicUpdateCount);
        setPublicNotice(data.publicNotice ?? "");
      } else setPeople(status === 404 ? "not-found" : status === 403 ? "forbidden" : "signed-out");
    });
  }

  // Again when the reader's name changes, since the family members list shows it.
  useEffect(() => {
    load();
  }, [slug, me.person.name]);

  async function setRemoved(person: { id: string }, removed: boolean) {
    const { status, data } = await api<{ error?: string }>(slug, `people/${person.id}`, {
      method: "PATCH",
      body: { removed },
    });
    if (status !== 200) return setMessage({ text: data?.error ?? "Something went wrong. Please try again.", error: true });
    setMessage(null);
    load();
  }

  // Returns the server's refusal, or null once saved.
  async function setAdmin(person: { id: string }, admin: boolean): Promise<string | null> {
    const { status, data } = await api<{ error?: string }>(slug, `people/${person.id}`, {
      method: "PATCH",
      body: { admin },
    });
    if (status !== 200) return data?.error ?? "Something went wrong. Please try again.";
    setMessage(null);
    // Your own switch changes what you can do, and the notification checkbox's wording.
    reloadMe();
    load();
    return null;
  }

  async function verify(s: Supporter) {
    const { status, data } = await api<{ error?: string }>(slug, `people/${s.id}`, {
      method: "PATCH",
      body: { verified: true },
    });
    setMessage(
      status === 200
        ? { text: `Verified ${s.name}'s email.`, error: false }
        : { text: data?.error ?? "Something went wrong. Please try again.", error: true },
    );
    if (status === 200) load();
  }

  async function addFamilyMember(name: string, email: string, admin: boolean): Promise<boolean> {
    const { status, data } = await api<{ name: string; outcome: string; error?: string }>(slug, "people", {
      method: "POST",
      body: { name, email, admin },
    });
    if (status !== 200) {
      setMessage({ text: data?.error ?? "Something went wrong. Please try again.", error: true });
      return false;
    }
    setMessage({
      text:
        data.outcome === "promoted"
          ? `Moved ${data.name} from supporters to family members. They'll get an email to sign in.`
          : `Added ${data.name}. They'll get an email to sign in.`,
      error: false,
    });
    load();
    return true;
  }

  async function addSupporter(name: string, email: string): Promise<boolean> {
    const { status, data } = await api<{ name: string; error?: string }>(slug, "supporters", {
      method: "POST",
      body: { name, email },
    });
    if (status !== 200) {
      setMessage({ text: data?.error ?? "Something went wrong. Please try again.", error: true });
      return false;
    }
    setMessage({
      text: inviteOnly
        ? `Added ${data.name}. They'll get an email with a link to sign in.`
        : `Added ${data.name}. They'll get an email to confirm.`,
      error: false,
    });
    load();
    return true;
  }

  async function saveNoteReactions(e: FormEvent) {
    e.preventDefault();
    const { status, data } = await api<{ reactions?: string[]; error?: string }>(slug, "note-reactions", {
      method: "PUT",
      body: { reactions: noteReactions },
    });
    if (status === 200 && data?.reactions) {
      setNoteReactions(data.reactions);
      setMessage({ text: "Note reactions saved.", error: false });
    } else setMessage({ text: data?.error ?? "Something went wrong. Please try again.", error: true });
  }

  // Saves at once; on failure the checkbox goes back to the saved value.
  async function saveNotesDefault(allow: boolean) {
    const before = allowNotesByDefault;
    setAllowNotesByDefault(allow);
    setNotesDefaultStatus(null);
    const { status, data } = await api<{ allowNotesByDefault?: boolean; error?: string }>(slug, "notes-default", {
      method: "PUT",
      body: { allowNotesByDefault: allow },
    });
    if (status === 200 && typeof data?.allowNotesByDefault === "boolean") {
      setAllowNotesByDefault(data.allowNotesByDefault);
      setNotesDefaultStatus({ text: "Saved", error: false });
    } else {
      setAllowNotesByDefault(before);
      setNotesDefaultStatus({ text: data?.error ?? "Couldn't save. Please try again.", error: true });
    }
  }

  // Saves at once. Turning it off asks first, and makes every public update an everyone update.
  // Reloads who is signed in afterward, so the post form offers (or stops offering) Public.
  async function savePublicUpdates(on: boolean) {
    setPublicStatus(null);
    setConfirmingPublicOff(false);
    const { status, data } = await api<{ on?: boolean; error?: string }>(slug, "public-updates", {
      method: "PUT",
      body: { on },
    });
    if (status === 200 && typeof data?.on === "boolean") {
      setPublicStatus({ text: "Saved", error: false });
      await load();
      reloadMe();
    } else setPublicStatus({ text: data?.error ?? "Couldn't save. Please try again.", error: true });
  }

  async function savePublicNotice(e: FormEvent) {
    e.preventDefault();
    setPublicNoticeStatus(null);
    const { status, data } = await api<{ publicNotice?: string | null; error?: string }>(slug, "public-updates", {
      method: "PUT",
      body: { publicNotice },
    });
    if (status === 200 && data?.publicNotice !== undefined) {
      setPublicNotice(data.publicNotice ?? "");
      setPublicNoticeStatus({ text: "Saved", error: false });
    } else setPublicNoticeStatus({ text: data?.error ?? "Couldn't save. Please try again.", error: true });
  }

  // Reloads who is signed in afterward, so the banner at the top shows the new wording at once.
  async function savePrivacyNotice(e: FormEvent) {
    e.preventDefault();
    setPrivacyNoticeStatus(null);
    const { status, data } = await api<{ privacyNotice?: string | null; error?: string }>(slug, "privacy-notice", {
      method: "PUT",
      body: { privacyNotice },
    });
    if (status === 200 && data?.privacyNotice !== undefined) {
      setPrivacyNotice(data.privacyNotice ?? "");
      setPrivacyNoticeStatus({ text: "Saved", error: false });
      reloadMe();
    } else setPrivacyNoticeStatus({ text: data?.error ?? "Couldn't save. Please try again.", error: true });
  }

  // Making the family invite-only can't be undone. The page reloads after, so the navigation, the
  // People page, and the signed-out page all show the new kind.
  async function makeInviteOnly() {
    setConverting("busy");
    const { status, data } = await api<{ error?: string }>(slug, "invite-only", { method: "POST" });
    if (status === 200) return location.reload();
    setConverting("idle");
    setMessage({ text: data?.error ?? "Something went wrong. Please try again.", error: true });
  }

  async function saveQuestion(e: FormEvent) {
    e.preventDefault();
    const { status, data } = await api<{ signedOut?: number; error?: string }>(slug, "question", {
      method: "PUT",
      body: { question, answers: answers.split("\n") },
    });
    const signedOut = data?.signedOut ?? 0;
    setMessage(
      status === 200
        ? {
            text: signedOut > 0 ? `Question saved. Signed out ${devices(signedOut)} without a verified email.` : "Question saved.",
            error: false,
          }
        : { text: data?.error ?? "Something went wrong. Please try again.", error: true },
    );
    if (status === 200) load();
  }

  if (people === "loading") return null;
  if (people === "not-found") return <NotFound />;
  if (people === "signed-out" || people === "forbidden") {
    return (
      <>
        <p>Only family members can see this page.</p>
        <p>
          <a href={home} onClick={followLink}>
            Back to updates
          </a>
        </p>
      </>
    );
  }
  if (!people.admin) {
    // Any other family member sees who is here and nothing to change.
    return (
      <>
        <PageTitle>People</PageTitle>
        <Section title={`Family members (${people.familyMembers.length})`}>
          <FamilyMemberTable members={people.familyMembers} />
        </Section>
        <Section title={`Supporters (${people.supporters.length})`}>
          {people.supporters.length === 0 ? (
            <p className="text-muted-foreground">No supporters have given an email yet.</p>
          ) : (
            <SupporterTable rows={people.supporters} />
          )}
        </Section>
      </>
    );
  }
  return (
    <>
      <PageTitle>People</PageTitle>
      {message &&
        (message.error ? (
          <ErrorMessage>{message.text}</ErrorMessage>
        ) : (
          <Alert>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        ))}

      <FamilyMembers
        members={people.familyMembers}
        onRemove={(m) => setRemoved(m, true)}
        onSetAdmin={setAdmin}
        onAdd={addFamilyMember}
      />

      {people.inviteRequests.length > 0 && (
        <Section title="Requests to join">
          <InviteRequests
            slug={slug}
            requests={people.inviteRequests}
            onDone={(m) => {
              setMessage(m);
              load();
            }}
          />
        </Section>
      )}

      <Section title={`Supporters (${people.supporters.length})`}>
        {!inviteOnly && people.devicesWithoutVerifiedEmail > 0 && (
          <p className="text-muted-foreground">
            Signed in without a verified email: {devices(people.devicesWithoutVerifiedEmail)}, including anyone reading
            without giving an email, whom you can't see here. Removing or changing an accepted answer (below) signs them
            all out.
          </p>
        )}
        <AddSupporter onAdd={addSupporter} />
        {people.supporters.length === 0 ? (
          <p className="text-muted-foreground">No supporters have given an email yet.</p>
        ) : (
          <SupporterTable
            rows={people.supporters}
            action="Remove"
            confirm={(s) =>
              inviteOnly
                ? `Remove ${s.name}? They'll be signed out, and this email can't be used here again.`
                : `Remove ${s.name}? They'll be signed out, and this email can't be used here again. If they know the answer, they can still read without an email until you change it.`
            }
            onAction={(s) => setRemoved(s, true)}
            onVerify={verify}
          />
        )}
      </Section>

      {people.removed.length > 0 && (
        <Section title={`Removed (${people.removed.length})`}>
          <p className="text-muted-foreground">
            Removed supporters can't sign in or give their email again. Restoring lets them sign in again, with
            notifications off.
          </p>
          <SupporterTable rows={people.removed} action="Restore" onAction={(s) => setRemoved(s, false)} />
        </Section>
      )}

      <Section title={`Groups (${people.groups.length})`}>
        <Groups slug={slug} groups={people.groups} supporters={people.supporters} inviteOnly={inviteOnly} reload={load} />
      </Section>

      <Section title="Reactions on notes">
        <p className="text-muted-foreground">
          The emoji everyone can use to react to notes, including supporters' notes to you. Changing them keeps
          reactions already given.
        </p>
        <Card>
          <CardContent>
            <form onSubmit={saveNoteReactions} className="space-y-4">
              <ReactionChooser
                reactions={noteReactions}
                onReactions={setNoteReactions}
                choosing={choosingNoteReactions}
                onChoosing={setChoosingNoteReactions}
              />
              <Button>Save reactions</Button>
            </form>
          </CardContent>
        </Card>
      </Section>

      <Section title="Notes on new updates">
        <p className="text-muted-foreground">
          Whether new updates start out allowing notes. You can still change it for each update in Post settings.
        </p>
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Label>
              <Checkbox checked={allowNotesByDefault} onCheckedChange={(checked) => saveNotesDefault(checked === true)} />
              New updates allow notes
            </Label>
            {notesDefaultStatus && (
              <span
                className={notesDefaultStatus.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
                role="status"
              >
                {notesDefaultStatus.text}
              </span>
            )}
          </CardContent>
        </Card>
      </Section>

      <Section title="Public updates">
        <p className="text-muted-foreground">
          When this is on, an admin can make an update public, so anyone who visits your family's address can read it
          without signing in. Everything else stays private.
        </p>
        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Label>
                <Checkbox
                  checked={publicOn}
                  onCheckedChange={(checked) => (checked === true ? savePublicUpdates(true) : setConfirmingPublicOff(true))}
                />
                Allow public updates
              </Label>
              {publicStatus && (
                <span className={publicStatus.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"} role="status">
                  {publicStatus.text}
                </span>
              )}
            </div>
            {confirmingPublicOff && (
              <Confirm yes="Yes, turn off" onYes={() => savePublicUpdates(false)} onCancel={() => setConfirmingPublicOff(false)}>
                {publicCount === 0
                  ? "Turn off public updates?"
                  : `${publicCount === 1 ? "1 public update" : `${publicCount} public updates`} will become ${
                      publicCount === 1 ? "an Everyone update" : "Everyone updates"
                    }, readable only by people signed in.`}
              </Confirm>
            )}
          </CardContent>
        </Card>
        <p className="text-muted-foreground">
          Shown across the top of your family's address while it shows public updates. Leave it empty to use the
          standard wording: “{STANDARD_PUBLIC_NOTICE}”
        </p>
        <Card>
          <CardContent>
            <form onSubmit={savePublicNotice} className="space-y-4">
              <Textarea
                aria-label="Banner for public updates"
                value={publicNotice}
                onChange={(e) => setPublicNotice(e.target.value)}
                maxLength={MAX_PRIVACY_NOTICE}
                rows={3}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button>Save banner</Button>
                {publicNoticeStatus && (
                  <span
                    className={publicNoticeStatus.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
                    role="status"
                  >
                    {publicNoticeStatus.text}
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </Section>

      <Section title="Privacy banner">
        <p className="text-muted-foreground">
          Shown across the top of every page to everyone signed in. Leave it empty to use the standard wording: “
          {STANDARD_PRIVACY_NOTICE}”
        </p>
        <Card>
          <CardContent>
            <form onSubmit={savePrivacyNotice} className="space-y-4">
              <Textarea
                aria-label="Privacy banner"
                value={privacyNotice}
                onChange={(e) => setPrivacyNotice(e.target.value)}
                maxLength={MAX_PRIVACY_NOTICE}
                rows={3}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button>Save banner</Button>
                {privacyNoticeStatus && (
                  <span
                    className={privacyNoticeStatus.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
                    role="status"
                  >
                    {privacyNoticeStatus.text}
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </Section>

      {!inviteOnly && (
        <Section title="Community question">
          <p className="text-muted-foreground">
            Anyone who answers this can read the updates. Removing or changing an accepted answer signs out everyone
            without a verified email ({devices(people.devicesWithoutVerifiedEmail)} right now); supporters with a verified
            email stay signed in. Adding an answer or rewording the question signs no one out. If someone you don't
            recognize got in, remove them <em>and</em> change the answer.
          </p>
          <Card>
            <CardContent>
              <form onSubmit={saveQuestion} className="space-y-4">
                <Field label="Question">
                  <Input value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={500} />
                </Field>
                <Field label={'Accepted answers, one per line (capitals and a leading "the" don\'t matter)'}>
                  <Textarea value={answers} onChange={(e) => setAnswers(e.target.value)} required rows={4} />
                </Field>
                <Button>Save question</Button>
              </form>
            </CardContent>
          </Card>
        </Section>
      )}

      {!inviteOnly && (
        <Section title="Make this family invite-only">
          <p className="text-muted-foreground">
            Readers will no longer be able to get in by answering the question. Only people you've added can sign in, by
            email. This can't be undone. {devices(people.devicesWithoutVerifiedEmail)} will be signed out. Anyone on your
            list with an email can sign back in by email; anyone else needs to be added by email.
          </p>
          {converting === "idle" ? (
            <Button variant="outline" onClick={() => setConverting("confirm")}>
              Make invite-only
            </Button>
          ) : (
            <Confirm
              yes="Yes, make invite-only"
              disabled={converting === "busy"}
              onYes={makeInviteOnly}
              onCancel={() => setConverting("idle")}
            >
              <p>
                Make this family invite-only for good? {devices(people.devicesWithoutVerifiedEmail)} will be signed
                out.
              </p>
            </Confirm>
          )}
        </Section>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 pt-4">
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

function FamilyMemberTable({ members }: { members: FamilyMember[] }) {
  return (
    <Table>
      <TableBody>
        {members.map((m) => (
          <TableRow key={m.id}>
            <TableCell>{m.isYou ? `${m.name} (you)` : m.name}</TableCell>
            <TableCell>{m.email}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function FamilyMembers({
  members,
  onRemove,
  onSetAdmin,
  onAdd,
}: {
  members: (PeopleFamilyMember & { isAdmin: boolean })[];
  onRemove: (m: FamilyMember) => void;
  onSetAdmin: (m: FamilyMember, admin: boolean) => Promise<string | null>;
  onAdd: (name: string, email: string, admin: boolean) => Promise<boolean>;
}) {
  const [removing, setRemoving] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [admin, setAdmin] = useState(false);
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  // The server's refusal to a switch, shown under the table; the switch itself shows the saved value.
  const [adminError, setAdminError] = useState<string | null>(null);

  async function add() {
    setConfirmingAdd(false);
    if (await onAdd(name, email, admin)) {
      setName("");
      setEmail("");
      setAdmin(false);
    }
  }

  async function toggleAdmin(m: FamilyMember, next: boolean) {
    setAdminError(null);
    setAdminError(await onSetAdmin(m, next));
  }

  const removingMember = members.find((m) => m.id === removing);
  return (
    <Section title={`Family members (${members.length})`}>
      <Table>
        <TableBody>
          {members.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="whitespace-normal">
                <div>{m.isYou ? `${m.name} (you)` : m.name}</div>
                <div className="break-all text-muted-foreground">{m.email}</div>
                {/* Controlled by the saved value, so a refused change leaves it where it was. */}
                <Label className="mt-1 whitespace-nowrap">
                  <Checkbox checked={m.isAdmin} onCheckedChange={(checked) => toggleAdmin(m, checked === true)} />
                  Admin
                </Label>
              </TableCell>
              <TableCell className="text-right">
                {!m.isYou && (
                  <Button variant="ghost" size="sm" onClick={() => setRemoving(m.id)}>
                    Remove
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {adminError && <ErrorMessage>{adminError}</ErrorMessage>}
      {removingMember && (
        <Confirm
          yes="Yes, remove"
          onYes={() => {
            setRemoving(null);
            onRemove(removingMember);
          }}
          onCancel={() => setRemoving(null)}
        >
          Remove {removingMember.name}? They'll be signed out and can no longer see or post updates.
        </Confirm>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Add a family member</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmingAdd(true);
            }}
            className="space-y-4"
          >
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
            </Field>
            <Field label="Email">
              <EmailInput value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Label>
              <Checkbox checked={admin} onCheckedChange={(checked) => setAdmin(checked === true)} />
              Can manage people and settings
            </Label>
            {confirmingAdd ? (
              <Confirm yes="Yes, add" onYes={add} onCancel={() => setConfirmingAdd(false)}>
                Add {name} ({email}) as a family member
                {admin ? " who can manage people and settings" : ""}? They'll be able to post, edit, and delete updates
                and see all supporters.
              </Confirm>
            ) : (
              <Button>Add</Button>
            )}
          </form>
        </CardContent>
      </Card>
    </Section>
  );
}

// Adds one supporter. They get a welcome email, and no notifications until they confirm it.
function AddSupporter({ onAdd }: { onAdd: (name: string, email: string) => Promise<boolean> }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (await onAdd(name, email)) {
      setName("");
      setEmail("");
    }
    setBusy(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add a supporter</CardTitle>
        <CardDescription>Double-check the email: whoever owns it will be able to read the updates.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </Field>
          <Field label="Email">
            <EmailInput value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Button disabled={busy}>Add supporter</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SupporterTable({
  rows,
  action,
  confirm,
  onAction,
  onVerify,
}: {
  rows: Supporter[];
  // Without an action, the table is read-only.
  action?: string;
  confirm?: (s: Supporter) => string;
  onAction?: (s: Supporter) => void;
  onVerify?: (s: Supporter) => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const showRemoved = rows.some((r) => r.removedAt);
  const confirmingRow = rows.find((r) => r.id === confirming);
  // The table scrolls sideways on its own on narrow phones, so the page itself never does. The
  // confirmation sits below it, so it stays in view.
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Verified</TableHead>
            <TableHead>Notifications</TableHead>
            <TableHead>Joined</TableHead>
            {showRemoved && <TableHead>Removed</TableHead>}
            {action && <TableHead />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((s) => (
            <TableRow key={s.id}>
              <TableCell>{s.name}</TableCell>
              <TableCell>{s.email}</TableCell>
              <TableCell className="whitespace-nowrap">{s.phone && <PhoneLink phone={s.phone} />}</TableCell>
              <TableCell>
                {s.emailVerified ? (
                  "Yes"
                ) : (
                  <span className="flex items-center gap-2">
                    Not yet
                    {onVerify && (
                      <Button variant="outline" size="xs" onClick={() => onVerify(s)}>
                        Verify
                      </Button>
                    )}
                  </span>
                )}
              </TableCell>
              <TableCell>{s.notificationsOn ? "On" : "Off"}</TableCell>
              <TableCell>{date(s.joinedAt)}</TableCell>
              {s.removedAt && <TableCell>{date(s.removedAt)}</TableCell>}
              {action && (
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => (confirm ? setConfirming(s.id) : onAction?.(s))}>
                    {action}
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {action && confirm && confirmingRow && (
        <Confirm
          yes={`Yes, ${action.toLowerCase()}`}
          onYes={() => {
            setConfirming(null);
            onAction?.(confirmingRow);
          }}
          onCancel={() => setConfirming(null)}
        >
          {confirm(confirmingRow)}
        </Confirm>
      )}
    </>
  );
}

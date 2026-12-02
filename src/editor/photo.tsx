import { Node, NodeViewWrapper, ReactNodeViewRenderer, type Editor, type ReactNodeViewProps } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "../components/ui/button.js";
import { Input } from "../components/ui/input.js";
import { MAX_PHOTOS } from "../lib/doc.js";

const MAX_CAPTION = 300;

// The document, allowing photos only at the top level, never inside a list.
export const Document = Node.create({ name: "doc", topNode: true, content: "(block | photo)+" });

// A photo with an optional caption. It has no rule for reading HTML, so pasting can never
// create one; only "Add photos" can. preview, uploading, error, and clientId stay in the
// editor; cleanDoc strips them before a save.
export const Photo = Node.create({
  name: "photo",
  atom: true,
  draggable: false,
  addAttributes() {
    return {
      caption: { default: "", rendered: false },
      placeholder: { default: null, rendered: false },
      publicId: { default: null, rendered: false },
      url: { default: null, rendered: false },
      clientId: { default: null, rendered: false },
      preview: { default: null, rendered: false },
      uploading: { default: null, rendered: false },
      error: { default: null, rendered: false },
    };
  },
  parseHTML() {
    return [];
  },
  renderHTML() {
    return ["figure"];
  },
  addNodeView() {
    return ReactNodeViewRenderer(PhotoCard);
  },
});

// A card to add: its attributes, with a clientId to find it again once its photo is ready.
export type NewPhoto = { clientId: string; [attr: string]: unknown };

// Adds cards at the end of the selection, so a selected photo or selected text stays and the
// cards go after it. At a plain cursor they replace an empty paragraph, split a paragraph, or
// close a list or quote, since photos sit only at the top level. The cursor then goes to an
// empty paragraph below the last card, so more photos go after these and typing continues
// below them. One chain, so one undo removes them all.
export function insertPhotos(editor: Editor, cards: NewPhoto[]) {
  const last = cards.at(-1)?.clientId;
  if (!last) return;
  editor
    .chain()
    .focus()
    .insertContentAt(editor.state.selection.to, cards.map((attrs) => ({ type: "photo", attrs })))
    .command(({ tr }) => {
      const card = findCard(tr.doc, last);
      if (!card) return false;
      const below = card.pos + card.node.nodeSize;
      const next = tr.doc.nodeAt(below);
      if (next?.type.name !== "paragraph" || next.childCount > 0) {
        tr.insert(below, editor.schema.nodes.paragraph.create());
      }
      tr.setSelection(TextSelection.create(tr.doc, below + 1));
      return true;
    })
    .run();
}

// How many of the photos chosen at once fit, first ones first, and what to say when some don't.
export function photosToAdd(chosen: number, inUpdate: number): { count: number; message: string | null } {
  const count = Math.min(chosen, Math.max(0, MAX_PHOTOS - inUpdate));
  const left = chosen - count;
  if (left === 0) return { count, message: null };
  const which = left === 1 ? "the last one you chose wasn't added" : `the last ${left} you chose weren't added`;
  return { count, message: `An update can have up to ${MAX_PHOTOS} photos, so ${which}.` };
}

// Whether the card is still there: false once it has been removed or the editor has closed.
export function hasPhoto(editor: Editor, clientId: string): boolean {
  return !editor.isDestroyed && findCard(editor.state.doc, clientId) !== null;
}

// Points a prepared photo's preview, or an upload's result, at the card that started it. No match
// means the card was removed, and nothing happens once the editor has closed (Cancel while a
// photo uploads). Neither is an edit to undo: undoing an upload finishing would leave its card
// "Uploading…" for good.
export function setPhotoAttrs(editor: Editor, clientId: string, attrs: Record<string, unknown>) {
  if (editor.isDestroyed) return;
  editor.commands.command(({ tr }) => {
    const card = findCard(tr.doc, clientId);
    if (!card) return false;
    tr.setNodeMarkup(card.pos, undefined, { ...card.node.attrs, ...attrs }).setMeta("addToHistory", false);
    return true;
  });
}

// Takes away the card of a photo that can't be added. Not an edit to undo either.
export function removePhoto(editor: Editor, clientId: string) {
  if (editor.isDestroyed) return;
  editor.commands.command(({ tr }) => {
    const card = findCard(tr.doc, clientId);
    if (!card) return false;
    tr.delete(card.pos, card.pos + card.node.nodeSize).setMeta("addToHistory", false);
    return true;
  });
}

// The card with this clientId and where it sits, or null. Photos are only ever at the top level.
function findCard(doc: ProseMirrorNode, clientId: string): { node: ProseMirrorNode; pos: number } | null {
  let found: { node: ProseMirrorNode; pos: number } | null = null;
  doc.forEach((node, pos) => {
    if (node.type.name === "photo" && node.attrs.clientId === clientId) found = { node, pos };
  });
  return found;
}

function PhotoCard({ node, updateAttributes, deleteNode }: ReactNodeViewProps) {
  const caption = typeof node.attrs.caption === "string" ? node.attrs.caption : "";
  const placeholder = node.attrs.placeholder === true;
  const preview = typeof node.attrs.preview === "string" ? node.attrs.preview : "";
  const url = typeof node.attrs.url === "string" ? node.attrs.url : "";
  const uploading = node.attrs.uploading === true;
  const error = typeof node.attrs.error === "string" ? node.attrs.error : "";
  const src = preview || (url.startsWith("https://") ? url : "");

  function remove() {
    if (preview) URL.revokeObjectURL(preview);
    deleteNode();
  }

  return (
    <NodeViewWrapper as="figure" className="space-y-2 whitespace-normal">
      <div className="group relative">
        {placeholder || !src ? (
          <div className="aspect-[4/3] w-full rounded-lg bg-muted" role="img" aria-label={placeholder ? "Placeholder photo" : "Photo"} />
        ) : (
          <EditorPhoto src={src} uploading={uploading} />
        )}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="editor-photo-remove absolute top-2 right-2 size-11 transition-opacity duration-100 ease-out"
          onClick={remove}
          aria-label="Remove photo"
        >
          <XIcon />
        </Button>
      </div>
      {uploading && <p className="text-sm text-muted-foreground">Uploading…</p>}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <Input
        className="h-11"
        value={caption}
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        placeholder="Caption (optional)"
        aria-label="Photo caption"
        maxLength={MAX_CAPTION}
      />
    </NodeViewWrapper>
  );
}

// A local preview while a new photo uploads, or the signed photo while an update is edited.
// The grey box shows until a signed photo has loaded.
function EditorPhoto({ src, uploading }: { src: string; uploading: boolean }) {
  const [loaded, setLoaded] = useState(uploading);
  const show = uploading || loaded;
  return (
    <div className={show ? "" : "aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted"}>
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        className={show ? "w-full rounded-lg bg-muted" : "h-full w-full object-contain opacity-0"}
      />
    </div>
  );
}

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from "@tiptap/react";
import { Placeholder } from "@tiptap/extensions";
import { BoldIcon, ImagePlusIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, StrikethroughIcon, TextQuoteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_PHOTOS } from "../lib/doc.js";
import { allowedHref } from "../lib/links.js";
import { DOC_CLASSES } from "../richText.js";
import { readPhotoDate } from "../photoDate.js";
import { preparePhoto, uploadPhoto } from "../photos.js";
import { cleanDoc, extensions } from "./extensions.js";
import { hasPhoto, insertPhotos, photosToAdd, removePhoto, setPhotoAttrs } from "./photo.js";
import { toggleQuote } from "./quote.js";

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

// The update editor and its toolbar. Loaded only when a family member writes or edits, so
// supporters never download it. onChange gets the document to send, or null while it's empty.
// photos: what "Add photos" does. "real" uploads the files; "placeholder" draws grey boxes;
// "off" hides the button. Saving waits until every real photo has finished uploading.
export default function RichEditor(props: {
  initial?: unknown;
  photos: "real" | "placeholder" | "off";
  slug: string;
  label?: string;
  // Grey hint text shown while the editor is empty.
  placeholder?: string;
  onChange: (doc: JSONContent | null) => void;
  // Called for each uploaded photo, just before it appears in the document, with the date its
  // embedded details give (null if none).
  onPhotoDate?: (publicId: string, date: Date | null) => void;
}) {
  const editor = useEditor({
    extensions: props.placeholder ? [...extensions, Placeholder.configure({ placeholder: props.placeholder })] : extensions,
    content: (props.initial as JSONContent | undefined) ?? "",
    editorProps: {
      attributes: {
        class: `${DOC_CLASSES} min-h-32 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": props.label ?? "Update",
      },
    },
    onUpdate: ({ editor }) => props.onChange(docToSend(editor)),
  });

  return (
    <div className="space-y-2">
      <Toolbar editor={editor} photos={props.photos} slug={props.slug} onPhotoDate={props.onPhotoDate} />
      <EditorContent editor={editor} />
    </div>
  );
}

function photoCount(editor: Editor): number {
  let count = 0;
  editor.state.doc.forEach((node) => {
    if (node.type.name === "photo") count++;
  });
  return count;
}

// Null while a photo is still uploading or failed, so Post and Save stay disabled.
function docToSend(editor: Editor): JSONContent | null {
  let pending = false;
  editor.state.doc.forEach((node) => {
    if (node.type.name !== "photo") return;
    const { placeholder, publicId, uploading, error } = node.attrs;
    if (placeholder === true) return;
    if (uploading || error || typeof publicId !== "string" || !publicId) pending = true;
  });
  if (pending) return null;
  if (!editor.state.doc.textContent.trim() && photoCount(editor) === 0) return null;
  return cleanDoc(editor.getJSON());
}

function Toolbar({
  editor,
  photos,
  slug,
  onPhotoDate,
}: {
  editor: Editor;
  photos: "real" | "placeholder" | "off";
  slug: string;
  onPhotoDate?: (publicId: string, date: Date | null) => void;
}) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      strike: editor.isActive("strike"),
      link: editor.isActive("link"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      blockquote: editor.isActive("blockquote"),
      photos: photoCount(editor),
    }),
  });
  const picker = useRef<HTMLInputElement>(null);
  const [photoErrors, setPhotoErrors] = useState<string[]>([]);
  // The end of the queue of photos waiting to be prepared. They're prepared one at a time, even
  // when chosen in separate batches, because shrinking several large photos at once can crash a
  // phone's tab. Its steps never reject: preparePhoto and readPhotoDate return their failures
  // rather than throwing, and the upload, which isn't awaited, catches its own.
  const preparing = useRef<Promise<void>>(Promise.resolve());

  function showPhotoError(message: string) {
    setPhotoErrors((shown) => (shown.includes(message) ? shown : [...shown, message]));
  }

  // Adds the chosen photos that fit, in the order chosen. A placeholder uploads nothing: each
  // file is only the cue to add a grey box. Real photos get their cards at once, grey with
  // "Uploading…", and are then prepared in turn.
  function addPhotos(files: File[]) {
    const { count, message } = photosToAdd(files.length, photoCount(editor));
    setPhotoErrors(message ? [message] : []);
    const chosen = files.slice(0, count).map((file) => ({ file, clientId: crypto.randomUUID() }));
    if (photos !== "real") {
      insertPhotos(editor, chosen.map(({ clientId }) => ({ caption: "", placeholder: true, clientId })));
      return;
    }
    insertPhotos(editor, chosen.map(({ clientId }) => ({ caption: "", clientId, uploading: true })));
    for (const { file, clientId } of chosen) {
      preparing.current = preparing.current.then(() => preparePhotoCard(file, clientId));
    }
  }

  // A photo's turn: shrink it, show it on its card, read its date from the original, and start
  // its upload without waiting for it. It stops once its card is removed or the editor closes.
  async function preparePhotoCard(file: File, clientId: string) {
    if (!hasPhoto(editor, clientId)) return;
    const prepared = await preparePhoto(file);
    if (!hasPhoto(editor, clientId)) return;
    if ("error" in prepared) {
      removePhoto(editor, clientId);
      showPhotoError(prepared.error);
      return;
    }
    // The prepared photo, not the original, so ten previews stay light: it's usually shrunk to
    // at most 1600 pixels wide.
    setPhotoAttrs(editor, clientId, { preview: URL.createObjectURL(prepared.photo) });
    // Read from the file as chosen; Cloudinary keeps none of its details.
    const taken = await readPhotoDate(file);
    if (hasPhoto(editor, clientId)) void uploadPhotoCard(prepared.photo, clientId, taken);
  }

  async function uploadPhotoCard(photo: Blob, clientId: string, taken: Date | null) {
    try {
      const publicId = await uploadPhoto(slug, photo);
      onPhotoDate?.(publicId, taken);
      setPhotoAttrs(editor, clientId, { publicId, uploading: false, error: null });
    } catch (err) {
      setPhotoAttrs(editor, clientId, {
        uploading: false,
        error: err instanceof Error ? err.message : "The photo didn't upload. Please try again.",
      });
    }
  }
  const [link, setLink] = useState<string | null>(null);
  const [linkError, setLinkError] = useState("");

  function openLink() {
    setLinkError("");
    setLink(link === null ? (editor.getAttributes("link").href ?? "") : null);
  }

  // An address with no scheme gets https://, or mailto: if it looks like an email address.
  function applyLink() {
    const typed = (link ?? "").trim();
    if (!typed) return removeLink();
    const href = HAS_SCHEME.test(typed) ? typed : EMAIL.test(typed) ? `mailto:${typed}` : `https://${typed}`;
    if (!allowedHref(href)) {
      setLinkError("That address can't be a link. Use one starting with https://, http://, or mailto:.");
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    // With nothing selected, the address itself becomes the link's text.
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
    setLink(null);
  }

  function removeLink() {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLink(null);
  }

  // The field sits inside the post form, so Enter applies the link instead of posting.
  function onLinkKey(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      applyLink();
    } else if (e.key === "Escape") {
      setLink(null);
      editor.commands.focus();
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Formatting">
        <Tool label="Bold" pressed={active.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
          <BoldIcon />
        </Tool>
        <Tool label="Italic" pressed={active.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <ItalicIcon />
        </Tool>
        <Tool label="Strikethrough" pressed={active.strike} onClick={() => editor.chain().focus().toggleStrike().run()}>
          <StrikethroughIcon />
        </Tool>
        <Tool label="Link" pressed={active.link} expanded={link !== null} onClick={openLink}>
          <LinkIcon />
        </Tool>
        <Tool
          label="Bulleted list"
          pressed={active.bulletList}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <ListIcon />
        </Tool>
        <Tool
          label="Numbered list"
          pressed={active.orderedList}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrderedIcon />
        </Tool>
        <Tool label="Quote" pressed={active.blockquote} onClick={() => toggleQuote(editor)}>
          <TextQuoteIcon />
        </Tool>
        {photos !== "off" && (
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-3 [&_svg:not([class*='size-'])]:size-5"
              disabled={active.photos >= MAX_PHOTOS}
              onClick={() => picker.current?.click()}
            >
              <ImagePlusIcon />
              {active.photos >= MAX_PHOTOS ? `${MAX_PHOTOS} photos is the most` : "Add photos"}
            </Button>
            <input
              ref={picker}
              type="file"
              accept="image/*,.heic,.heif"
              multiple
              hidden
              onChange={(e) => {
                addPhotos(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>
      {photoErrors.map((message) => (
        <p key={message} className="text-sm text-destructive" role="alert">
          {message}
        </p>
      ))}
      {link !== null && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="h-11 min-w-0 flex-1 basis-56"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={onLinkKey}
              placeholder="https://example.com"
              aria-label="Link address"
              aria-invalid={linkError ? true : undefined}
              autoFocus
            />
            <Button type="button" className="h-11" onClick={applyLink}>
              Apply
            </Button>
            {active.link && (
              <Button type="button" variant="outline" className="h-11" onClick={removeLink}>
                Remove link
              </Button>
            )}
          </div>
          {linkError && (
            <p className="text-sm text-destructive" role="alert">
              {linkError}
            </p>
          )}
        </div>
      )}
    </>
  );
}

function Tool(props: {
  label: string;
  pressed: boolean;
  expanded?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="size-11 aria-pressed:bg-muted aria-pressed:text-foreground [&_svg:not([class*='size-'])]:size-5"
      aria-label={props.label}
      aria-pressed={props.pressed}
      aria-expanded={props.expanded}
      onClick={props.onClick}
    >
      {props.children}
    </Button>
  );
}

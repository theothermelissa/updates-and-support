import { Fragment, useState, type ReactNode } from "react";
import { PhotoCarousel, type CarouselPhoto } from "./components/carousel.js";
import { allowedHref } from "./lib/links.js";

// Shared by the renderer and the editor, so an update looks the same while it's written.
// Paragraphs are a line apart, so a blank line in an older update looks as it always has.
export const DOC_CLASSES =
  "space-y-[1lh] break-words whitespace-pre-wrap [&_li]:mt-1 [&_li>*+*]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_s]:line-through [&_ul]:list-disc [&_ul]:pl-6 [&_blockquote]:border-l-4 [&_blockquote]:border-foreground/20 [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_blockquote>*+*]:mt-[1lh]";

// Deep enough for any document the server accepts.
const MAX_DEPTH = 20;

type Obj = Record<string, unknown>;

// Draws an update's document with React elements only: text is always a text child, never
// HTML. Anything unexpected is skipped rather than thrown, so one bad update can't break
// the feed, and a link the server should have refused is drawn as plain text.
// trailing, such as a request's count, ends the last paragraph, or follows a final list,
// quote, or photo in a paragraph of its own. Empty paragraphs at the end, which the editor
// leaves after a list, are dropped first so it doesn't land on a blank line.
export function RichText({ doc, className, trailing }: { doc: unknown; className?: string; trailing?: ReactNode }) {
  let content: ReactNode;
  let last: unknown;
  try {
    let blocks: unknown[] = isObj(doc) && Array.isArray(doc.content) ? doc.content : [];
    if (trailing !== undefined) blocks = blocks.slice(0, blocks.findLastIndex((b) => !isEmptyParagraph(b)) + 1);
    const total = blocks.filter(isPhoto).length;
    const drawn = topLevel(blocks, { n: 0, total }, trailing);
    content = drawn.content;
    last = drawn.last;
  } catch {
    content = null;
  }
  const ownLine = trailing !== undefined && !(isObj(last) && last.type === "paragraph");
  return (
    <div className={`${DOC_CLASSES} ${className ?? ""}`}>
      {content}
      {/* Pulled up into the paragraph gap, so it sits just under the list or quote it follows. */}
      {ownLine && <p className="mt-[calc(0.25rem-1lh)]">{trailing}</p>}
    </div>
  );
}

type Photos = { n: number; total: number };

function isEmptyParagraph(block: unknown): boolean {
  return isObj(block) && block.type === "paragraph" && !(Array.isArray(block.content) && block.content.length > 0);
}

// A paragraph with no text but spaces and line breaks, which draws as an empty line.
function isBlankParagraph(block: unknown): boolean {
  if (!isObj(block) || block.type !== "paragraph") return false;
  const content: unknown[] = Array.isArray(block.content) ? block.content : [];
  return content.every((c) => isObj(c) && (c.type === "hardBreak" || (c.type === "text" && typeof c.text === "string" && !c.text.trim())));
}

function isPhoto(block: unknown): block is Obj {
  return isObj(block) && block.type === "photo";
}

// The document's own blocks. Only here, photos in a row draw together: a run starts at a photo
// and continues through photos and blank paragraphs, which aren't drawn, so neither is the empty
// line the editor leaves under photos. A run of two or more photos is one carousel; a lone photo
// is a figure. last is the first block of whatever was drawn last, so a document that ends in
// photos and blank lines ends in a photo, and trailing gets a line of its own.
function topLevel(blocks: unknown[], photos: Photos, trailing: ReactNode): { content: ReactNode[]; last: unknown } {
  const content: ReactNode[] = [];
  let last: unknown;
  for (let i = 0; i < blocks.length; ) {
    const block = blocks[i];
    last = block;
    if (!isPhoto(block)) {
      content.push(isObj(block) ? node(block, i, 1, photos, i === blocks.length - 1 ? trailing : undefined) : null);
      i++;
      continue;
    }
    const run = [block];
    let end = i + 1;
    for (; end < blocks.length && (isPhoto(blocks[end]) || isBlankParagraph(blocks[end])); end++) {
      const next = blocks[end];
      if (isPhoto(next)) run.push(next);
    }
    content.push(run.length > 1 ? <PhotoCarousel key={i} photos={run.map((p) => photoParts(p, photos))} /> : node(block, i, 1, photos));
    i = end;
  }
  return { content, last };
}

function children(parent: Obj, depth: number, photos: Photos): ReactNode {
  if (!Array.isArray(parent.content) || depth > MAX_DEPTH) return null;
  return parent.content.map((child, i) => (isObj(child) ? node(child, i, depth + 1, photos) : null));
}

function node(n: Obj, key: number, depth: number, photos: Photos, trailing?: ReactNode): ReactNode {
  switch (n.type) {
    case "paragraph": {
      const inner = children(n, depth, photos);
      const empty = !(Array.isArray(n.content) && n.content.length > 0);
      return (
        <p key={key}>
          {empty && trailing === undefined ? <br /> : inner}
          {trailing}
        </p>
      );
    }
    case "bulletList":
      return <ul key={key}>{children(n, depth, photos)}</ul>;
    case "orderedList": {
      const start = isObj(n.attrs) && Number.isInteger(n.attrs.start) ? (n.attrs.start as number) : undefined;
      return (
        <ol key={key} start={start}>
          {children(n, depth, photos)}
        </ol>
      );
    }
    case "blockquote":
      return <blockquote key={key}>{children(n, depth, photos)}</blockquote>;
    case "listItem":
      return <li key={key}>{children(n, depth, photos)}</li>;
    case "hardBreak":
      return <br key={key} />;
    case "photo": {
      const { url, caption, alt } = photoParts(n, photos);
      return (
        <figure key={key} className="space-y-2 whitespace-normal">
          {url ? (
            <FeedPhoto url={url} alt={alt} />
          ) : (
            <div className="aspect-[4/3] w-full rounded-lg bg-muted" role="img" aria-label="Placeholder photo" />
          )}
          {caption && <figcaption className="text-sm text-muted-foreground">{caption}</figcaption>}
        </figure>
      );
    }
    case "text":
      return typeof n.text === "string" ? <Fragment key={key}>{marked(n.text, n.marks)}</Fragment> : null;
    default:
      return null;
  }
}

// A photo's url, only when it's https (anything else draws as a placeholder), its caption, and
// its alt text, which numbers it among all the update's photos, placeholders included.
function photoParts(n: Obj, photos: Photos): CarouselPhoto {
  const attrs: Obj = isObj(n.attrs) ? n.attrs : {};
  return {
    url: httpsUrl(attrs.url),
    caption: typeof attrs.caption === "string" ? attrs.caption : "",
    alt: `Photo ${++photos.n} of ${photos.total}`,
  };
}

// Grey until the image has loaded, then the photo at the full width of the feed.
function FeedPhoto({ url, alt }: { url: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={loaded ? "" : "aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted"}>
      <img
        src={url}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        className={loaded ? "w-full rounded-lg" : "h-full w-full object-contain opacity-0"}
      />
    </div>
  );
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("https://")) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

function marked(text: string, marks: unknown): ReactNode {
  let out: ReactNode = text;
  if (!Array.isArray(marks)) return out;
  for (const m of marks) {
    if (!isObj(m)) continue;
    if (m.type === "bold") out = <strong>{out}</strong>;
    else if (m.type === "italic") out = <em>{out}</em>;
    else if (m.type === "strike") out = <s>{out}</s>;
    else if (m.type === "link" && isObj(m.attrs) && allowedHref(m.attrs.href)) {
      out = (
        <a href={m.attrs.href} target="_blank" rel="noopener noreferrer">
          {out}
        </a>
      );
    }
  }
  return out;
}

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

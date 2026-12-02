import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { RichText } from "./richText.js";

const render = (doc: unknown) => renderToStaticMarkup(<RichText doc={doc} />).replace(/^<div[^>]*>|<\/div>$/g, "");
const text = (t: string, marks?: unknown[]) => ({ type: "text", text: t, marks });
const doc = (...content: unknown[]) => ({ type: "doc", content });

it("draws each node and mark", () => {
  expect(
    render(
      doc(
        { type: "paragraph", content: [text("b", [{ type: "bold" }]), text("i", [{ type: "italic" }]), text("s", [{ type: "strike" }]), { type: "hardBreak" }, text("x")] },
        { type: "paragraph" },
        { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("one")] }] }] },
        { type: "orderedList", attrs: { start: 3, type: null }, content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("three")] }] }] },
      ),
    ),
  ).toBe("<p><strong>b</strong><em>i</em><s>s</s><br/>x</p><p><br/></p><ul><li><p>one</p></li></ul><ol start=\"3\"><li><p>three</p></li></ol>");
});

it("opens links in a new tab without a referrer", () => {
  expect(render(doc({ type: "paragraph", content: [text("site", [{ type: "link", attrs: { href: "https://example.com/?a=1&b=2" } }])] }))).toBe(
    '<p><a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">site</a></p>',
  );
});

it("escapes text and never draws a refused link or unknown node", () => {
  expect(
    render(
      doc(
        { type: "paragraph", content: [text("<script>alert(1)</script>"), text("x", [{ type: "link", attrs: { href: "javascript:alert(1)" } }])] },
        { type: "heading", content: [text("unknown")] },
        { type: "paragraph", attrs: { style: "color:red" }, content: [text("y", [{ type: "textStyle", attrs: { color: "red" } }])] },
      ),
    ),
  ).toBe("<p>&lt;script&gt;alert(1)&lt;/script&gt;x</p><p>y</p>");
});

it("draws nothing for a malformed document, rather than failing", () => {
  for (const bad of [null, "text", 5, { type: "doc", content: "x" }, doc(null, 5, { type: "paragraph", content: [null, { type: "text", text: 5 }] })]) {
    expect(() => render(bad)).not.toThrow();
  }
  expect(render(doc(null, { type: "paragraph", content: [{ type: "text" }] }))).toBe("<p></p>");
});

it("draws a real photo full width, in a grey box until it loads", () => {
  const url = "https://res.cloudinary.com/demo/image/authenticated/s--abcdefgh--/c_limit,w_1600/f_auto/q_auto/families/x/abc";
  const html = render(
    doc(
      { type: "photo", attrs: { caption: "At the <park>", publicId: "families/x/abc", url } },
      { type: "paragraph", content: [text("Between")] },
      { type: "photo", attrs: { caption: "", publicId: "families/x/def", url: null } },
      { type: "paragraph", content: [text("And")] },
      { type: "photo", attrs: { caption: "", url: "javascript:alert(1)" } },
    ),
  );
  expect(html).not.toContain("carousel");
  expect(html).toContain(`src="${url}"`);
  expect(html).toContain('alt="Photo 1 of 3"');
  expect(html).toContain('loading="lazy"');
  expect(html).toContain('referrerPolicy="no-referrer"');
  expect(html).toContain("aspect-[4/3]");
  expect(html).toContain("w-full");
  expect(html).toContain("At the &lt;park&gt;");
  expect(html).not.toContain("families/x/def");
  expect(html).not.toContain("javascript:");
});

const placeholderBox = '<div class="aspect-[4/3] w-full rounded-lg bg-muted" role="img" aria-label="Placeholder photo"></div>';

it("draws a placeholder photo as a grey box, with its caption beneath when it has one", () => {
  expect(render(doc({ type: "photo", attrs: { caption: "At the <park>", placeholder: true } }))).toBe(
    `<figure class="space-y-2 whitespace-normal">${placeholderBox}<figcaption class="text-sm text-muted-foreground">At the &lt;park&gt;</figcaption></figure>`,
  );
  expect(render(doc({ type: "photo", attrs: { caption: "", placeholder: true } }))).toBe(
    `<figure class="space-y-2 whitespace-normal">${placeholderBox}</figure>`,
  );
});

it("draws photos in a row as one carousel, skipping blank paragraphs between and after them", () => {
  const one = "https://res.cloudinary.com/demo/image/authenticated/s--aaaaaaaa--/families/x/one";
  const two = "https://res.cloudinary.com/demo/image/authenticated/s--bbbbbbbb--/families/x/two";
  const html = render(
    doc(
      { type: "photo", attrs: { caption: "", publicId: "families/x/one", url: one } },
      { type: "paragraph" },
      { type: "photo", attrs: { caption: "", publicId: "families/x/two", url: two } },
      { type: "paragraph", content: [{ type: "hardBreak" }] },
      { type: "photo", attrs: { caption: "", url: "javascript:alert(1)" } },
      { type: "photo", attrs: { caption: "", publicId: "families/x/three", url: null } },
      { type: "photo", attrs: { caption: "", placeholder: true } },
      { type: "paragraph" },
    ),
  );
  expect(html.match(/aria-roledescription="carousel"/g)).toHaveLength(1);
  const first = html.indexOf('alt="Photo 1 of 5"');
  expect(first).toBeGreaterThan(-1);
  expect(html.indexOf('alt="Photo 2 of 5"')).toBeGreaterThan(first);
  expect(html).toContain(`src="${one}"`);
  expect(html).toContain(`src="${two}"`);
  expect(html.match(/aria-label="Placeholder photo"/g)).toHaveLength(3);
  expect(html).not.toContain("javascript:");
  // No paragraph, not even a blank line. The arrows' icons hold <path>s, so match the tag exactly.
  expect(html).not.toMatch(/<p[\s>]/);
});

it("keeps photos with text between them apart, numbering photos across the update", () => {
  const photo = (id: string) => ({ type: "photo", attrs: { caption: "", publicId: `families/x/${id}`, url: `https://res.cloudinary.com/demo/${id}` } });
  const html = render(
    doc(
      photo("a"),
      photo("b"),
      { type: "paragraph", content: [text("Between")] },
      photo("c"),
      { type: "paragraph", content: [text("And")] },
      photo("d"),
      photo("e"),
    ),
  );
  const [before, middle, after, ...rest] = html.split(/<p>Between<\/p>|<p>And<\/p>/);
  expect(rest).toEqual([]);
  expect(before.match(/aria-roledescription="carousel"/g)).toHaveLength(1);
  expect(middle).toMatch(/^<figure class="space-y-2 whitespace-normal">/);
  expect(middle).not.toContain("carousel");
  expect(after.match(/aria-roledescription="carousel"/g)).toHaveLength(1);
  const at = [1, 2, 3, 4, 5].map((n) => html.indexOf(`alt="Photo ${n} of 5"`));
  expect(at[0]).toBeGreaterThan(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(new Set(at).size).toBe(5);
});

it("draws a lone photo as before, with no blank line for empty paragraphs after it", () => {
  expect(
    render(
      doc(
        { type: "paragraph", content: [text("Text")] },
        { type: "photo", attrs: { caption: "", placeholder: true } },
        { type: "paragraph" },
        { type: "paragraph", content: [text("  ")] },
      ),
    ),
  ).toBe(`<p>Text</p><figure class="space-y-2 whitespace-normal">${placeholderBox}</figure>`);
});

it("ends the last paragraph with trailing, or puts it on its own line after a list", () => {
  const draw = (d: unknown) => renderToStaticMarkup(<RichText doc={d} trailing={<span>(2)</span>} />).replace(/^<div[^>]*>|<\/div>$/g, "");
  const list = { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("one")] }] }] };
  expect(draw(doc({ type: "paragraph", content: [text("a")] }, { type: "paragraph", content: [text("b")] }))).toBe(
    "<p>a</p><p>b<span>(2)</span></p>",
  );
  expect(draw(doc({ type: "paragraph", content: [text("a")] }, list))).toBe(
    "<p>a</p><ul><li><p>one</p></li></ul><p class=\"mt-[calc(0.25rem-1lh)]\"><span>(2)</span></p>",
  );
});

it("drops empty paragraphs at the end before placing trailing", () => {
  const draw = (d: unknown) => renderToStaticMarkup(<RichText doc={d} trailing={<span>(2)</span>} />).replace(/^<div[^>]*>|<\/div>$/g, "");
  const list = { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("one")] }] }] };
  expect(draw(doc(list, { type: "paragraph" }, { type: "paragraph", content: [] }))).toBe(
    '<ul><li><p>one</p></li></ul><p class="mt-[calc(0.25rem-1lh)]"><span>(2)</span></p>',
  );
  expect(draw(doc({ type: "paragraph", content: [text("a")] }, { type: "paragraph" }))).toBe("<p>a<span>(2)</span></p>");
});

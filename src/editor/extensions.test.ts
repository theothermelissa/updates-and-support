// @vitest-environment jsdom
import { Editor } from "@tiptap/react";
import { afterEach, expect, it } from "vitest";
import { validDoc } from "../../server/richText.js";
import { cleanDoc, extensions } from "./extensions.js";
import { insertPhotos, photosToAdd } from "./photo.js";
import { toggleQuote } from "./quote.js";

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

// jsdom has no ClipboardEvent, and ProseMirror's paste logic only passes the event along.
const pasteEvent = () => new Event("paste") as ClipboardEvent;

// Pastes HTML into an empty editor the way a browser paste does, and returns what Post sends.
function paste(html: string) {
  editor = new Editor({ extensions, element: document.createElement("div") });
  editor.view.pasteHTML(html, pasteEvent());
  return cleanDoc(editor.getJSON());
}

// A placeholder card named by its caption.
const card = (name: string) => ({ caption: name, placeholder: true, clientId: name });

// The top level of the document in brief: a photo as its caption in brackets, any other block as
// its text, and the cursor as "|" where it sits in a top-level paragraph.
function outline(editor: Editor): string[] {
  const { $from, empty } = editor.state.selection;
  const lines: string[] = [];
  editor.state.doc.forEach((node, _pos, index) => {
    const text = node.type.name === "photo" ? `[${node.attrs.caption}]` : node.textContent;
    const cursor = empty && $from.depth === 1 && $from.index(0) === index ? $from.parentOffset : -1;
    lines.push(cursor < 0 ? text : `${text.slice(0, cursor)}|${text.slice(cursor)}`);
  });
  return lines;
}

it("keeps only allowed formatting from pasted HTML, and the server accepts the result", () => {
  const sent = paste(`
    <h1 style="color:red">Big news</h1>
    <p><span style="font-family:Comic Sans;color:blue">Colored</span> <b>bold</b> <i>italic</i> <u>under</u> <s>struck</s> <code>code</code></p>
    <blockquote>Quoted</blockquote>
    <table><tr><td>Cell</td></tr></table>
    <p>Image <img src="https://tracker.example/pixel.gif"> here</p>
    <script>alert("script")</script>
    <p><a href="javascript:alert(1)">Bad link</a> <a href="ftp://example.com/x">FTP link</a> <a href="https://example.com/ok" title="t" class="c" style="x">Good link</a></p>
    <hr>
    <pre>Preformatted</pre>
  `);
  const json = JSON.stringify(sent);
  for (const word of ["Big news", "Colored", "bold", "italic", "under", "struck", "code", "Quoted", "Cell", "Bad link", "FTP link", "Good link", "Preformatted"]) {
    expect(json).toContain(word);
  }
  for (const bad of ["heading", "table", "image", "tracker", "script", "javascript", "ftp:", "color", "font", "codeBlock", "horizontalRule", "underline"]) {
    expect(json).not.toContain(bad);
  }
  expect(json).toContain('"type":"strike"');
  expect(json).toContain('{"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"text","text":"Quoted"}]}]}');
  const checked = validDoc(sent);
  expect(JSON.stringify(checked)).toContain('{"type":"link","attrs":{"href":"https://example.com/ok"}}');
});

it("keeps a lettered list from Google Docs as a numbered list the server accepts", () => {
  const sent = paste(`
    <meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1">
    <ol style="margin-top:0;margin-bottom:0;" start="0">
      <li dir="ltr" style="list-style-type:lower-alpha;font-size:11pt;"><p dir="ltr"><span style="font-weight:700;">First</span></p></li>
      <li dir="ltr" style="list-style-type:lower-alpha;"><p dir="ltr"><span>Second</span></p>
        <ul><li style="list-style-type:disc;"><p><span>Nested</span></p></li></ul></li>
    </ol></b>
  `);
  const checked = validDoc(sent);
  const list = checked.content.find((b) => b.type === "orderedList");
  expect(list).toMatchObject({ attrs: { start: 1, type: null } });
  expect(JSON.stringify(checked)).toContain("Nested");
});

it("links typed and pasted web addresses, but not other schemes", () => {
  editor = new Editor({ extensions, element: document.createElement("div") });
  editor.view.pasteText("See www.example.com and ftp://example.com/file and file:///etc/passwd", pasteEvent());
  const checked = validDoc(cleanDoc(editor.getJSON()));
  const hrefs = JSON.stringify(checked).match(/"href":"[^"]+"/g);
  // Tiptap's paste rule ignores defaultProtocol, so a pasted "www." address gets http://.
  expect(hrefs).toEqual(['"href":"http://www.example.com"']);
});

it("doesn't turn selected text into a link to another scheme when an address is pasted over it", () => {
  editor = new Editor({ extensions, element: document.createElement("div"), content: "<p>word</p>" });
  editor.commands.setTextSelection({ from: 1, to: 5 });
  editor.view.pasteText("ftp://example.com/x", pasteEvent());
  expect(JSON.stringify(editor.getJSON())).not.toContain('"type":"link"');

  editor.commands.setContent("<p>word</p>");
  editor.commands.setTextSelection({ from: 1, to: 5 });
  editor.view.pasteText("https://example.com/x", pasteEvent());
  expect(JSON.stringify(editor.getJSON())).toContain('"href":"https://example.com/x"');
});

it("never creates a photo from pasted HTML", () => {
  const sent = paste('<figure data-photo=""><img src="https://example.com/a.jpg"><figcaption>Cap</figcaption></figure><p>Text</p>');
  expect(JSON.stringify(sent)).not.toContain('"photo"');
  expect(JSON.stringify(sent)).toContain("Text");
});

it("adds photos only at the top level, in a form the server accepts with placeholders on", () => {
  editor = new Editor({ extensions, element: document.createElement("div"), content: "<ul><li><p>Item</p></li></ul>" });
  editor.commands.setTextSelection(3);
  insertPhotos(editor, [{ caption: "", placeholder: true, clientId: "a" }]);
  const json = editor.getJSON();
  expect(json.content?.map((n) => n.type)).toContain("photo");
  expect(JSON.stringify(json.content?.find((n) => n.type === "bulletList"))).not.toContain("photo");
  expect(() => validDoc(cleanDoc(json), { placeholders: true })).not.toThrow();
});

it("adds each new photo after the photos already there, never replacing one", () => {
  editor = new Editor({ extensions, element: document.createElement("div") });
  insertPhotos(editor, [card("A")]);
  insertPhotos(editor, [card("B")]);
  expect(outline(editor)).toEqual(["[A]", "[B]", "|"]);

  // Clicking a card's photo selects it.
  editor.commands.setNodeSelection(0);
  insertPhotos(editor, [card("C")]);
  expect(outline(editor)).toEqual(["[A]", "[C]", "|", "[B]", ""]);

  editor.commands.setContent("<p>Hello world</p>");
  editor.commands.setTextSelection({ from: 1, to: 6 });
  insertPhotos(editor, [card("D")]);
  expect(outline(editor)).toEqual(["Hello", "[D]", "|", " world"]);
});

it("adds several photos together in order, with the cursor in an empty paragraph below them", () => {
  editor = new Editor({ extensions, element: document.createElement("div"), content: "<p>Before</p><p>After</p>" });
  editor.commands.setTextSelection(7);
  insertPhotos(editor, [card("A"), card("B"), card("C")]);
  expect(outline(editor)).toEqual(["Before", "[A]", "[B]", "[C]", "|", "After"]);

  insertPhotos(editor, [card("D")]);
  expect(outline(editor)).toEqual(["Before", "[A]", "[B]", "[C]", "[D]", "|", "After"]);
  editor.commands.insertContent("Typed");
  expect(outline(editor)).toEqual(["Before", "[A]", "[B]", "[C]", "[D]", "Typed|", "After"]);
});

it("adds only the chosen photos that fit under 10, and says how many weren't", () => {
  expect(photosToAdd(3, 8)).toEqual({ count: 2, message: "An update can have up to 10 photos, so the last one you chose wasn't added." });
  expect(photosToAdd(4, 8)).toEqual({ count: 2, message: "An update can have up to 10 photos, so the last 2 you chose weren't added." });
  expect(photosToAdd(10, 0)).toEqual({ count: 10, message: null });
  expect(photosToAdd(1, 9)).toEqual({ count: 1, message: null });
});

it("sends a link the server would refuse as plain text", () => {
  const sent = cleanDoc({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "bold" }] }] }],
  });
  expect(validDoc(sent)).toEqual({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "bold" }] }] }],
  });
});

it("quotes only the line the cursor is on, splitting it out of a paragraph with line breaks", () => {
  editor = new Editor({ extensions, element: document.createElement("div"), content: "<p>one<br>two<br>three</p>" });
  // Inside "two": the document starts at 0, the paragraph's text at 1, "one" and the break fill 1–4.
  editor.commands.setTextSelection(6);
  toggleQuote(editor);
  const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
  expect(editor.getJSON().content).toEqual([p("one"), { type: "blockquote", content: [p("two")] }, p("three")]);
  toggleQuote(editor);
  expect(editor.getJSON().content).toEqual([p("one"), p("two"), p("three")]);

  editor.commands.setContent("<p>alone</p>");
  editor.commands.setTextSelection(2);
  toggleQuote(editor);
  // Tiptap keeps an empty paragraph after a quote at the end, so there's somewhere to type.
  expect(editor.getJSON().content).toEqual([{ type: "blockquote", content: [p("alone")] }, { type: "paragraph" }]);
});

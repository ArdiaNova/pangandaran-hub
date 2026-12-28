// Gives the page scripts a stand-in document that knows only the ids in index.html.
import { readFile } from "node:fs/promises";
import { StubDocument } from "./stub_document.mjs";
import "./site_harness.mjs";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
export const BASE = "http://localhost:8081";
globalThis.document = StubDocument.fromHtml(html, `${BASE}/`);
export const PAGE_HTML = html;

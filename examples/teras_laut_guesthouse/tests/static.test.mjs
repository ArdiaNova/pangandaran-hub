import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const html=await readFile(new URL("../index.html",import.meta.url),"utf8"); const css=await readFile(new URL("../styles.css",import.meta.url),"utf8"); const policies=await readFile(new URL("../policies.html",import.meta.url),"utf8");
test("page identifies fictional synthetic data and no payment",()=>{assert.match(html,/Fictional stay/); assert.match(html,/Synthetic demonstration/); assert.match(html,/No payment/); assert.match(policies,/fictional/i);});
test("page has runtime, room fallback, settings and credits",()=>{for(const id of ["rooms","assistant-status","agent-app","credits"]) assert.match(html,new RegExp(`id="${id}"`)); assert.match(html,/data-ns-slot="settings"/);});
test("mobile-first CSS avoids fixed page widths and adds focus",()=>{assert.match(html,/width=device-width/); assert.match(css,/overflow-x:hidden/); assert.match(css,/grid-template-columns:1fr/); assert.match(css,/:focus-visible/); assert.doesNotMatch(css,/(?<!-)width:\s*[4-9]\d{2}px/);});

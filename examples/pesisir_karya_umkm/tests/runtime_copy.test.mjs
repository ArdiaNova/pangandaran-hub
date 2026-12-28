import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
const HERE = fileURLToPath(new URL(".", import.meta.url));
const COPY = join(HERE, "..", "runtime");
const SOURCE = join(HERE, "..", "..", "..", "skills", "agentify-website", "runtime");
async function files(dir, base = dir) { const out=[]; for(const e of await readdir(dir,{withFileTypes:true})){const full=join(dir,e.name); if(e.isDirectory()) out.push(...await files(full,base)); else out.push(full.slice(base.length+1));} return out.sort(); }
test("runtime is byte-identical to the skill copy", async()=>{const a=await files(SOURCE),b=await files(COPY); assert.deepEqual(b,a); for(const f of a) assert.ok((await readFile(join(SOURCE,f))).equals(await readFile(join(COPY,f))),f);});

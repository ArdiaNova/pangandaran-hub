import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { assertValid, readJson } from "./validate.mjs";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const schemaFor = (file) => {
  const name = file.replace(/\.json$/, "");
  if (["banana-chips", "coconut-cookies", "woven-pouch", "spiced-fish", "peanut-brittle", "shell-frame"].includes(name)) return "product";
  return name;
};
let count = 0;
for (const group of await readdir(join(ROOT, "examples"))) {
  for (const file of await readdir(join(ROOT, "examples", group))) {
    if (!file.endsWith(".json")) continue;
    const kind = schemaFor(file);
    const [schema, data] = await Promise.all([
      readJson(join(ROOT, "schemas", `${kind}.schema.json`)),
      readJson(join(ROOT, "examples", group, file)),
    ]);
    assertValid(schema, data);
    count += 1;
  }
}
console.log(`PASS: ${count} example files`);

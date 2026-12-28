// The hub's own address must be the exact caller origin all three businesses accept.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { HUB_ORIGIN } from "../js/peers.js";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
test("every business accepts exactly the hub origin", () => {
  for (const file of ["teras_laut_guesthouse/bridge/bridge-actions.js", "samudra_pangandaran_tours/bridge/bridge-actions.js", "pesisir_karya_umkm/bridge/bridge-actions.js", "pesisir_karya_umkm/bridge/reservation-window.js"]) {
    const callers = JSON.parse(read(file).match(/CALLERS = (\[[^\]]*\])/)[1]);
    assert.deepEqual(callers, [HUB_ORIGIN], file);
  }
});

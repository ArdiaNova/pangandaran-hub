import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fc from "fast-check";
import { addDays } from "../js/date.js";
import { checkRoom, quoteRoom, quoteStay } from "../js/stay.js";
const rooms = JSON.parse(await readFile(new URL("../data/rooms.json", import.meta.url), "utf8")).rooms;
const TODAY = "2027-01-01";

test("quote arithmetic is nights times rooms times nightly price", () => {
  fc.assert(fc.property(fc.constantFrom(...rooms), fc.integer({min:1,max:8}), fc.integer({min:1,max:14}), (room,party,nights)=>{
    const checkIn=addDays(TODAY,2), checkOut=addDays(checkIn,nights);
    const quote=quoteRoom({room,checkIn,checkOut,partySize:party,today:TODAY});
    if(quote.available) assert.equal(quote.totalIdr, quote.nights*quote.roomQty*quote.nightlyIdr);
  }),{numRuns:200});
});

test("an available quote fits room capacity and published quantity", () => {
  fc.assert(fc.property(fc.constantFrom(...rooms), fc.integer({min:1,max:20}), (room,party)=>{
    const result=checkRoom({room,checkIn:addDays(TODAY,2),checkOut:addDays(TODAY,4),partySize:party,today:TODAY});
    if(result.available){assert.ok(result.roomQty*room.capacity>=party); assert.ok(result.roomQty<=room.quantity);}
  }),{numRuns:200});
});

test("missing date and accessibility constraints fail with a reason", () => {
  const room=rooms[0];
  assert.equal(checkRoom({room,checkIn:addDays(TODAY,8),checkOut:addDays(TODAY,9),partySize:2,today:TODAY}).available,false);
  const access=checkRoom({room,checkIn:addDays(TODAY,2),checkOut:addDays(TODAY,4),partySize:2,accessibilityNeeds:["roll-in shower"],today:TODAY});
  assert.equal(access.available,false); assert.match(access.reason,/not confirmed/);
});

test("fixed demo recommends one family room for Rp 850,000", () => {
  const result=quoteStay({rooms,checkIn:addDays(TODAY,2),checkOut:addDays(TODAY,4),partySize:4,budgetIdr:900000,today:TODAY});
  assert.equal(result.recommended.roomId,"family-courtyard");
  assert.equal(result.recommended.roomQty,1);
  assert.equal(result.recommended.totalIdr,850000);
  assert.equal(result.recommended.overBudgetIdr,0);
});

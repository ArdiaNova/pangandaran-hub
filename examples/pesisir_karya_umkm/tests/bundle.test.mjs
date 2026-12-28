import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fc from "fast-check";
import { productEligibility, recommendBundle } from "../js/bundle.js";
const products=JSON.parse(await readFile(new URL("../data/products.json",import.meta.url),"utf8")).products;
const pickups=JSON.parse(await readFile(new URL("../data/pickups.json",import.meta.url),"utf8")).pickups;
const itinerary=[{spotId:"cagar-alam",start:"13:30",end:"15:30",day:1},{spotId:"pantai-barat",start:"17:18",end:"18:18",day:1}];

test("fixed constraints produce Rp 245,000 bundle at final Pantai Barat stop",()=>{
 const result=recommendBundle({products,pickups,itinerary,relativeDay:2,giftBudgetIdr:300000,excludedIngredients:["peanut"],listedAllergenPreferences:["peanut"],minShelfLifeDays:7,avoidFragile:true});
 assert.equal(result.bundle.totalIdr,245000); assert.equal(result.bundle.pickup.pickupId,"pantai-barat-coop-counter"); assert.equal(result.bundle.pickup.nearSpotId,"pantai-barat"); assert.equal(result.bundle.pickup.start,"18:18"); assert.equal(result.bundle.pickup.end,"18:28");
 assert.deepEqual(result.bundle.items.map(x=>[x.productId,x.qty]),[["banana-chips",1],["coconut-cookies",2],["woven-pouch",1]]);
 assert.ok(result.excluded.some(x=>x.productId==="peanut-brittle")); assert.match(result.warning,/not proof/);
});

test("every selected line obeys stock and total stays inside arbitrary budget",()=>{
 fc.assert(fc.property(fc.integer({min:0,max:500000}),(budget)=>{
  const result=recommendBundle({products,pickups,itinerary,relativeDay:2,giftBudgetIdr:budget,excludedIngredients:["peanut"],listedAllergenPreferences:["peanut"],minShelfLifeDays:7,avoidFragile:true});
  if(!result.bundle)return;
  assert.ok(result.bundle.totalIdr<=budget);
  for(const item of result.bundle.items)assert.ok(item.qty<=products.find(p=>p.id===item.productId).stock);
 }),{numRuns:100});
});

test("product filter enforces stock, ingredients, allergen list, shelf life and fragility",()=>{
 const c={excludedIngredients:["peanut"],listedAllergenPreferences:["fish"],minShelfLifeDays:25,avoidFragile:true};
 assert.equal(productEligibility(products.find(p=>p.id==="spiced-fish"),c).eligible,false);
 assert.equal(productEligibility(products.find(p=>p.id==="peanut-brittle"),c).eligible,false);
 assert.equal(productEligibility(products.find(p=>p.id==="coconut-cookies"),c).eligible,false);
 assert.equal(productEligibility(products.find(p=>p.id==="shell-frame"),c).eligible,false);
 assert.equal(productEligibility(products.find(p=>p.id==="banana-chips"),c).eligible,true);
});

test("no open route pickup returns no bundle rather than ignoring route",()=>{
 const result=recommendBundle({products,pickups,itinerary:[{spotId:"batu-karas",start:"20:00",end:"21:00",day:1}],relativeDay:2,giftBudgetIdr:300000,excludedIngredients:["peanut"],listedAllergenPreferences:[],minShelfLifeDays:7,avoidFragile:true});
 assert.equal(result.bundle,null); assert.ok(result.unmet.length);
});

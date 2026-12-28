function norm(value) { return String(value).trim().toLowerCase(); }
function minutes(time) { const match=/^(\d{2}):(\d{2})$/.exec(time); if(!match) throw new RangeError(`Bad time: ${time}`); return Number(match[1])*60+Number(match[2]); }
function timeText(value) { return `${String(Math.floor(value/60)).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`; }

export function productEligibility(product, constraints) {
  if (product.stock < 1) return { eligible:false, reason:"out of synthetic stock" };
  const excluded=new Set((constraints.excludedIngredients??[]).map(norm));
  const allergens=new Set((constraints.listedAllergenPreferences??[]).map(norm));
  if (product.ingredients.some((x)=>excluded.has(norm(x)))) return { eligible:false, reason:"contains an excluded listed ingredient" };
  if (product.listedAllergens.some((x)=>allergens.has(norm(x)))) return { eligible:false, reason:"matches an excluded listed allergen" };
  if (product.shelfLifeDays!==null && product.shelfLifeDays<constraints.minShelfLifeDays) return { eligible:false, reason:"shelf life is below the requested minimum" };
  if (constraints.avoidFragile && product.fragile) return { eligible:false, reason:"marked fragile" };
  return { eligible:true, reason:null };
}

export function findRoutePickup({ pickups, itinerary, pickupIds, relativeDay }) {
  const allowed=new Set(pickupIds);
  const candidates=[];
  for(const pickup of pickups){
    if(!allowed.has(pickup.id) || !pickup.availableRelativeDays.includes(relativeDay)) continue;
    for(const stop of itinerary){
      if(!pickup.nearSpotIds.includes(stop.spotId)) continue;
      const start=Math.max(minutes(stop.end),minutes(pickup.opens));
      const end=start+pickup.pickupDurationMin;
      if(end<=minutes(pickup.closes)) candidates.push({pickupId:pickup.id,pickupName:pickup.name,nearSpotId:stop.spotId,day:stop.day??1,start:timeText(start),end:timeText(end)});
    }
  }
  return candidates.sort((a,b)=>b.day-a.day || minutes(b.start)-minutes(a.start) || a.pickupId.localeCompare(b.pickupId))[0]??null;
}

function combinations(products, index=0, current=[], output=[]){
  if(index===products.length){output.push([...current]); return output;}
  const product=products[index];
  for(let qty=0;qty<=Math.min(product.stock,3);qty++){current.push({product,qty}); combinations(products,index+1,current,output); current.pop();}
  return output;
}

export function recommendBundle({ products, pickups, itinerary, relativeDay, giftBudgetIdr, excludedIngredients=[], listedAllergenPreferences=[], minShelfLifeDays=0, avoidFragile=false }) {
  if(!Number.isInteger(giftBudgetIdr)||giftBudgetIdr<0) throw new RangeError("giftBudgetIdr must be a non-negative integer");
  const constraints={excludedIngredients,listedAllergenPreferences,minShelfLifeDays,avoidFragile};
  const evaluated=products.map((product)=>({product,...productEligibility(product,constraints)}));
  const eligible=evaluated.filter((x)=>x.eligible).map((x)=>x.product);
  let best=null;
  for(const selection of combinations(eligible)){
    const items=selection.filter((x)=>x.qty>0);
    if(!items.length) continue;
    const totalIdr=items.reduce((sum,x)=>sum+x.qty*x.product.priceIdr,0);
    if(totalIdr>giftBudgetIdr) continue;
    const common=items.map((x)=>new Set(x.product.pickupLocationIds)).reduce((a,b)=>new Set([...a].filter((id)=>b.has(id))));
    const pickup=findRoutePickup({pickups,itinerary,pickupIds:[...common],relativeDay});
    if(!pickup) continue;
    const categories=new Set(items.map((x)=>x.product.category)).size;
    const producers=new Set(items.map((x)=>x.product.producer)).size;
    const score=[totalIdr,categories,producers,items.reduce((sum,x)=>sum+x.qty,0)];
    if(!best || score.some((value,i)=>value>best.score[i] && score.slice(0,i).every((v,j)=>v===best.score[j]))) {
      best={score,totalIdr,pickup,items:items.map(({product,qty})=>({productId:product.id,name:product.name,producer:product.producer,qty,unitIdr:product.priceIdr,totalIdr:qty*product.priceIdr,shelfLifeDays:product.shelfLifeDays,fragile:product.fragile}))};
    }
  }
  return {
    bundle:best?{id:"route-bundle",items:best.items,totalIdr:best.totalIdr,pickup:best.pickup}:null,
    excluded:evaluated.filter((x)=>!x.eligible).map((x)=>({productId:x.product.id,name:x.product.name,reason:x.reason})),
    unmet:best?[]:["No product bundle meets the stock, budget, product and route-pickup constraints."],
    warning:"Ingredient lists are synthetic and may be incomplete. Absence from this list is not proof that a product is allergen-safe."
  };
}

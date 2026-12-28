import { recommendBundle } from "./bundle.js";
import { DataStore } from "./data-store.js";
import { relativeDay } from "./date.js";
import { formatIdr } from "./format.js";
import { pesisirSource } from "./provenance.js";
import { OrderService } from "./order-service.js";

export let orderService=new OrderService();
export function setOrderService(service){orderService=service;}

export async function getProducts(){const [business,products,pickups]=await Promise.all([DataStore.business(),DataStore.products(),DataStore.pickups()]);return {ok:true,source:pesisirSource("products"),business,products,pickups,warning:"Ingredient lists are synthetic and may be incomplete. Absence from this list is not proof that a product is allergen-safe."};}

export async function getRecommendation(args){
 const result=recommendBundle({products:await DataStore.products(),pickups:await DataStore.pickups(),itinerary:args.itinerary,relativeDay:relativeDay(args.date),giftBudgetIdr:args.gift_budget_idr,excludedIngredients:args.excluded_ingredients??[],listedAllergenPreferences:args.listed_allergen_preferences??[],minShelfLifeDays:args.min_shelf_life_days??0,avoidFragile:args.avoid_fragile??false});
 if(result.bundle) result.bundle={...result.bundle,totalText:formatIdr(result.bundle.totalIdr)};
 return {ok:true,source:pesisirSource("bundle-recommendation"),date:args.date,partySize:args.party_size,...result};
}

export async function getQuote(args){
 const products=new Map((await DataStore.products()).map((product)=>[product.id,product]));
 const pickup=(await DataStore.pickups()).find((item)=>item.id===args.pickup_location_id);
 if(!pickup)return {ok:false,reason:`Unknown pickup location ${args.pickup_location_id}.`,field:"pickup_location_id"};
 const lines=[];
 for(const item of args.items){const product=products.get(item.product_id);if(!product)return {ok:false,reason:`Unknown product ${item.product_id}.`,field:"items"};if(item.qty>product.stock)return {ok:false,reason:`Only ${product.stock} of ${product.name} are in synthetic stock.`,field:"items"};if(!product.pickupLocationIds.includes(pickup.id))return {ok:false,reason:`${product.name} is not offered at ${pickup.name}.`,field:"items"};lines.push({productId:product.id,item:product.name,producer:product.producer,qty:item.qty,unitIdr:product.priceIdr,totalIdr:item.qty*product.priceIdr});}
 const totalIdr=lines.reduce((sum,line)=>sum+line.totalIdr,0);
 return {ok:true,source:pesisirSource("bundle-quote"),pickup:{id:pickup.id,name:pickup.name},lines,totalIdr,totalText:formatIdr(totalIdr),currency:"IDR",simulated:true};
}

/** Checks a reservation request against current stock, prices and total. Changes nothing. */
export async function prepareReservation(args){
 if(args.simulate_timeout_after_commit && !args.request_id.startsWith("demo-"))return {ok:false,reason:"The timeout harness is available only to an explicit demo request."};
 const quote=await getQuote({items:args.items.map((item)=>({product_id:item.product_id,qty:item.qty})),pickup_location_id:args.pickup_location_id});
 if(!quote.ok)return quote;
 for(const item of args.items){const current=quote.lines.find((line)=>line.productId===item.product_id);if(!current||current.unitIdr!==item.expected_unit_idr)return {ok:false,reason:`The current unit price for ${item.product_id} changed. Read a fresh quote.`};}
 if(quote.totalIdr!==args.expected_total_idr)return {ok:false,reason:`The current total is ${formatIdr(quote.totalIdr)}, not ${formatIdr(args.expected_total_idr)}. Read a fresh quote.`};
 const pickup=(await DataStore.pickups()).find((item)=>item.id===args.pickup_location_id);
 return {ok:true,quote,pickup};
}

export async function reservePickup(args,details={}){
 const prepared=await prepareReservation(args);
 if(!prepared.ok)return prepared;
 return orderService.reserve({requestId:args.request_id,idempotencyKey:args.idempotency_key,bundleId:args.bundle_id,items:args.items.map((item)=>({productId:item.product_id,qty:item.qty,expectedUnitIdr:item.expected_unit_idr})),pickupLocationId:args.pickup_location_id,pickupDate:args.pickup_date,expectedTotalIdr:args.expected_total_idr,simulateTimeoutAfterCommit:args.simulate_timeout_after_commit===true},details);
}

export async function getOrderStatus(args){return orderService.status(args.request_id);}

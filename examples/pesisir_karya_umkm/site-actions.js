import { emptySchema, quoteSchema, recommendSchema, reserveSchema, statusSchema } from "./js/action-contracts.js";
import { getOrderStatus, getProducts, getQuote, getRecommendation, reservePickup } from "./js/operations.js";
export class SiteActions{
 static READS=["get_products","recommend_bundle","quote_bundle","get_order_status"];
 static definitions(){return [
  {name:"get_products",effect:"read",description:"Read Pesisir Karya's synthetic products, stock, ingredients, listed allergens, shelf life, fragility, pickup locations, prices and provenance. Changes nothing.",inputSchema:emptySchema,execute:getProducts},
  {name:"recommend_bundle",effect:"read",description:"Use page code to filter synthetic products by stock, gift budget, excluded ingredients, listed allergens, shelf life and fragility, then find a pickup that is near and open during a revised itinerary. Changes nothing.",inputSchema:recommendSchema,execute:getRecommendation},
  {name:"quote_bundle",effect:"read",description:"Validate current synthetic stock and prices for a selected bundle and calculate its itemized IDR total. Changes nothing and makes no reservation.",inputSchema:quoteSchema,execute:getQuote},
  {name:"reserve_pickup",effect:"irreversible",description:"Create one simulated Pesisir pickup reservation after visitor confirmation. Use current product ids, prices, pickup and total from quote_bundle. Takes no payment. If its outcome is unknown, do not retry; call get_order_status with the same request id.",inputSchema:reserveSchema,execute:reservePickup},
  {name:"get_order_status",effect:"read",description:"Reconcile a simulated Pesisir reservation by request id after an unknown outcome. Changes nothing and returns the existing reference when found.",inputSchema:statusSchema,execute:getOrderStatus}
 ];}
 static registerActions(actions){for(const definition of this.definitions())actions.register(definition);}
}
export const registerActions=SiteActions.registerActions.bind(SiteActions);

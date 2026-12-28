const clone=(value)=>JSON.parse(JSON.stringify(value));
export class MemoryStorage{constructor(){this.values=new Map();}getItem(k){return this.values.has(k)?this.values.get(k):null;}setItem(k,v){this.values.set(k,String(v));}}

export class OrderStore{
  static KEY="pesisir.orders.v1";
  constructor(storage=globalThis.localStorage??new MemoryStorage()){this.storage=storage;}
  read(){try{const data=JSON.parse(this.storage.getItem(OrderStore.KEY)||'{"orders":[]}');return Array.isArray(data.orders)?data:{orders:[]};}catch{return {orders:[]};}}
  write(data){this.storage.setItem(OrderStore.KEY,JSON.stringify(data));}
  commit(request,details={},now=new Date().toISOString()){
    const data=this.read();const existing=data.orders.find((order)=>order.idempotencyKey===request.idempotencyKey);
    if(existing)return {order:clone(existing),created:false};
    const sameRequest=data.orders.find((order)=>order.requestId===request.requestId);
    if(sameRequest)throw new Error(`Request ${request.requestId} already used another idempotency key.`);
    const reference=`DEMO-PK-${String(data.orders.length+1).padStart(5,"0")}`;
    const order={requestId:request.requestId,idempotencyKey:request.idempotencyKey,reference,bundleId:request.bundleId,items:clone(request.items),pickupLocationId:request.pickupLocationId,pickupDate:request.pickupDate,totalIdr:request.expectedTotalIdr,pickupName:String(details.pickupName??"Pickup visitor").slice(0,80),createdAt:now,simulated:true};
    data.orders.push(order);this.write(data);return {order:clone(order),created:true};
  }
  byRequestId(requestId){const order=this.read().orders.find((item)=>item.requestId===requestId);return order?clone(order):null;}
  count(){return this.read().orders.length;}
}

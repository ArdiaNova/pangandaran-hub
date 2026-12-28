import { OutcomeLedger, UnknownOutcomeError } from "./outcome-ledger.js";
import { OrderStore } from "./order-store.js";

async function hash(value){const bytes=new TextEncoder().encode(value);const digest=await crypto.subtle.digest("SHA-256",bytes);return `sha256:${[...new Uint8Array(digest)].map((b)=>b.toString(16).padStart(2,"0")).join("")}`;}
function receipt(order,status,reconciledAt=null){return {requestId:order.requestId,idempotencyKeyHash:null,businessOrigin:"pesisir-karya",status,reference:order.reference,amountIdr:order.totalIdr,createdAt:order.createdAt,reconciledAt};}

export class OrderService{
  constructor({store=new OrderStore(),ledger=new OutcomeLedger()}={}){this.store=store;this.ledger=ledger;}
  async reserve(request,details={}){
    let entry=this.ledger.get(request.requestId);
    const keyHash=await hash(request.idempotencyKey);
    if(!entry){this.ledger.propose({requestId:request.requestId,idempotencyKeyHash:keyHash,action:"reserve_pickup",origin:"pesisir-karya",amountIdr:request.expectedTotalIdr});this.ledger.confirmed(request.requestId);}
    else if(entry.status==="unknown")throw new UnknownOutcomeError("Order outcome is already unknown. Do not retry the write; read its status.",request.requestId);
    else if(!["committed","reconciled"].includes(entry.status))throw new Error(`Request is ${entry.status}.`);
    const committed=this.store.commit(request,details);
    const publicReceipt=receipt(committed.order,"committed");publicReceipt.idempotencyKeyHash=keyHash;
    if(request.simulateTimeoutAfterCommit){
      if(this.ledger.get(request.requestId).status==="visitor_confirmed")this.ledger.unknown(request.requestId,"Connection lost after the simulated order may have committed.");
      throw new UnknownOutcomeError("Order response was lost after commit; outcome unknown. Do not retry the write.",request.requestId);
    }
    if(this.ledger.get(request.requestId).status==="visitor_confirmed")this.ledger.committed(request.requestId,publicReceipt);
    return {ok:true,created:committed.created,order:{reference:committed.order.reference,totalIdr:committed.order.totalIdr,pickupLocationId:committed.order.pickupLocationId,pickupDate:committed.order.pickupDate,simulated:true},receipt:publicReceipt};
  }
  async status(requestId){
    const order=this.store.byRequestId(requestId);const entry=this.ledger.get(requestId);
    if(!order)return {ok:true,found:false,requestId,status:entry?.status??"not_found"};
    const keyHash=await hash(order.idempotencyKey);const now=new Date().toISOString();const publicReceipt=receipt(order,entry?.status==="unknown"?"reconciled":"committed",entry?.status==="unknown"?now:null);publicReceipt.idempotencyKeyHash=keyHash;
    if(entry?.status==="unknown")this.ledger.reconciled(requestId,publicReceipt,now);
    return {ok:true,found:true,requestId,status:this.ledger.get(requestId)?.status??"committed",order:{reference:order.reference,totalIdr:order.totalIdr,pickupLocationId:order.pickupLocationId,pickupDate:order.pickupDate,simulated:true},receipt:publicReceipt};
  }
}

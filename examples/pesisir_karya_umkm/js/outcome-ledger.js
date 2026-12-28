const TRANSITIONS={
  proposed:new Set(["visitor_confirmed","declined"]),
  visitor_confirmed:new Set(["committed","unknown"]),
  unknown:new Set(["reconciled","declined"]),
  committed:new Set(), declined:new Set(), reconciled:new Set(),
};
const clone=(value)=>JSON.parse(JSON.stringify(value));

export class OutcomeLedger{
  constructor(){this.entries=new Map();}
  propose({requestId,idempotencyKeyHash,action,origin,amountIdr,now=new Date().toISOString()}){
    if(this.entries.has(requestId))throw new Error(`Request ${requestId} already exists.`);
    const entry={requestId,idempotencyKeyHash,action,origin,amountIdr,status:"proposed",attemptCount:0,bookingRef:null,lastError:null,receipt:null,createdAt:now,updatedAt:now};
    this.entries.set(requestId,entry);return clone(entry);
  }
  transition(requestId,status,fields={},now=new Date().toISOString()){
    const entry=this.entries.get(requestId);if(!entry)throw new Error(`Unknown request ${requestId}.`);
    if(!TRANSITIONS[entry.status]?.has(status))throw new Error(`Illegal outcome transition ${entry.status} -> ${status}.`);
    Object.assign(entry,fields,{status,updatedAt:now});return clone(entry);
  }
  confirmed(id,now){const entry=this.entries.get(id);return this.transition(id,"visitor_confirmed",{attemptCount:entry.attemptCount+1},now);}
  committed(id,receipt,now){return this.transition(id,"committed",{bookingRef:receipt.reference,receipt,lastError:null},now);}
  unknown(id,error,now){return this.transition(id,"unknown",{lastError:String(error?.message??error),receipt:null},now);}
  reconciled(id,receipt,now){return this.transition(id,"reconciled",{bookingRef:receipt.reference,receipt,lastError:null},now);}
  declined(id,reason="Visitor declined.",now){return this.transition(id,"declined",{lastError:reason},now);}
  get(id){const value=this.entries.get(id);return value?clone(value):null;}
}

export class UnknownOutcomeError extends Error{constructor(message,requestId){super(message);this.name="UnknownOutcomeError";this.requestId=requestId;this.outcome="unknown";}}

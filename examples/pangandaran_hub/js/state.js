import { OutcomeLedger } from "./outcome-ledger.js";

export class ConciergeState {
  static shared = new ConciergeState();
  constructor() { this.reset(); this.listeners = new Set(); }
  reset() { this.request = null; this.package = null; this.ledger = new OutcomeLedger(); this.notify?.(); }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  notify() { for (const fn of this.listeners ?? []) fn(this); }
}

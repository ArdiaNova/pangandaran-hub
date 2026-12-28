export class DataStore {
  static loader = async (name) => {
    const response = await fetch(new URL(`../data/${name}.json`, import.meta.url));
    if (!response.ok) throw new Error(`Could not load data/${name}.json (${response.status}).`);
    return response.json();
  };
  static cache = new Map();
  static async get(name) {
    if (!this.cache.has(name)) this.cache.set(name, this.loader(name));
    try { return await this.cache.get(name); }
    catch (error) { this.cache.delete(name); throw error; }
  }
  static async rooms() { return (await this.get("rooms")).rooms; }
  static business() { return this.get("business"); }
  static credits() { return this.get("credits"); }
}

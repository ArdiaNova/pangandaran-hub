// Loads the three data files once. The page and the bridge frame both use it.
// Tests replace `loader` so they need no network.
export class DataStore {
  /** Reads one data file by name: "spots", "conditions" or "prices". */
  static loader = async (name) => {
    const response = await fetch(new URL(`../data/${name}.json`, import.meta.url));
    if (!response.ok) throw new Error(`Could not load data/${name}.json (${response.status}).`);
    return response.json();
  };
  static cache = new Map();

  static async get(name) {
    if (!DataStore.cache.has(name)) DataStore.cache.set(name, DataStore.loader(name));
    try {
      return await DataStore.cache.get(name);
    } catch (error) {
      DataStore.cache.delete(name);
      throw error;
    }
  }

  static async spots() {
    return (await DataStore.get("spots")).spots;
  }

  static conditions() {
    return DataStore.get("conditions");
  }

  static prices() {
    return DataStore.get("prices");
  }
}

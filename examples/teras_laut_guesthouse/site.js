import { DataStore } from "./js/data-store.js";
import { formatIdr } from "./js/format.js";

function text(parent, tag, value, className = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = String(value);
  parent.append(element);
  return element;
}

export async function renderCatalogue() {
  const [rooms, credits] = await Promise.all([DataStore.rooms(), DataStore.credits()]);
  const root = document.querySelector("#rooms");
  root.replaceChildren(...rooms.map((room) => {
    const article = document.createElement("article"); article.className = "room";
    text(article, "h3", room.name);
    text(article, "p", room.description);
    text(article, "p", `${formatIdr(room.nightlyIdr)} per room per night`, "price");
    const dl = document.createElement("dl");
    text(dl, "dt", "Sleeps"); text(dl, "dd", room.capacity);
    text(dl, "dt", "Amenities"); text(dl, "dd", room.amenities.join(", "));
    text(dl, "dt", "Access"); text(dl, "dd", room.accessibility.join(", "));
    article.append(dl); return article;
  }));
  const creditRoot = document.querySelector("#credits");
  creditRoot.replaceChildren(...credits.credits.map((credit) => {
    const item = document.createElement("li");
    text(item, "span", `${credit.title} by ${credit.author}, ${credit.license}. `);
    const link = document.createElement("a"); link.href = credit.source; link.rel = "noopener noreferrer"; link.textContent = "Source"; item.append(link);
    return item;
  }));
}

export async function start() {
  const status = document.querySelector("#assistant-status");
  try { await renderCatalogue(); }
  catch (error) { status.textContent = "Room data is unavailable."; console.error(error); }
  try {
    const base = new URL("./", import.meta.url).href;
    const { boot } = await import("./runtime/index.js");
    const mounted = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
    status.textContent = mounted.engine.byokKey ? "Assistant connected." : "Add your model key in AI model settings, or use Pangandaran Hub's zero-key Instant Demo.";
    return mounted.engine;
  } catch (error) {
    status.textContent = "The assistant is unavailable. Room information remains available above.";
    console.error("Guesthouse assistant failed", error);
    return null;
  }
}

if (typeof window !== "undefined") await start();

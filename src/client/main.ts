import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "./style.css";
import { layoutTeam } from "./layout";
import { createOffice, type FloorView } from "./office";
import { createSimulation } from "./sim";
import { present } from "./visual";
import type { OfficeSnapshot } from "../shared/types";

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("missing app root");

app.innerHTML = `
  <div id="view"></div>
  <p id="warning" class="warning" hidden></p>
  <button id="feed-toggle" type="button" aria-expanded="false" aria-controls="feed">Activity</button>
  <aside id="feed" aria-label="Activity">
    <h2>Activity</h2>
    <p id="feed-empty">No activity yet</p>
    <ol id="events"></ol>
  </aside>
  <button id="logout" type="button">Log out</button>
  <p id="sim-flag" class="sim-flag" hidden>Simulation</p>
  <button id="simulate" type="button" aria-pressed="false">Simulate Work</button>
  <div id="floors" role="group" aria-label="Давхар">
    <button type="button" data-floor="auto" aria-pressed="true">Авто</button>
    <button type="button" data-floor="0" aria-pressed="false">1 давхар</button>
    <button type="button" data-floor="1" aria-pressed="false">2 давхар</button>
  </div>
`;

const view = document.querySelector<HTMLElement>("#view")!;
const warningEl = document.querySelector<HTMLElement>("#warning")!;
const feed = document.querySelector<HTMLElement>("#feed")!;
const feedEmpty = document.querySelector<HTMLElement>("#feed-empty")!;
const eventsEl = document.querySelector<HTMLOListElement>("#events")!;
const feedToggle = document.querySelector<HTMLButtonElement>("#feed-toggle")!;
const logout = document.querySelector<HTMLButtonElement>("#logout")!;
const simFlag = document.querySelector<HTMLElement>("#sim-flag")!;
const simulate = document.querySelector<HTMLButtonElement>("#simulate")!;
const floorButtons = [...document.querySelectorAll<HTMLButtonElement>("#floors button")];

function showWarning(text: string | null) {
  if (!text) {
    warningEl.hidden = true;
    warningEl.textContent = "";
    return;
  }
  warningEl.hidden = false;
  warningEl.textContent = text;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function renderFeed(data: OfficeSnapshot) {
  const names = new Map(data.team.map((member) => [member.id, member.name]));
  eventsEl.replaceChildren();
  feedEmpty.hidden = data.events.length > 0;
  for (const event of data.events) {
    const li = document.createElement("li");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = names.get(event.bot) ?? event.bot;
    const meta = document.createElement("span");
    meta.className = "meta";
    const bits = [event.state, event.text, event.task].filter((part) => part && part.length > 0);
    if (event.handoffTo) bits.push(`to ${names.get(event.handoffTo) ?? event.handoffTo}`);
    meta.textContent = bits.length ? ` · ${bits.join(" · ")}` : "";
    const time = document.createElement("time");
    time.dateTime = event.at;
    time.textContent = formatTime(event.at);
    li.append(who, meta, time);
    eventsEl.append(li);
  }
}

async function loadFonts(): Promise<void> {
  await Promise.all([
    document.fonts.load("600 160px 'Noto Sans'", "TOWA · Удирдлага"),
    document.fonts.load("400 32px 'Noto Sans'", "No data yet"),
  ]);
  await document.fonts.ready;
  if (!document.fonts.check("600 80px 'Noto Sans'", "У")) {
    throw new Error("Cyrillic font did not load");
  }
}

async function main(): Promise<void> {
  await loadFonts();
  const first = await fetch("/api/state", { cache: "no-store" });
  if (first.status === 401) {
    location.assign("/");
    return;
  }
  if (!first.ok) throw new Error("status feed unavailable");
  let latest = (await first.json()) as OfficeSnapshot;
  let offset = Date.parse(latest.now) - Date.now();
  let pollWarning: string | null = null;
  let pollMisses = 0;
  const plan = layoutTeam(latest.team);
  const office = createOffice(view, plan);
  const sim = createSimulation(plan, latest.team);

  const paint = () => {
    showWarning(pollWarning ?? latest.feed.warning);
    renderFeed(latest);
    office.setUsage(latest.usage);
    office.setEvents(latest.events);
  };

  office.setDirector(() => {
    if (sim.isOn()) return sim.sample(performance.now());
    return present({
      team: latest.team,
      bots: latest.bots,
      now: Date.now() + offset,
      plan,
    });
  });
  paint();

  const setSim = (on: boolean) => {
    simFlag.hidden = !on;
    simulate.setAttribute("aria-pressed", on ? "true" : "false");
  };

  if (new URLSearchParams(location.search).get("simulate") === "1" && !sim.isOn()) {
    setSim(sim.toggle());
  }

  simulate.addEventListener("click", () => setSim(sim.toggle()));
  let floorChoice: FloorView = "auto";
  let shownNow = 1;
  const markFloors = (shown: number) => {
    shownNow = shown;
    for (const button of floorButtons) {
      const value = button.dataset.floor;
      const active = floorChoice === "auto" ? value === "auto" : value === String(floorChoice);
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.classList.toggle("shown", value === String(shown));
    }
  };
  for (const button of floorButtons) {
    button.addEventListener("click", () => {
      const value = button.dataset.floor;
      floorChoice = value === "0" ? 0 : value === "1" ? 1 : "auto";
      office.setFloorView(floorChoice);
      markFloors(shownNow);
    });
  }
  office.onFloorChange(markFloors);
  feedToggle.addEventListener("click", () => {
    const open = feed.classList.toggle("open");
    feedToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  logout.addEventListener("click", async () => {
    await fetch("/api/logout", { method: "POST", redirect: "manual" });
    location.assign("/");
  });

  window.setInterval(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.status === 401) {
        location.assign("/");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      latest = (await res.json()) as OfficeSnapshot;
      offset = Date.parse(latest.now) - Date.now();
      pollMisses = 0;
      pollWarning = null;
      paint();
    } catch {
      pollMisses += 1;
      if (pollMisses >= 2) {
        pollWarning = "Status feed heartbeat failed";
        showWarning(pollWarning);
      }
    }
  }, 2000);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.stack || err.message : "office failed");
  app.textContent = "The office could not start.";
});

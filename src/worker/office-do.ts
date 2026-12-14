import { DurableObject } from "cloudflare:workers";
import { feedWarning, effectiveState } from "../shared/feed";
import { STATES, type BotSnapshot, type BotState, type FeedEvent, type UsageSnapshot } from "../shared/types";
import type { StatusInput, UsageInput } from "../shared/types";

interface Env {
  OFFICE_PASSWORD: string;
}

type BotRow = {
  bot: string;
  state: string;
  text: string;
  task: string | null;
  handoff_to: string | null;
  updated_at: string;
};

type EventRow = {
  id: number;
  bot: string;
  state: string;
  text: string;
  task: string | null;
  handoff_to: string | null;
  at: string;
};

type UsageRow = {
  percent_left: number;
  resets_at: string;
  note: string | null;
  updated_at: string;
};

function asState(value: string): BotState {
  return STATES.includes(value as BotState) ? (value as BotState) : "idle";
}

export class OfficeState extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS bot_status (
      bot TEXT PRIMARY KEY,
      state TEXT NOT NULL,
      text TEXT NOT NULL,
      task TEXT,
      handoff_to TEXT,
      updated_at TEXT NOT NULL
    )`);
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bot TEXT NOT NULL,
      state TEXT NOT NULL,
      text TEXT NOT NULL,
      task TEXT,
      handoff_to TEXT,
      at TEXT NOT NULL
    )`);
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS usage (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      percent_left REAL NOT NULL,
      resets_at TEXT NOT NULL,
      note TEXT,
      updated_at TEXT NOT NULL
    )`);
    this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (request.method === "GET" && url.pathname === "/snapshot") {
        return Response.json(this.snapshot());
      }
      if (request.method === "POST" && url.pathname === "/status") {
        const body = (await request.json()) as StatusInput;
        this.writeStatus(body);
        return Response.json({ ok: true });
      }
      if (request.method === "POST" && url.pathname === "/usage") {
        const body = (await request.json()) as UsageInput;
        this.writeUsage(body);
        return Response.json({ ok: true });
      }
      if (request.method === "POST" && url.pathname === "/heartbeat") {
        this.writeHeartbeat();
        return Response.json({ ok: true });
      }
      return Response.json({ error: "not found" }, { status: 404 });
    } catch (err) {
      console.error("office durable object", err instanceof Error ? err.message : "error");
      return Response.json({ error: "office unavailable" }, { status: 500 });
    }
  }

  private sql() {
    return this.ctx.storage.sql;
  }

  private writeStatus(input: StatusInput): void {
    const nowIso = new Date().toISOString();
    this.ctx.storage.transactionSync(() => {
      this.sql().exec(
        `INSERT INTO bot_status (bot, state, text, task, handoff_to, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(bot) DO UPDATE SET
           state = excluded.state,
           text = excluded.text,
           task = excluded.task,
           handoff_to = excluded.handoff_to,
           updated_at = excluded.updated_at`,
        input.bot,
        input.state,
        input.text,
        input.task,
        input.handoffTo,
        nowIso,
      );
      this.sql().exec(
        `INSERT INTO events (bot, state, text, task, handoff_to, at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        input.bot,
        input.state,
        input.text,
        input.task,
        input.handoffTo,
        nowIso,
      );
      const old = this.sql()
        .exec<{ id: number }>("SELECT id FROM events ORDER BY id DESC LIMIT 1 OFFSET 49")
        .toArray();
      if (old[0]) this.sql().exec("DELETE FROM events WHERE id < ?", old[0].id);
    });
  }

  private writeUsage(input: UsageInput): void {
    const nowIso = new Date().toISOString();
    this.sql().exec(
      `INSERT INTO usage (id, percent_left, resets_at, note, updated_at)
       VALUES (1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         percent_left = excluded.percent_left,
         resets_at = excluded.resets_at,
         note = excluded.note,
         updated_at = excluded.updated_at`,
      input.percentLeft,
      input.resetsAt,
      input.note,
      nowIso,
    );
  }

  private writeHeartbeat(): void {
    const nowIso = new Date().toISOString();
    this.ctx.storage.transactionSync(() => {
      this.putMeta("last_cron_at", nowIso);
      this.putMeta("last_cron_ok", "1");
    });
  }

  private putMeta(key: string, value: string): void {
    this.sql().exec(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      key,
      value,
    );
  }

  private meta(key: string): string | null {
    const rows = this.sql().exec<{ value: string }>("SELECT value FROM meta WHERE key = ?", key).toArray();
    return rows[0]?.value ?? null;
  }

  private snapshot(): {
    now: string;
    bots: Record<string, BotSnapshot>;
    events: FeedEvent[];
    usage: UsageSnapshot | null;
    feed: { lastCronAt: string | null; ok: boolean; warning: string | null };
  } {
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const bots: Record<string, BotSnapshot> = {};
    const workingUpdatedAt: string[] = [];
    for (const row of this.sql()
      .exec<BotRow>("SELECT bot, state, text, task, handoff_to, updated_at FROM bot_status")
      .toArray()) {
      const state = asState(row.state);
      bots[row.bot] = {
        state,
        effectiveState: effectiveState(state, row.updated_at, nowMs),
        text: row.text,
        task: row.task,
        handoffTo: row.handoff_to,
        updatedAt: row.updated_at,
      };
      if (state === "working") workingUpdatedAt.push(row.updated_at);
    }
    const events: FeedEvent[] = this.sql()
      .exec<EventRow>(
        "SELECT id, bot, state, text, task, handoff_to, at FROM events ORDER BY id DESC LIMIT 50",
      )
      .toArray()
      .map((row) => ({
        id: Number(row.id),
        bot: row.bot,
        state: asState(row.state),
        text: row.text,
        task: row.task,
        handoffTo: row.handoff_to,
        at: row.at,
      }));
    const usageRow = this.sql()
      .exec<UsageRow>("SELECT percent_left, resets_at, note, updated_at FROM usage WHERE id = 1")
      .toArray()[0];
    const usage: UsageSnapshot | null = usageRow
      ? {
          percentLeft: usageRow.percent_left,
          resetsAt: usageRow.resets_at,
          note: usageRow.note,
          updatedAt: usageRow.updated_at,
        }
      : null;
    const lastCronAt = this.meta("last_cron_at");
    const lastCronOk = this.meta("last_cron_ok") !== "0";
    return {
      now,
      bots,
      events,
      usage,
      feed: {
        lastCronAt,
        ok: lastCronAt ? lastCronOk : true,
        warning: feedWarning({ now: nowMs, lastCronAt, lastCronOk, workingUpdatedAt }),
      },
    };
  }
}

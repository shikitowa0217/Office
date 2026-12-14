import { STATES, type BotState, type StatusInput, type UsageInput } from "./types";
import { cleanLine, codePointLength } from "./text";

const MAX_LINE = 80;

function line(value: unknown, field: string): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== "string") return { ok: false, error: `${field} required` };
  const cleaned = cleanLine(value);
  if (codePointLength(cleaned) > MAX_LINE) return { ok: false, error: `${field} too long` };
  return { ok: true, value: cleaned };
}

export function validateStatus(
  body: unknown,
  teamIds: ReadonlySet<string>,
): { ok: true; value: StatusInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "expected json object" };
  const record = body as Record<string, unknown>;
  if (typeof record.bot !== "string" || !teamIds.has(record.bot)) {
    return { ok: false, error: "unknown bot" };
  }
  if (typeof record.state !== "string" || !STATES.includes(record.state as BotState)) {
    return { ok: false, error: "invalid state" };
  }
  const text = line(record.text, "text");
  if (!text.ok) return text;
  let task: string | null = null;
  if (record.task != null && record.task !== "") {
    const parsed = line(record.task, "task");
    if (!parsed.ok) return parsed;
    task = parsed.value;
  }
  let handoffTo: string | null = null;
  if (record.handoffTo != null && record.handoffTo !== "") {
    if (typeof record.handoffTo !== "string" || !teamIds.has(record.handoffTo)) {
      return { ok: false, error: "unknown handoffTo" };
    }
    if (record.handoffTo === record.bot) return { ok: false, error: "handoffTo cannot be self" };
    handoffTo = record.handoffTo;
  }
  return {
    ok: true,
    value: {
      bot: record.bot,
      state: record.state as BotState,
      text: text.value,
      task,
      handoffTo,
    },
  };
}

export function validateUsage(
  body: unknown,
): { ok: true; value: UsageInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "expected json object" };
  const record = body as Record<string, unknown>;
  const percent = record.percentLeft;
  if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > 100) {
    return { ok: false, error: "percentLeft must be a number from 0 to 100" };
  }
  if (typeof record.resetsAt !== "string") return { ok: false, error: "resetsAt required" };
  const resets = Date.parse(record.resetsAt);
  if (!Number.isFinite(resets)) return { ok: false, error: "resetsAt must be an ISO time" };
  let note: string | null = null;
  if (record.note != null && record.note !== "") {
    const parsed = line(record.note, "note");
    if (!parsed.ok) return parsed;
    note = parsed.value;
  }
  return {
    ok: true,
    value: {
      percentLeft: Math.round(percent * 10) / 10,
      resetsAt: new Date(resets).toISOString(),
      note,
    },
  };
}

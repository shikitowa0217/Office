import type { BotState } from "./types";

/** A working pose with no refresh in this window is shown as idle. */
export const WORKING_STALE_MS = 10 * 60 * 1000;

/** Quiet feed while a bot is still marked working. */
export const SILENCE_MS = 45 * 60 * 1000;

/** Two missed 5-minute heartbeats, plus a little slack. */
export const CRON_GAP_MS = 12 * 60 * 1000;

export const WARNING_FAILED = "Status feed heartbeat failed";
export const WARNING_SILENT = "Status feed silent for 45+ minutes";

export function effectiveState(state: BotState, updatedAt: string, now: number): BotState {
  if (state !== "working") return state;
  const at = Date.parse(updatedAt);
  if (!Number.isFinite(at)) return "idle";
  if (now - at > WORKING_STALE_MS) return "idle";
  return "working";
}

export function feedWarning(input: {
  now: number;
  lastCronAt: string | null;
  lastCronOk: boolean;
  workingUpdatedAt: string[];
}): string | null {
  if (input.lastCronAt) {
    const cronAt = Date.parse(input.lastCronAt);
    if (!input.lastCronOk || !Number.isFinite(cronAt) || input.now - cronAt > CRON_GAP_MS) {
      return WARNING_FAILED;
    }
  }

  if (input.workingUpdatedAt.length === 0) return null;
  let newest = Number.NEGATIVE_INFINITY;
  for (const stamp of input.workingUpdatedAt) {
    const at = Date.parse(stamp);
    if (Number.isFinite(at) && at > newest) newest = at;
  }
  if (Number.isFinite(newest) && input.now - newest >= SILENCE_MS) return WARNING_SILENT;
  return null;
}

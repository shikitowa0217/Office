export const STATES = ["working", "waiting", "error", "done", "idle"] as const;

export type BotState = (typeof STATES)[number];

export interface TeamMember {
  id: string;
  name: string;
  department: string;
  color: string;
  accessory: string;
}

export interface StatusInput {
  bot: string;
  state: BotState;
  text: string;
  task: string | null;
  handoffTo: string | null;
}

export interface UsageInput {
  percentLeft: number;
  resetsAt: string;
  note: string | null;
}

export interface BotSnapshot {
  state: BotState;
  effectiveState: BotState;
  text: string;
  task: string | null;
  handoffTo: string | null;
  updatedAt: string;
}

export interface FeedEvent {
  id: number;
  bot: string;
  state: BotState;
  text: string;
  task: string | null;
  handoffTo: string | null;
  at: string;
}

export interface UsageSnapshot {
  percentLeft: number;
  resetsAt: string;
  note: string | null;
  updatedAt: string;
}

export interface FeedHealth {
  lastCronAt: string | null;
  ok: boolean;
  warning: string | null;
}

export interface OfficeSnapshot {
  now: string;
  team: TeamMember[];
  bots: Record<string, BotSnapshot>;
  events: FeedEvent[];
  usage: UsageSnapshot | null;
  feed: FeedHealth;
}

import teamJson from "../../public/team.json";
import { parseTeam } from "../shared/team";
import type { TeamMember } from "../shared/types";
import { validateStatus, validateUsage } from "../shared/validate";
import { loginHtml } from "./login";
import { OfficeState } from "./office-do";
import {
  bearerToken,
  clearSessionCookie,
  issueSession,
  passwordMatches,
  readCookie,
  sessionCookie,
  sessionValid,
} from "./session";

export { OfficeState };

export interface Env {
  OFFICE: DurableObjectNamespace;
  OFFICE_PASSWORD: string;
  ASSETS: Fetcher;
}

const SECURITY: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
};

let teamCache: TeamMember[] | null = null;

function team(): TeamMember[] {
  if (!teamCache) teamCache = parseTeam(teamJson);
  return teamCache;
}

function json(data: unknown, status = 200, extra?: HeadersInit): Response {
  const headers = new Headers(extra);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  for (const [key, value] of Object.entries(SECURITY)) headers.set(key, value);
  return new Response(JSON.stringify(data), { status, headers });
}

function stub(env: Env): DurableObjectStub {
  return env.OFFICE.get(env.OFFICE.idFromName("office"));
}

function secureRequest(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

function wantsSimulate(url: URL): boolean {
  return url.searchParams.get("simulate") === "1";
}

async function readBody(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(length) && length > 16_000) {
    throw Object.assign(new Error("body too large"), { status: 413 });
  }
  return request.json();
}

async function authorizedSession(request: Request, env: Env): Promise<boolean> {
  return sessionValid(readCookie(request.headers.get("cookie")), env.OFFICE_PASSWORD);
}

async function authorizedBearer(request: Request, env: Env): Promise<boolean> {
  const token = bearerToken(request);
  if (!token) return false;
  return passwordMatches(token, env.OFFICE_PASSWORD);
}

async function handle(request: Request, env: Env): Promise<Response> {
  if (!env.OFFICE_PASSWORD) {
    return new Response("OFFICE_PASSWORD is not set", {
      status: 503,
      headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" },
    });
  }

  const url = new URL(request.url);
  let members: TeamMember[];
  try {
    members = team();
  } catch (err) {
    console.error("team.json", err instanceof Error ? err.message : "invalid");
    return json({ error: "office unavailable" }, 500);
  }

  if (url.pathname === "/api/login") {
    if (request.method !== "POST") return json({ error: "method" }, 405);
    let password = "";
    try {
      const type = request.headers.get("content-type") || "";
      if (type.includes("application/json")) {
        const body = (await readBody(request)) as { password?: unknown };
        password = typeof body.password === "string" ? body.password : "";
      } else {
        const form = await request.formData();
        const value = form.get("password");
        password = typeof value === "string" ? value : "";
      }
    } catch (err) {
      const status = (err as { status?: number }).status === 413 ? 413 : 400;
      if (typeIsJson(request)) return json({ error: status === 413 ? "body too large" : "invalid json" }, status);
      return loginHtml(true, wantsSimulate(url));
    }
    if (!(await passwordMatches(password, env.OFFICE_PASSWORD))) {
      if (typeIsJson(request)) return json({ error: "unauthorized" }, 401);
      return loginHtml(true, wantsSimulate(url));
    }
    const token = await issueSession(env.OFFICE_PASSWORD);
    const location = wantsSimulate(url) ? "/?simulate=1" : "/";
    return new Response(null, {
      status: 302,
      headers: {
        location,
        "set-cookie": sessionCookie(token, secureRequest(request)),
        "cache-control": "no-store",
        ...SECURITY,
      },
    });
  }

  if (url.pathname === "/api/logout" && request.method === "POST") {
    const location = "/";
    return new Response(null, {
      status: 302,
      headers: {
        location,
        "set-cookie": clearSessionCookie(secureRequest(request)),
        "cache-control": "no-store",
        ...SECURITY,
      },
    });
  }

  if (url.pathname === "/api/status" && request.method === "POST") {
    if (!(await authorizedBearer(request, env))) return json({ error: "unauthorized" }, 401);
    let body: unknown;
    try {
      body = await readBody(request);
    } catch (err) {
      const status = (err as { status?: number }).status === 413 ? 413 : 400;
      return json({ error: status === 413 ? "body too large" : "invalid json" }, status);
    }
    const ids = new Set(members.map((member) => member.id));
    const parsed = validateStatus(body, ids);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const saved = await stub(env).fetch("https://office.internal/status", {
      method: "POST",
      body: JSON.stringify(parsed.value),
    });
    if (!saved.ok) return json({ error: "office unavailable" }, 502);
    return json({ ok: true });
  }

  if (url.pathname === "/api/usage" && request.method === "POST") {
    if (!(await authorizedBearer(request, env))) return json({ error: "unauthorized" }, 401);
    let body: unknown;
    try {
      body = await readBody(request);
    } catch (err) {
      const status = (err as { status?: number }).status === 413 ? 413 : 400;
      return json({ error: status === 413 ? "body too large" : "invalid json" }, status);
    }
    const parsed = validateUsage(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const saved = await stub(env).fetch("https://office.internal/usage", {
      method: "POST",
      body: JSON.stringify(parsed.value),
    });
    if (!saved.ok) return json({ error: "office unavailable" }, 502);
    return json({ ok: true });
  }

  if (url.pathname === "/api/state" && request.method === "GET") {
    if (!(await authorizedSession(request, env))) return json({ error: "unauthorized" }, 401);
    const snap = await stub(env).fetch("https://office.internal/snapshot");
    if (!snap.ok) return json({ error: "office unavailable" }, 502);
    const data = (await snap.json()) as Record<string, unknown>;
    return json({ ...data, team: members });
  }

  if (url.pathname.startsWith("/api/")) {
    if (!(await authorizedSession(request, env))) return json({ error: "unauthorized" }, 401);
    return json({ error: "not found" }, 404);
  }

  if (!(await authorizedSession(request, env))) {
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "unauthorized" }, 401);
    return loginHtml(false, wantsSimulate(url));
  }

  const asset = await env.ASSETS.fetch(request);
  const headers = new Headers(asset.headers);
  for (const [key, value] of Object.entries(SECURITY)) headers.set(key, value);
  const type = headers.get("content-type") || "";
  if (type.includes("text/html")) headers.set("cache-control", "no-store");
  return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
}

function typeIsJson(request: Request): boolean {
  return (request.headers.get("content-type") || "").includes("application/json");
}

async function heartbeat(env: Env): Promise<void> {
  const saved = await stub(env).fetch("https://office.internal/heartbeat", { method: "POST" });
  if (!saved.ok) throw new Error("heartbeat failed");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env);
  },
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(heartbeat(env));
  },
};

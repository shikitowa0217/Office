import { codePointLength, cleanLine } from "./text";
import type { TeamMember } from "./types";

const ID_RE = /^[a-z][a-z0-9-]{0,31}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function parseTeam(raw: unknown): TeamMember[] {
  if (!Array.isArray(raw) || raw.length < 1) {
    throw new Error("team.json must contain at least one bot");
  }
  const seen = new Set<string>();
  return raw.map((row, index) => {
    if (!row || typeof row !== "object") throw new Error(`team[${index}] is not an object`);
    const record = row as Record<string, unknown>;
    const id = record.id;
    const name = record.name;
    const department = record.department;
    const color = record.color;
    const accessory = record.accessory;
    if (typeof id !== "string" || !ID_RE.test(id)) {
      throw new Error(`team[${index}].id must be a lowercase slug`);
    }
    if (seen.has(id)) throw new Error(`duplicate team id ${id}`);
    seen.add(id);
    if (typeof name !== "string" || codePointLength(cleanLine(name)) < 1 || codePointLength(name) > 48) {
      throw new Error(`team[${index}].name is invalid`);
    }
    if (
      typeof department !== "string" ||
      codePointLength(cleanLine(department)) < 1 ||
      codePointLength(department) > 48
    ) {
      throw new Error(`team[${index}].department is invalid`);
    }
    if (typeof color !== "string" || !COLOR_RE.test(color)) {
      throw new Error(`team[${index}].color must be #RRGGBB`);
    }
    if (typeof accessory !== "string" || cleanLine(accessory).length < 1 || accessory.length > 24) {
      throw new Error(`team[${index}].accessory is invalid`);
    }
    return {
      id,
      name: cleanLine(name),
      department: cleanLine(department),
      color: color.toLowerCase(),
      accessory: cleanLine(accessory),
    };
  });
}

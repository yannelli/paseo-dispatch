import { findSvgIconProblem } from "@getpaseo/plugin";
import { z } from "zod";

export const category = z.enum(["bug", "feature", "maintenance", "security", "design", "docs", "tests", "infrastructure", "research"]);
export const priority = z.enum(["high", "normal", "low"]);
const preset = z.enum(["code", "review", "server", "app", "web", "data", "bot", "package", ...category.options]);

export type Preset = z.infer<typeof preset>;

// Only the coordinates are supplied by the author. Never render arbitrary XML.
const arity = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 } as const;
function validPath(path: string): boolean {
  if (path.length > 1024 || !path.startsWith("M") || /[^MLHVQCZ\d. ,]/.test(path)) return false;
  const parts = path.split(/(?=[MLHVQCZ])/);
  if (parts.length > 64) return false;
  let drawn = false;
  for (const part of parts) {
    const command = part[0] as keyof typeof arity;
    const values = part.slice(1).trim();
    if (command === "Z") {
      if (values) return false;
      continue;
    }
    const coords = values.split(/ *, *| +/);
    if (coords.length % arity[command] ||
        !coords.every(n => /^\d{1,2}(?:\.\d{1,2})?$/.test(n) && Number(n) <= 24)) return false;
    if (command !== "M" || coords.length > 2) drawn = true;
  }
  return drawn;
}

const path = z.string().trim().max(1024).refine(validPath, "Use a 24×24 SVG path with M L H V Q C Z.")
  .describe("SVG path d, absolute M L H V Q C Z, coordinates 0–24. Example: M3 12 L12 3 L21 12 L12 21 Z");
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/).describe("Hex color, e.g. #3979CD.");
export const mark = z.union([
  z.strictObject({ preset }),
  z.strictObject({ path, color }),
]);
export type Mark = z.infer<typeof mark>;

// Uploads belong to project owners, not task artwork or agent tools.
export const iconSize = 96;
export const uploadedIcon = z.strictObject({
  png: z.string().max(64 * 1024).startsWith("iVBORw0KGgoAAAANSUhEUgAAAGAAAABg").base64(),
});
export const projectIcon = z.union([mark, uploadedIcon]);

export function svgIcon(d: string): { svg: string } {
  const safe = path.parse(d);
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${safe}"/></svg>`;
  const issue = findSvgIconProblem(svg);
  if (issue) throw new Error(issue);
  return { svg };
}

export const taskStyle = z.object({
  category: category.optional(),
  priority: priority.optional(),
  icon: mark.optional(),
});

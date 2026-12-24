import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Board } from "../shared/dispatch";

export function recentRuns(folder: string): Board["patch"]["runs"] {
  const dir = join(folder, "runs");
  const days = readdirSync(dir).filter(name => /^\d{4}-\d\d-\d\d\.md$/.test(name)).sort().reverse();
  const runs: Board["patch"]["runs"] = [];
  for (const day of days.slice(0, 14)) {
    const report = readFileSync(join(dir, day), "utf8");
    for (const section of report.split(/^## /m).slice(1)) {
      const stamp = section.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d) UTC/);
      if (!stamp) continue;
      const changed = /(?:New or changed|New since last run|New reviews|New issues|Resolved): [1-9]/.test(section);
      const failed = /^- (?:Error:|Skipped, retry next run:)/m.test(section);
      runs.push({ at: stamp[1] + "T" + stamp[2] + ":00Z", status: failed ? "failed" : changed ? "changed" : "quiet" });
      if (runs.length === 14) return runs;
    }
  }
  return runs;
}

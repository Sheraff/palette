/**
 * Run **Arm B's own default** (`proto3/b-tree-first` HEAD, unmodified, in its own worktree) over the
 * same experiment set, for the paired comparison. Nothing is written into Arm B's worktree: its
 * `tools/run-one.ts` is invoked as a child process with that worktree as cwd, and only its stdout is
 * kept. Sequential — one process at a time.
 *
 * Writes `measurements/arm-b-set.jsonl`.
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import { resolve } from "node:path"
import { V3_ROOT } from "../src/paths.ts"

const ARM_B_WORKTREE = resolve(V3_ROOT, "../../../b-tree-first")
const MEASUREMENTS = resolve(V3_ROOT, "prototypes/oracle-upper-bound/measurements")
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim()
const dirty = execFileSync("git", ["status", "--porcelain"], { cwd: ARM_B_WORKTREE, encoding: "utf8" }).trim().length > 0
console.log(`arm B: ${commit}${dirty ? " (DIRTY)" : ""}`)

const set = JSON.parse(fs.readFileSync(resolve(MEASUREMENTS, "experiment-set.json"), "utf8")) as { covers: { imageId: string; stem: string; imagePath: string; klass: string; size: string }[] }
const out: string[] = []
for (const cover of set.covers) {
	const started = performance.now()
	try {
		const stdout = execFileSync("node", ["--experimental-strip-types", "research/v3/prototypes/b-tree-first/tools/run-one.ts", cover.imagePath], {
			cwd: ARM_B_WORKTREE,
			encoding: "utf8",
			maxBuffer: 64 * 1024 * 1024,
		})
		const parsed = JSON.parse(stdout) as Record<string, unknown>
		out.push(JSON.stringify({ stem: cover.stem, imageId: cover.imageId, imagePath: cover.imagePath, klass: cover.klass, size: cover.size, armBCommit: commit, ...parsed, ms: Math.round(performance.now() - started) }))
		const roles = parsed.roles as Record<string, string>
		console.log(`ok  ${cover.stem} ${roles.bg}/${roles.sf}/${roles.fg}/${roles.ac} ${(parsed.violations as string[]).length === 0 ? "clean" : (parsed.violations as string[]).join(",")} ${Math.round(performance.now() - started)}ms`)
	} catch (error) {
		out.push(JSON.stringify({ stem: cover.stem, imageId: cover.imageId, imagePath: cover.imagePath, klass: cover.klass, armBCommit: commit, error: String(error).slice(0, 500) }))
		console.log(`ERR ${cover.stem} ${String(error).slice(0, 200)}`)
	}
}
fs.writeFileSync(resolve(MEASUREMENTS, "arm-b-set.jsonl"), `${out.join("\n")}\n`)

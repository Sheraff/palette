/**
 * Arm A — pre-registration 2 runner. For every cover in the given sets, runs the candidate twice
 * (geometry retreat on / off) and prints one JSON line per cover on which the retreat fired, with
 * both backgrounds, the geometric choice (rule, geometry, source) and the candidate count.
 * Covers where the retreat did not fire are counted only. Run from `research/v3`.
 */
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { analyzeImage, setRetreatByGeometry } from "./candidate.ts"

const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
const paths: string[] = []
for (const setFile of process.argv.slice(2)) {
	for (const line of (await readFile(resolve(setFile), "utf8")).split("\n")) {
		const t = line.trim()
		if (t && !t.startsWith("#")) paths.push(t)
	}
}
let fired = 0
let total = 0
const lines: string[] = []
for (const rel of paths) {
	total++
	try {
		setRetreatByGeometry(true)
		const geo: any = await analyzeImage(resolve(REPO_ROOT, rel))
		if (!geo.retreat.fired) continue
		fired++
		setRetreatByGeometry(false)
		const mass: any = await analyzeImage(resolve(REPO_ROOT, rel))
		const row = {
			image: rel,
			candidates: geo.retreat.candidates,
			choice: geo.retreat.choice === null ? null : {
				rule: geo.retreat.choice.rule,
				index: geo.retreat.choice.index,
				offArtwork: geo.retreat.choice.offArtwork,
				reach: +geo.retreat.choice.geometry.reach.toFixed(3),
				thickness: +geo.retreat.choice.geometry.thickness.toFixed(3),
				area: +geo.retreat.choice.geometry.areaFraction.toFixed(3),
			},
			backgroundGeometry: geo.palette.roles.background.hex,
			backgroundMass: mass.palette.roles.background.hex,
			changed: geo.palette.roles.background.hex !== mass.palette.roles.background.hex,
			foregroundGeometry: geo.palette.roles.foreground.hex,
			accentGeometry: geo.palette.roles.accent.hex,
		}
		lines.push(JSON.stringify(row))
		process.stdout.write(JSON.stringify(row) + "\n")
	} catch (error) {
		process.stdout.write(JSON.stringify({ image: rel, error: String(error).slice(0, 200) }) + "\n")
	}
}
process.stderr.write(`retreat fired on ${fired} of ${total} covers\n`)

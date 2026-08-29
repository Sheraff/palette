/**
 * Arm B round-1 payload builder (copied from Arm A round-1, paths/variant changed). Copies fields from ONE dev-loop run file (argv[2]); nothing is
 * recomputed. Same shape and caveats as P5 round-5's builder (geometry dropped, positions
 * canonicalised, names/fieldCss from the server's own modules). gitCommit comes from argv[3].
 * Run from `research/v3`.
 */
import fs from "node:fs"
import path from "node:path"
import { nameHexes } from "../../../../src/review-server/color.ts"
import { canonicalPosition, fieldCss } from "../../../../src/review-server/gradient.ts"

const HERE = "prototypes/b-tree-first/review-rounds/round-1"
const RUN = process.argv[2]
const GIT = process.argv[3]
const VARIANT = "b-tree-first-0.1.0-m1"
const DIRTY = process.argv[4] === "dirty"
const FINGERPRINT = { algorithmVersion: VARIANT, preprocessingVersion: "sharp-0.33.5/srgb/no-resample", gitCommit: GIT, dirty: DIRTY }
const ORDER = fs.readFileSync("data/devloop/sets/round-1.txt", "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))

const rows = fs.readFileSync(RUN, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.kind === "devloop-run-row" && r.ok)
const items = ORDER.map((imagePath, k) => {
	const want = path.basename(imagePath)
	const matches = rows.filter((r) => path.basename(r.imagePath) === want)
	if (matches.length !== 1) throw new Error(`row ${k + 1}: ${want} matched ${matches.length} rows`)
	const p = matches[0].palette
	if (p.metadata.algorithmVersion !== VARIANT) throw new Error(`row ${k + 1}: algorithmVersion ${p.metadata.algorithmVersion}`)
	if (p.metadata.preprocessingVersion !== FINGERPRINT.preprocessingVersion) throw new Error(`row ${k + 1}: preprocessingVersion ${p.metadata.preprocessingVersion}`)
	const gradient = p.gradient === null ? null : { stops: p.gradient.stops.map((s: any) => ({ color: s.color.hex, position: canonicalPosition(s.position) })) }
	return {
		itemId: want.replace(/\.[a-z0-9]+$/i, ""),
		imagePath,
		variantId: VARIANT,
		fingerprint: { ...FINGERPRINT },
		palette: {
			background: p.roles.background.hex, surface: p.roles.surface.hex, foreground: p.roles.foreground.hex, accent: p.roles.accent.hex,
			gradient, surfaceCollapsed: p.collapse.surfaceCollapsed, accentCollapsed: p.collapse.accentCollapsed,
		},
	}
})
const names = nameHexes(items.flatMap((i) => [i.palette.background, i.palette.surface, i.palette.foreground, i.palette.accent, ...(i.palette.gradient?.stops.map((s) => s.color) ?? [])]))
const ROLES = ["background", "surface", "foreground", "accent"] as const
const renderData = Object.fromEntries(items.map((i) => [i.itemId, {
	roles: ROLES.map((role) => ({ role, hex: i.palette[role], name: names[i.palette[role]], collapsed: role === "surface" ? i.palette.surfaceCollapsed : role === "accent" ? i.palette.accentCollapsed : false })),
	gradient: i.palette.gradient,
	fieldCss: fieldCss(i.palette.gradient as any, i.palette.background, names),
}]))
fs.writeFileSync(`${HERE}/items.json`, JSON.stringify(items, null, "\t") + "\n")
fs.writeFileSync(`${HERE}/render-data.json`, JSON.stringify(renderData, null, "\t") + "\n")
console.log(`wrote ${items.length} items from ${path.basename(RUN)} at ${GIT}`)

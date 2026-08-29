/**
 * Arm A — pre-registration 4 runner: colour-family partition of the remainder, then RG over the
 * families. Prints per cover: the remainder read (v0.2.0), the family rule's choice (colour,
 * geometry), whether it differs from the remainder read beyond the bar, and every family's row.
 * Diagnostic only. Run from `research/v3`.
 */
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { POOLED_SAME_COLOR_BAR } from "../../src/contract/constants.ts"
import { colorFromRgb, okLabDistance, sameColorBar } from "../../src/contract/color.ts"
import type { OkLab } from "../../src/contract/types.ts"
import { DISCOVERY_MAX_EDGE } from "./candidate.ts"
import { decodeAndInventory, unpackRgb } from "./src/decode.ts"
import { fitField, fitFieldComponents } from "./src/fieldfit.ts"
import { readMarks } from "./src/marks.ts"
import { supportGeometry } from "./src/geometry.ts"
import { RETREAT_REACH_MIN, RETREAT_THICKNESS_MIN } from "./src/retreat.ts"
import type { DecodedRaster } from "./src/types.ts"

const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
/** [HELD] pre-registration 4 — bin edge in OKLab, half the pooled bar. */
const BIN = POOLED_SAME_COLOR_BAR / 2
/** [HELD] pre-registration 4 — a family under this share of the remainder is not a ground candidate. */
const FAMILY_MIN_REMAINDER_SHARE = 0.02

type Fam = { lab: OkLab; hex: string; support: Uint8Array; pixels: number }

function familiesOf(remainder: Uint8Array, raster: DecodedRaster): Fam[] {
	const bins = new Map<string, { sum: [number, number, number]; n: number; pixels: number[] }>()
	for (let i = 0; i < remainder.length; i++) {
		if (remainder[i] !== 1) continue
		const L = raster.lab[i * 3], a = raster.lab[i * 3 + 1], b = raster.lab[i * 3 + 2]
		const key = `${Math.floor(L / BIN)},${Math.floor(a / BIN)},${Math.floor(b / BIN)}`
		let bin = bins.get(key)
		if (!bin) { bin = { sum: [0, 0, 0], n: 0, pixels: [] }; bins.set(key, bin) }
		bin.sum[0] += L; bin.sum[1] += a; bin.sum[2] += b; bin.n += 1; bin.pixels.push(i)
	}
	const ordered = [...bins.values()].sort((x, y) => y.n - x.n)
	const leaders: { lab: OkLab; color: ReturnType<typeof colorFromRgb>; pixels: number[] }[] = []
	for (const bin of ordered) {
		const lab: OkLab = [bin.sum[0] / bin.n, bin.sum[1] / bin.n, bin.sum[2] / bin.n]
		const color = colorFromRgb(unpackRgb(raster.packed[bin.pixels[0]]))
		const leader = leaders.find((l) => okLabDistance(l.lab, lab) < sameColorBar(l.color, color))
		if (leader) leader.pixels.push(...bin.pixels)
		else leaders.push({ lab, color, pixels: bin.pixels.slice() })
	}
	let remainderCount = 0
	for (let i = 0; i < remainder.length; i++) remainderCount += remainder[i]
	const out: Fam[] = []
	for (const l of leaders) {
		if (l.pixels.length < FAMILY_MIN_REMAINDER_SHARE * remainderCount) continue
		const support = new Uint8Array(remainder.length)
		for (const p of l.pixels) support[p] = 1
		// colour read: most massive exact triple inside the pooled bar of the family's median
		const Ls: number[] = [], As: number[] = [], Bs: number[] = []
		for (const p of l.pixels) { Ls.push(raster.lab[p * 3]); As.push(raster.lab[p * 3 + 1]); Bs.push(raster.lab[p * 3 + 2]) }
		const med = (v: number[]) => { const s = v.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)] }
		const centre: OkLab = [med(Ls), med(As), med(Bs)]
		const counts = new Map<number, number>()
		for (const p of l.pixels) {
			const lab: OkLab = [raster.lab[p * 3], raster.lab[p * 3 + 1], raster.lab[p * 3 + 2]]
			if (okLabDistance(lab, centre) < POOLED_SAME_COLOR_BAR) counts.set(raster.packed[p], (counts.get(raster.packed[p]) ?? 0) + 1)
		}
		let best = -1, bestCount = -1
		for (const [k, c] of counts) if (c > bestCount || (c === bestCount && k < best)) { best = k; bestCount = c }
		const rgb = best < 0 ? unpackRgb(raster.packed[l.pixels[0]]) : unpackRgb(best)
		out.push({ lab: centre, hex: "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join(""), support, pixels: l.pixels.length })
	}
	return out
}

const paths: string[] = []
for (const setFile of process.argv.slice(2)) for (const line of (await readFile(resolve(setFile), "utf8")).split("\n")) { const t = line.trim(); if (t && !t.startsWith("#")) paths.push(t) }

for (const rel of paths) {
	try {
		const { raster } = await decodeAndInventory(resolve(REPO_ROOT, rel), DISCOVERY_MAX_EDGE)
		const fit = fitField(raster)
		const reading = fitFieldComponents(raster)
		const marks = readMarks(raster, fit, reading)
		const { width: w, height: h } = raster
		const remainder = new Uint8Array(w * h)
		for (const m of marks.marks) if (m.kind === "region") for (let i = 0; i < remainder.length; i++) if (m.support[i] === 1) remainder[i] = 1
		const region = marks.marks.filter((m) => m.kind === "region").sort((x, y) => y.pixels - x.pixels)[0]
		const remainderRead = region ? "#" + unpackRgb(region.representative).map((v) => v.toString(16).padStart(2, "0")).join("") : null
		const fams = familiesOf(remainder, raster)
		const geos = fams.map((f) => supportGeometry(f.support, w, h))
		let index = -1, rule = "reach"
		for (let i = 0; i < fams.length; i++) { const g = geos[i]; if (g.thickness < RETREAT_THICKNESS_MIN || g.reach < RETREAT_REACH_MIN) continue; if (index < 0 || g.reach > geos[index].reach) index = i }
		if (index < 0) { rule = "area"; for (let i = 0; i < fams.length; i++) { const g = geos[i]; if (g.thickness < RETREAT_THICKNESS_MIN) continue; if (index < 0 || g.areaFraction > geos[index].areaFraction) index = i } }
		const chosen = index < 0 ? null : { hex: fams[index].hex, rule, ...geos[index], share: fams[index].pixels / Math.max(1, remainder.reduce((s, v) => s + v, 0)) }
		const remLab = region ? region.lab : null
		const differs = chosen !== null && remLab !== null ? okLabDistance(fams[index].lab, remLab) >= sameColorBar(colorFromRgb(unpackRgb(region!.representative)), colorFromRgb(unpackRgb(region!.representative))) : false
		process.stdout.write(JSON.stringify({
			image: rel, retreat: reading.retreat, remainderRead, families: fams.length, chosen, differs,
			all: fams.map((f, i) => ({ hex: f.hex, share: +(f.pixels / Math.max(1, remainder.reduce((s, v) => s + v, 0))).toFixed(3), reach: +geos[i].reach.toFixed(3), thickness: +geos[i].thickness.toFixed(3), enclosure: +geos[i].enclosure.toFixed(3) })),
		}) + "\n")
	} catch (error) {
		process.stdout.write(JSON.stringify({ image: rel, error: String(error).slice(0, 200) }) + "\n")
	}
}

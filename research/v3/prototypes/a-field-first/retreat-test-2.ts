/**
 * Arm A — pre-registration 3 runner. On each cover: discovery decode, P5 component reading, mark
 * read; the unexplained remainder is split into 4-connected pieces (≥ 0.5 % of the image); the
 * candidate set is those pieces plus the extensive-but-unaccepted attempts; rule RG (thickness ≥
 * 0.03; greatest reach if any ≥ 0.10, else largest area) picks one. Prints per cover: the remainder
 * read (what v0.2.0 publishes), the piece rule's choice with its geometry and colour, whether the
 * chosen support is a proper part (area ≤ 0.8 × remainder), and every candidate's geometry.
 * Diagnostic only. Run from `research/v3`.
 */
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { POOLED_SAME_COLOR_BAR } from "../../src/contract/constants.ts"
import { okLabDistance } from "../../src/contract/color.ts"
import type { OkLab } from "../../src/contract/types.ts"
import { DISCOVERY_MAX_EDGE } from "./candidate.ts"
import { decodeAndInventory, unpackRgb } from "./src/decode.ts"
import { fitField, fitFieldComponents } from "./src/fieldfit.ts"
import { readMarks } from "./src/marks.ts"
import { supportGeometry } from "./src/geometry.ts"
import { RETREAT_REACH_MIN, RETREAT_THICKNESS_MIN } from "./src/retreat.ts"
import type { DecodedRaster } from "./src/types.ts"

const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
/** [HELD] pre-registration 3 — a remainder piece smaller than this is not a ground candidate. */
const PIECE_MIN_FRACTION = 0.005

function pieces(mask: Uint8Array, w: number, h: number): Uint8Array[] {
	const label = new Int32Array(w * h).fill(-1)
	const stack = new Int32Array(w * h)
	const out: Uint8Array[] = []
	let next = 0
	for (let start = 0; start < w * h; start++) {
		if (mask[start] !== 1 || label[start] !== -1) continue
		let top = 0
		stack[top++] = start
		label[start] = next
		const members: number[] = []
		while (top > 0) {
			const p = stack[--top]
			members.push(p)
			const x = p % w
			const y = (p - x) / w
			if (x > 0 && mask[p - 1] === 1 && label[p - 1] === -1) { label[p - 1] = next; stack[top++] = p - 1 }
			if (x < w - 1 && mask[p + 1] === 1 && label[p + 1] === -1) { label[p + 1] = next; stack[top++] = p + 1 }
			if (y > 0 && mask[p - w] === 1 && label[p - w] === -1) { label[p - w] = next; stack[top++] = p - w }
			if (y < h - 1 && mask[p + w] === 1 && label[p + w] === -1) { label[p + w] = next; stack[top++] = p + w }
		}
		next++
		if (members.length < PIECE_MIN_FRACTION * w * h) continue
		const piece = new Uint8Array(w * h)
		for (const p of members) piece[p] = 1
		out.push(piece)
	}
	return out
}

/** P5's region colour rule, re-stated: robust (median) colour of the support, then the most massive exact triple inside the pooled bar of it. */
function colourRead(support: Uint8Array, raster: DecodedRaster): { lab: OkLab; hex: string } {
	const L: number[] = [], A: number[] = [], B: number[] = []
	for (let i = 0; i < support.length; i++) if (support[i] === 1) { L.push(raster.lab[i * 3]); A.push(raster.lab[i * 3 + 1]); B.push(raster.lab[i * 3 + 2]) }
	const med = (v: number[]) => { const s = v.slice().sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)] }
	const centre: OkLab = [med(L), med(A), med(B)]
	const counts = new Map<number, number>()
	for (let i = 0; i < support.length; i++) {
		if (support[i] !== 1) continue
		const lab: OkLab = [raster.lab[i * 3], raster.lab[i * 3 + 1], raster.lab[i * 3 + 2]]
		if (okLabDistance(lab, centre) < POOLED_SAME_COLOR_BAR) counts.set(raster.packed[i], (counts.get(raster.packed[i]) ?? 0) + 1)
	}
	let best = -1, bestCount = -1
	for (const [k, c] of counts) if (c > bestCount || (c === bestCount && k < best)) { best = k; bestCount = c }
	const rgb = best < 0 ? [0, 0, 0] : unpackRgb(best)
	return { lab: centre, hex: "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("") }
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
		let remainderArea = 0
		for (let i = 0; i < remainder.length; i++) remainderArea += remainder[i]
		const remainderRead = remainderArea > 0 ? colourRead(remainder, raster) : null
		const candidates = [
			...reading.attempts.filter((a) => a.extensive && !reading.components.includes(a)).map((a) => ({ source: "attempt", support: a.claim })),
			...pieces(remainder, w, h).map((p) => ({ source: "piece", support: p })),
		]
		const geos = candidates.map((c) => supportGeometry(c.support, w, h))
		let index = -1, rule = "reach"
		for (let i = 0; i < candidates.length; i++) { const g = geos[i]; if (g.thickness < RETREAT_THICKNESS_MIN || g.reach < RETREAT_REACH_MIN) continue; if (index < 0 || g.reach > geos[index].reach) index = i }
		if (index < 0) { rule = "area"; for (let i = 0; i < candidates.length; i++) { const g = geos[i]; if (g.thickness < RETREAT_THICKNESS_MIN) continue; if (index < 0 || g.areaFraction > geos[index].areaFraction) index = i } }
		const chosen = index < 0 ? null : { source: candidates[index].source, rule, ...geos[index], read: colourRead(candidates[index].support, raster).hex }
		const row = {
			image: rel, retreat: reading.retreat, accepted: reading.components.length,
			remainderArea: +(remainderArea / (w * h)).toFixed(3), remainderRead: remainderRead?.hex ?? null,
			candidates: candidates.length,
			chosen,
			properPart: chosen !== null && remainderArea > 0 ? chosen.areaFraction <= 0.8 * (remainderArea / (w * h)) : false,
			all: geos.map((g, i) => ({ source: candidates[i].source, reach: +g.reach.toFixed(3), thickness: +g.thickness.toFixed(3), enclosure: +g.enclosure.toFixed(3), area: +g.areaFraction.toFixed(3) })),
		}
		process.stdout.write(JSON.stringify(row) + "\n")
	} catch (error) {
		process.stdout.write(JSON.stringify({ image: rel, error: String(error).slice(0, 200) }) + "\n")
	}
}

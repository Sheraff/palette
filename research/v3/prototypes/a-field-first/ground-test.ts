/**
 * Arm A — ground-test experiment (pre-registration 1 in STATE.md).
 *
 * For every cover in the given set files, run P5's component reading and evaluate three rules for
 * "which component is the ground": R0 (P5: most extensive accepted), R1 (reach × thickness),
 * R2 (enclosure + girth). Prints one JSON line per cover with every component's geometry and each
 * rule's pick, plus a summary table on stderr. Diagnostic only — nothing here is published.
 *
 * Usage, from `research/v3`:
 *     node --experimental-strip-types prototypes/a-field-first/ground-test.ts <set.txt>... > out.jsonl
 */

import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { okLabToRgb } from "../../src/contract/color.ts"
import type { OkLab } from "../../src/contract/types.ts"
import { decodeAndInventory } from "./src/decode.ts"
import { fitFieldComponents } from "./src/fieldfit.ts"
import type { FieldComponent } from "./src/components.ts"

// [HELD] — pre-registration 1 constants; experiment-only, not in the candidate.
const THICKNESS_MIN = 1 / 8
const REACH_MIN = 0.05
const REACH_TIE = 0.02
const GIRTH_MIN = 0.15
const ENCLOSURE_TIE = 0.05

const REPO_ROOT = resolve(import.meta.dirname, "../../../..")

type Geometry = Readonly<{
	depth: number
	accepted: boolean
	extensive: boolean
	supportFraction: number
	seedHex: string
	reach: number
	thickness: number
	enclosure: number
	girth: number
	largestSupportFraction: number
}>

function hexOf(lab: OkLab): string {
	const [r, g, b] = okLabToRgb(lab)
	return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
}

/** Largest 4-connected component of a binary mask; returns its mask and pixel count. */
function largestComponent(mask: Uint8Array, w: number, h: number): { mask: Uint8Array; count: number } {
	const label = new Int32Array(w * h).fill(-1)
	const stack = new Int32Array(w * h)
	let best = -1
	let bestCount = 0
	let next = 0
	for (let start = 0; start < w * h; start++) {
		if (mask[start] !== 1 || label[start] !== -1) continue
		let top = 0
		stack[top++] = start
		label[start] = next
		let count = 0
		while (top > 0) {
			const p = stack[--top]
			count++
			const x = p % w
			const y = (p - x) / w
			if (x > 0 && mask[p - 1] === 1 && label[p - 1] === -1) { label[p - 1] = next; stack[top++] = p - 1 }
			if (x < w - 1 && mask[p + 1] === 1 && label[p + 1] === -1) { label[p + 1] = next; stack[top++] = p + 1 }
			if (y > 0 && mask[p - w] === 1 && label[p - w] === -1) { label[p - w] = next; stack[top++] = p - w }
			if (y < h - 1 && mask[p + w] === 1 && label[p + w] === -1) { label[p + w] = next; stack[top++] = p + w }
		}
		if (count > bestCount) { bestCount = count; best = next }
		next++
	}
	const out = new Uint8Array(w * h)
	if (best >= 0) for (let i = 0; i < w * h; i++) if (label[i] === best) out[i] = 1
	return { mask: out, count: bestCount }
}

/** Exact squared Euclidean distance to the nearest 0 pixel (Felzenszwalb–Huttenlocher). */
function edtSquared(mask: Uint8Array, w: number, h: number): Float64Array {
	const INF = 1e20
	const f = new Float64Array(w * h)
	for (let i = 0; i < w * h; i++) f[i] = mask[i] === 1 ? INF : 0
	const dt1 = (src: Float64Array, n: number, stride: number, offset: number, dst: Float64Array) => {
		const v = new Int32Array(n)
		const z = new Float64Array(n + 1)
		let k = 0
		v[0] = 0
		z[0] = -INF
		z[1] = INF
		const g = (i: number) => src[offset + i * stride]
		for (let q = 1; q < n; q++) {
			let s = ((g(q) + q * q) - (g(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k])
			while (s <= z[k]) {
				k--
				s = ((g(q) + q * q) - (g(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k])
			}
			k++
			v[k] = q
			z[k] = s
			z[k + 1] = INF
		}
		k = 0
		for (let q = 0; q < n; q++) {
			while (z[k + 1] < q) k++
			dst[offset + q * stride] = (q - v[k]) * (q - v[k]) + g(v[k])
		}
	}
	const tmp = new Float64Array(w * h)
	for (let x = 0; x < w; x++) dt1(f, h, w, x, tmp)
	const out = new Float64Array(w * h)
	for (let y = 0; y < h; y++) dt1(tmp, w, 1, y * w, out)
	// Pixels on the image border count the border as complement: clamp by distance to the edge.
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const e = Math.min(x + 1, y + 1, w - x, h - y)
		const i = y * w + x
		if (out[i] > e * e) out[i] = e * e
	}
	return out
}

/** Fraction of non-claim pixels a 4-connected flood from the border (through non-claim) cannot reach. */
function enclosure(claim: Uint8Array, w: number, h: number): number {
	const seen = new Uint8Array(w * h)
	const stack = new Int32Array(w * h)
	let top = 0
	const push = (p: number) => { if (claim[p] !== 1 && seen[p] === 0) { seen[p] = 1; stack[top++] = p } }
	for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x) }
	for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1) }
	let reached = 0
	while (top > 0) {
		const p = stack[--top]
		reached++
		const x = p % w
		const y = (p - x) / w
		if (x > 0) push(p - 1)
		if (x < w - 1) push(p + 1)
		if (y > 0) push(p - w)
		if (y < h - 1) push(p + w)
	}
	let complement = 0
	for (let i = 0; i < w * h; i++) if (claim[i] !== 1) complement++
	return complement === 0 ? 0 : 1 - reached / complement
}

function geometry(c: FieldComponent, w: number, h: number): Geometry {
	const { mask, count } = largestComponent(c.claim, w, h)
	let border = 0
	let borderCovered = 0
	for (let x = 0; x < w; x++) {
		border += 2
		if (mask[x] === 1) borderCovered++
		if (mask[(h - 1) * w + x] === 1) borderCovered++
	}
	for (let y = 1; y < h - 1; y++) {
		border += 2
		if (mask[y * w] === 1) borderCovered++
		if (mask[y * w + w - 1] === 1) borderCovered++
	}
	const d2 = edtSquared(mask, w, h)
	let max = 0
	for (let i = 0; i < w * h; i++) if (d2[i] > max) max = d2[i]
	const maxDist = Math.sqrt(max)
	let claimArea = 0
	for (let i = 0; i < w * h; i++) if (c.claim[i] === 1) claimArea++
	return {
		depth: c.depth,
		accepted: c.extensive && c.smooth && !c.inkLike,
		extensive: c.extensive,
		supportFraction: c.supportFraction,
		seedHex: hexOf(c.seed),
		reach: border === 0 ? 0 : borderCovered / border,
		thickness: maxDist / Math.min(w, h),
		enclosure: enclosure(c.claim, w, h),
		girth: claimArea === 0 ? 0 : maxDist / Math.sqrt(claimArea),
		largestSupportFraction: count / (w * h),
	}
}

function pickR1(gs: Geometry[]): number {
	let best = -1
	for (let i = 0; i < gs.length; i++) {
		const g = gs[i]
		if (g.thickness < THICKNESS_MIN || g.reach < REACH_MIN) continue
		if (best < 0) { best = i; continue }
		const b = gs[best]
		if (g.reach > b.reach + REACH_TIE) best = i
		else if (Math.abs(g.reach - b.reach) <= REACH_TIE && g.thickness > b.thickness) best = i
	}
	return best
}

function pickR2(gs: Geometry[]): number {
	let best = -1
	for (let i = 0; i < gs.length; i++) {
		const g = gs[i]
		if (g.girth < GIRTH_MIN) continue
		if (best < 0) { best = i; continue }
		const b = gs[best]
		if (g.enclosure > b.enclosure + ENCLOSURE_TIE) best = i
		else if (Math.abs(g.enclosure - b.enclosure) <= ENCLOSURE_TIE && g.supportFraction > b.supportFraction) best = i
	}
	return best
}

async function main() {
	const paths: string[] = []
	for (const setFile of process.argv.slice(2)) {
		const text = await readFile(resolve(setFile), "utf8")
		for (const line of text.split("\n")) {
			const t = line.trim()
			if (t && !t.startsWith("#")) paths.push(t)
		}
	}
	const summary: string[] = []
	for (const rel of paths) {
		const abs = resolve(REPO_ROOT, rel)
		const started = performance.now()
		try {
			const { raster } = await decodeAndInventory(abs)
			const reading = fitFieldComponents(raster)
			const pool: FieldComponent[] = [
				...reading.components,
				...reading.attempts.filter((a) => a.extensive && !reading.components.includes(a)),
			]
			const gs = pool.map((c) => geometry(c, raster.width, raster.height))
			const r0 = pool.findIndex((c) => reading.components[0] === c)
			const r1 = pickR1(gs)
			const r2 = pickR2(gs)
			const row = {
				image: rel,
				width: raster.width,
				height: raster.height,
				retreat: reading.retreat,
				components: gs,
				picks: { R0: r0, R1: r1, R2: r2 },
				ms: Math.round(performance.now() - started),
			}
			process.stdout.write(JSON.stringify(row) + "\n")
			const hx = (i: number) => (i >= 0 ? gs[i].seedHex : "—")
			summary.push(`${rel.slice(-44).padStart(44)}  n=${gs.length}  R0 ${hx(r0)}  R1 ${hx(r1)}  R2 ${hx(r2)}  ${row.ms}ms`)
		} catch (error) {
			process.stdout.write(JSON.stringify({ image: rel, error: String(error) }) + "\n")
			summary.push(`${rel.slice(-44).padStart(44)}  ERROR ${String(error).slice(0, 80)}`)
		}
	}
	process.stderr.write(summary.join("\n") + "\n")
}

await main()

// PROVENANCE: copied from Arm B worktree .worktrees/b-tree-first (branch proto3/b-tree-first, commit 8bd84622)
// source: research/v3/prototypes/b-tree-first/src/pipeline.ts (decode, unpack, ColorCloud,
// cloudFromCounts, representativeColor), which is itself P2's (.worktrees/p2-tree, commit 538fc34a,
// research/v3/prototypes/p2-tree/tos/pipeline.ts). Verbatim unless an "O-EDIT" comment says otherwise.
/**
 * O-EDIT: bounded discovery removed. The oracle arm runs at native resolution only, because the SAM
 * masks it reads are stored at native resolution (measured: all 142 eval-142 covers have
 * `mask_width x mask_height` exactly equal to the header dimensions). Nothing downscales, so no
 * publication snapping is needed — every representative triple is already a native pixel.
 *
 * O-EDIT: the tree helpers, stability and distance-field sections of Arm B's file are not carried;
 * this arm has no tree.
 */
import sharp from "sharp"
import { rgbToOkLab } from "../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../src/contract/types.ts"
import { LARGEST_SAME_COLOR_BAR, L_LEVEL_COUNT, REPR_CANDIDATE_LIMIT } from "./constants.ts"
import { regionBarOfLab } from "./fast-bar.ts"

/** Thrown when the input is one the contract refuses. Surfaces as a failed row, never a silent skip. */
export class OracleCandidateError extends Error {
	override readonly name = "OracleCandidateError"
}

export type DecodedImage = Readonly<{
	width: number
	height: number
	format: string
	/** `r << 16 | g << 8 | b` per pixel, raster order. */
	packed: Int32Array
	/** Quantised OKLab lightness per pixel, raster order, in `[0, L_LEVEL_COUNT)`. */
	levels: Int32Array
	/** OKLab per pixel (L, a, b interleaved), float32, raster order. */
	lab: Float32Array
}>

/** Unpack a colour packed as `r << 16 | g << 8 | b`. */
export function unpack(packed: number): Rgb8 {
	return [(packed >> 16) & 0xff, (packed >> 8) & 0xff, packed & 0xff]
}

export function packOf(rgb: Rgb8): number {
	return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}

/**
 * Decode at native resolution, refuse transparency, quantise L. Dimensions come from the header,
 * never the filename. A genuinely transparent pixel is refused rather than flattened
 * (`PHASE_0_DECISIONS.md` §4 invariant 5); an alpha channel that is uniformly opaque is not
 * transparency.
 */
export async function decodeImage(imagePath: string): Promise<DecodedImage> {
	const image = sharp(imagePath)
	const metadata = await image.metadata()
	if (metadata.width === undefined || metadata.height === undefined) {
		throw new OracleCandidateError(`no header dimensions for ${imagePath}`)
	}
	const { data, info } = await sharp(imagePath).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true })
	const channels = info.channels
	if (channels !== 3 && channels !== 4) throw new OracleCandidateError(`unsupported channel count ${channels} for ${imagePath}`)
	if (info.width !== metadata.width || info.height !== metadata.height) {
		throw new OracleCandidateError(`decoder returned ${info.width}x${info.height} for ${imagePath} but the header says ${metadata.width}x${metadata.height}`)
	}

	const pixelCount = info.width * info.height
	const packed = new Int32Array(pixelCount)
	const levels = new Int32Array(pixelCount)
	const lab = new Float32Array(pixelCount * 3)
	const cacheKeys = new Int32Array(65536).fill(-1)
	const cacheLabs = new Float32Array(65536 * 3)

	for (let pixel = 0, offset = 0; pixel < pixelCount; pixel += 1, offset += channels) {
		if (channels === 4 && data[offset + 3] !== 255) {
			throw new OracleCandidateError(`${imagePath} has at least one transparent pixel; the contract refuses transparent input`)
		}
		const color = (data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2]
		packed[pixel] = color
		const slot = ((color * 2654435761) >>> 16) & 65535
		let l: number
		let a: number
		let b: number
		if (cacheKeys[slot] === color) {
			l = cacheLabs[slot * 3]
			a = cacheLabs[slot * 3 + 1]
			b = cacheLabs[slot * 3 + 2]
		} else {
			const value = rgbToOkLab(unpack(color))
			l = Math.fround(value[0])
			a = Math.fround(value[1])
			b = Math.fround(value[2])
			cacheKeys[slot] = color
			cacheLabs[slot * 3] = l
			cacheLabs[slot * 3 + 1] = a
			cacheLabs[slot * 3 + 2] = b
		}
		lab[pixel * 3] = l
		lab[pixel * 3 + 1] = a
		lab[pixel * 3 + 2] = b
		const clamped = l < 0 ? 0 : l > 1 ? 1 : l
		levels[pixel] = Math.round(clamped * (L_LEVEL_COUNT - 1))
	}
	return { width: info.width, height: info.height, format: metadata.format ?? "unknown", packed, levels, lab }
}

// ---------------------------------------------------------------------------------------------
// The representative colour of a pixel population (verbatim rule, Arm B / P2 `SPEC.md`)
// ---------------------------------------------------------------------------------------------

export type ColorCloud = Readonly<{ colors: Int32Array; counts: Int32Array; total: number }>

export function cloudFromCounts(counts: Map<number, number>): ColorCloud {
	const colors = Int32Array.from(counts.keys()).sort()
	const tallies = new Int32Array(colors.length)
	let total = 0
	for (let index = 0; index < colors.length; index += 1) {
		const count = counts.get(colors[index]) ?? 0
		tallies[index] = count
		total += count
	}
	return { colors, counts: tallies, total }
}

/**
 * Bar-density mode: the OKLab location maximising the population's colour mass within one
 * same-colour bar; the published triple is the population's own triple nearest the mean of the
 * pixels within one bar of it. Candidate locations are the population's own triples; mass is summed
 * under `sameColorBar()`; ties break on lexicographic RGB. **The result is always an exact pixel of
 * the population**, which is what invariant 2 checks.
 */
export function representativeColor(cloud: ColorCloud): Rgb8 {
	if (cloud.colors.length === 0) throw new OracleCandidateError("a population with no pixels has no representative colour")
	if (cloud.colors.length === 1) return unpack(cloud.colors[0])

	const labs = new Float64Array(cloud.colors.length * 3)
	for (let index = 0; index < cloud.colors.length; index += 1) {
		const lab = rgbToOkLab(unpack(cloud.colors[index]))
		labs[index * 3] = lab[0]
		labs[index * 3 + 1] = lab[1]
		labs[index * 3 + 2] = lab[2]
	}
	const labAt = (index: number): OkLab => [labs[index * 3], labs[index * 3 + 1], labs[index * 3 + 2]]

	const cell = LARGEST_SAME_COLOR_BAR
	const buckets = new Map<string, number[]>()
	const keyOf = (lab: OkLab): string => `${Math.floor(lab[0] / cell)},${Math.floor(lab[1] / cell)},${Math.floor(lab[2] / cell)}`
	for (let index = 0; index < cloud.colors.length; index += 1) {
		const key = keyOf(labAt(index))
		const bucket = buckets.get(key)
		if (bucket === undefined) buckets.set(key, [index])
		else bucket.push(index)
	}
	const neighboursOf = (lab: OkLab): number[] => {
		const baseL = Math.floor(lab[0] / cell)
		const baseA = Math.floor(lab[1] / cell)
		const baseB = Math.floor(lab[2] / cell)
		const found: number[] = []
		for (let dl = -1; dl <= 1; dl += 1) for (let da = -1; da <= 1; da += 1) for (let db = -1; db <= 1; db += 1) {
			const bucket = buckets.get(`${baseL + dl},${baseA + da},${baseB + db}`)
			if (bucket !== undefined) found.push(...bucket)
		}
		return found
	}

	const candidates = Array.from({ length: cloud.colors.length }, (_unused, index) => index)
	candidates.sort((first, second) => cloud.counts[second] - cloud.counts[first] || cloud.colors[first] - cloud.colors[second])
	const considered = candidates.slice(0, REPR_CANDIDATE_LIMIT)

	const regionBar = new Float64Array(cloud.colors.length)
	for (let index = 0; index < cloud.colors.length; index += 1) regionBar[index] = regionBarOfLab(labAt(index))
	const dist = (i: number, j: number): number => Math.hypot(labs[i * 3] - labs[j * 3], labs[i * 3 + 1] - labs[j * 3 + 1], labs[i * 3 + 2] - labs[j * 3 + 2])

	let bestIndex = considered[0]
	let bestMass = -1
	for (const index of considered) {
		let mass = 0
		for (const other of neighboursOf(labAt(index))) {
			if (dist(index, other) < Math.max(regionBar[index], regionBar[other])) mass += cloud.counts[other]
		}
		if (mass > bestMass || (mass === bestMass && cloud.colors[index] < cloud.colors[bestIndex])) {
			bestMass = mass
			bestIndex = index
		}
	}
	// Mean of the members within one bar of the mode, then the nearest member triple to that mean.
	let sumL = 0
	let sumA = 0
	let sumB = 0
	let weight = 0
	for (const other of neighboursOf(labAt(bestIndex))) {
		if (dist(bestIndex, other) >= Math.max(regionBar[bestIndex], regionBar[other])) continue
		sumL += labs[other * 3] * cloud.counts[other]
		sumA += labs[other * 3 + 1] * cloud.counts[other]
		sumB += labs[other * 3 + 2] * cloud.counts[other]
		weight += cloud.counts[other]
	}
	if (weight === 0) return unpack(cloud.colors[bestIndex])
	const mean: OkLab = [sumL / weight, sumA / weight, sumB / weight]
	let winner = bestIndex
	let best = Number.POSITIVE_INFINITY
	for (let index = 0; index < cloud.colors.length; index += 1) {
		const d = Math.hypot(labs[index * 3] - mean[0], labs[index * 3 + 1] - mean[1], labs[index * 3 + 2] - mean[2])
		if (d < best || (d === best && cloud.colors[index] < cloud.colors[winner])) {
			best = d
			winner = index
		}
	}
	return unpack(cloud.colors[winner])
}

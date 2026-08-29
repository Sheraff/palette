// PROVENANCE: copied from P2 worktree .worktrees/p2-tree (branch proto/p2-tree, commit 538fc34a)
// source: research/v3/prototypes/p2-tree/tos/pipeline.ts (lines 74-514: decode, tree helpers, stability, representative colour, distance field) — kept verbatim unless a "B-EDIT" comment says otherwise.
/**
 * B-EDIT: trimmed to the primitives Arm B keeps. P2's parse (field verdict, ground chain, role
 * rankings) is deliberately NOT carried — Arm B replaces retention (`retention.ts`), the unit of
 * decision (`pigments.ts`), the canvas (`canvas.ts`), the field form (`field.ts`) and the seating
 * (`seating.ts`).
 */
import sharp from "sharp"
import { okLabDistance, rgbToOkLab } from "../../../../src/contract/color.ts"
import type { OkLab, Rgb8 } from "../../../../src/contract/types.ts"
import { regionBarOfLab } from "./fast-bar.ts"
import { LARGEST_SAME_COLOR_BAR, L_LEVEL_COUNT, MIN_NODE_AREA_FRACTION, REPR_CANDIDATE_LIMIT, STABILITY_WINDOW_LEVELS } from "./constants.ts"
import type { ShapeTree } from "./tree.ts"

/** Thrown when the input is one the contract refuses. Surfaces as a failed row, never a silent skip. */
export class TosCandidateError extends Error {
	override readonly name = "TosCandidateError"
}

export type DecodedImage = Readonly<{
	width: number
	height: number
	format: string
	/** `r << 16 | g << 8 | b` per pixel, raster order. */
	packed: Int32Array
	/** Quantised OKLab lightness per pixel, raster order, in `[0, L_LEVEL_COUNT)`. */
	levels: Int32Array
	/** OKLab per pixel (L, a, b interleaved), float32, raster order. B-EDIT: shared table, no per-stage caches. */
	lab: Float32Array
	/**
	 * B-EDIT (bounded discovery): when the decode was downscaled for structure discovery, the native
	 * raster and, per native pixel, the index of the discovery pixel it maps to. Publication snaps to
	 * these pixels; nothing above them is ever published. Absent when no downscale happened.
	 */
	full?: Readonly<{ width: number; height: number; packed: Int32Array; toDiscovery: Int32Array }>
}>

/** Unpack a colour packed as `r << 16 | g << 8 | b`. */
export function unpack(packed: number): Rgb8 {
	return [(packed >> 16) & 0xff, (packed >> 8) & 0xff, packed & 0xff]
}

/**
 * Decode at native resolution, refuse transparency, quantise L.
 *
 * Dimensions come from the header, never the filename (`CONVENTIONS.md`: 719 AVIFs in the corpus
 * disagree with their own names). A genuinely transparent pixel is refused rather than flattened onto
 * an invented matte (`PHASE_0_DECISIONS.md` §4 invariant 5); an alpha channel that is uniformly
 * opaque is not transparency.
 *
 * The 8-bit sRGB → OKLab L map is tabulated over the 16.7M possible triples lazily, per distinct
 * colour, rather than per pixel: covers repeat colours heavily and the cube roots are the expensive
 * part of the pass.
 */
export async function decodeImage(imagePath: string, discoveryMaxEdge: number = Number.POSITIVE_INFINITY): Promise<DecodedImage> {
	const image = sharp(imagePath)
	const metadata = await image.metadata()
	if (metadata.width === undefined || metadata.height === undefined) {
		throw new TosCandidateError(`no header dimensions for ${imagePath}`)
	}

	// B-EDIT (bounded discovery): the native raster is always decoded (it is what gets published and
	// what invariant 2 checks); when its long edge exceeds `discoveryMaxEdge` a downscaled copy is
	// decoded beside it and every stage below runs on the copy. Scale-free statistics make the copy a
	// legitimate place to read *structure*; colours are never read from it for publication.
	const nativeRaw = await sharp(imagePath).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true })
	const longEdge = Math.max(metadata.width, metadata.height)
	const downscaled = longEdge > discoveryMaxEdge
	const { data, info } = downscaled
		? await sharp(imagePath).resize({ width: metadata.width >= metadata.height ? discoveryMaxEdge : undefined, height: metadata.height > metadata.width ? discoveryMaxEdge : undefined, fit: "inside", kernel: "lanczos3" }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true })
		: nativeRaw
	const channels = info.channels
	if (channels !== 3 && channels !== 4) {
		throw new TosCandidateError(`unsupported channel count ${channels} for ${imagePath}`)
	}
	if (!downscaled && (info.width !== metadata.width || info.height !== metadata.height)) {
		throw new TosCandidateError(
			`decoder returned ${info.width}x${info.height} for ${imagePath} but the header says ${metadata.width}x${metadata.height}`,
		)
	}

	const pixelCount = info.width * info.height
	const packed = new Int32Array(pixelCount)
	const levels = new Int32Array(pixelCount)
	// B-EDIT (memory): per-pixel OKLab in one Float32Array, shared by every later stage. Per-colour
	// `Map` caches (one per stage) ran a 3000² photo out of a 4 GB heap; a flat table is 12 B/pixel.
	const lab = new Float32Array(pixelCount * 3)
	// A small direct-mapped cache keyed on the packed triple keeps the cube roots off repeated colours
	// without a Map: 2^16 slots, collision = recompute.
	const cacheKeys = new Int32Array(65536).fill(-1)
	const cacheLabs = new Float32Array(65536 * 3)

	for (let pixel = 0, offset = 0; pixel < pixelCount; pixel += 1, offset += channels) {
		if (channels === 4 && data[offset + 3] !== 255) {
			throw new TosCandidateError(
				`${imagePath} has at least one transparent pixel; the contract refuses transparent input`,
			)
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
			// Rounded to float32 on the miss path too, so a colour's level and lab never depend on
			// whether it was served from the cache.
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

	if (!downscaled) return { width: info.width, height: info.height, format: metadata.format ?? "unknown", packed, levels, lab }

	// Native view: exact pixels, transparency refused, plus the map onto the discovery raster.
	const nativeChannels = nativeRaw.info.channels
	const nativeCount = nativeRaw.info.width * nativeRaw.info.height
	const nativePacked = new Int32Array(nativeCount)
	const toDiscovery = new Int32Array(nativeCount)
	const sx = info.width / nativeRaw.info.width
	const sy = info.height / nativeRaw.info.height
	for (let y = 0, pixel = 0, offset = 0; y < nativeRaw.info.height; y += 1) {
		const dy = Math.min(info.height - 1, Math.floor((y + 0.5) * sy))
		for (let x = 0; x < nativeRaw.info.width; x += 1, pixel += 1, offset += nativeChannels) {
			if (nativeChannels === 4 && nativeRaw.data[offset + 3] !== 255) {
				throw new TosCandidateError(`${imagePath} has at least one transparent pixel; the contract refuses transparent input`)
			}
			nativePacked[pixel] = (nativeRaw.data[offset] << 16) | (nativeRaw.data[offset + 1] << 8) | nativeRaw.data[offset + 2]
			toDiscovery[pixel] = dy * info.width + Math.min(info.width - 1, Math.floor((x + 0.5) * sx))
		}
	}
	return {
		width: info.width,
		height: info.height,
		format: metadata.format ?? "unknown",
		packed,
		levels,
		lab,
		full: { width: nativeRaw.info.width, height: nativeRaw.info.height, packed: nativePacked, toDiscovery },
	}
}

// ---------------------------------------------------------------------------------------------
// Tree navigation helpers
// ---------------------------------------------------------------------------------------------

/** Children of every node, in increasing id order, as a compressed adjacency list. */
export type Children = Readonly<{ offsets: Int32Array; ids: Int32Array }>

export function childrenOf(tree: ShapeTree): Children {
	const counts = new Int32Array(tree.nodeCount)
	for (let nodeId = 1; nodeId < tree.nodeCount; nodeId += 1) counts[tree.nodeParent[nodeId]] += 1
	const offsets = new Int32Array(tree.nodeCount + 1)
	for (let nodeId = 0; nodeId < tree.nodeCount; nodeId += 1) offsets[nodeId + 1] = offsets[nodeId] + counts[nodeId]
	const cursor = offsets.slice(0, tree.nodeCount)
	const ids = new Int32Array(tree.nodeCount - 1 > 0 ? tree.nodeCount - 1 : 0)
	for (let nodeId = 1; nodeId < tree.nodeCount; nodeId += 1) {
		const parentId = tree.nodeParent[nodeId]
		ids[cursor[parentId]] = nodeId
		cursor[parentId] += 1
	}
	return { offsets, ids }
}

/** Euler-tour intervals, so "is m inside n's shape" is two comparisons rather than a walk. */
export function eulerTour(tree: ShapeTree, children: Children): Readonly<{ enter: Int32Array; exit: Int32Array }> {
	const enter = new Int32Array(tree.nodeCount)
	const exit = new Int32Array(tree.nodeCount)
	const stack = [tree.rootId]
	const cursor = children.offsets.slice(0, tree.nodeCount)
	let clock = 0
	enter[tree.rootId] = clock
	clock += 1
	while (stack.length > 0) {
		const nodeId = stack[stack.length - 1]
		if (cursor[nodeId] < children.offsets[nodeId + 1]) {
			const childId = children.ids[cursor[nodeId]]
			cursor[nodeId] += 1
			enter[childId] = clock
			clock += 1
			stack.push(childId)
		} else {
			exit[nodeId] = clock
			stack.pop()
		}
	}
	return { enter, exit }
}

// ---------------------------------------------------------------------------------------------
// Stability
// ---------------------------------------------------------------------------------------------

export type Stability = Readonly<{
	/** `|ΔA| / (A · Δλ)` against the nearest ancestor at least `STABILITY_WINDOW_LEVELS` away. */
	growth: Float64Array
	/** The retained node ids, ascending. Local minima of `growth` along a branch, above the grain. */
	retained: number[]
	/** For every node, the nearest retained ancestor-or-self. */
	retainedAncestor: Int32Array
}>

/**
 * MSER-style stability (arm-b′ §2.2): keep the nodes whose area barely changes as the level moves.
 *
 * A node's area derivative is measured against the nearest ancestor at least one same-colour bar away
 * in level units — `STABILITY_WINDOW_LEVELS`, which is the bar and not a free number. A node is
 * retained when its growth is a **local minimum** along its branch: no worse than its parent's and no
 * worse than its main child's, where the main child is the largest by shape area (ties: lower id,
 * which is the flood order, which is the raster scan). The root is always retained — it is the image
 * rectangle and something has to be.
 *
 * Two nodes whose shapes have the same area are the same region named twice; the deeper one is
 * dropped so the retained set is a set of distinct regions.
 */
export function selectStableNodes(tree: ShapeTree, children: Children): Stability {
	const totalArea = tree.width * tree.height
	const areaFloor = Math.max(1, Math.ceil(MIN_NODE_AREA_FRACTION * totalArea))

	const growth = new Float64Array(tree.nodeCount)
	for (let nodeId = 0; nodeId < tree.nodeCount; nodeId += 1) {
		const area = tree.nodeSubtreeArea[nodeId]
		if (area === 0) {
			growth[nodeId] = Number.POSITIVE_INFINITY
			continue
		}
		let ancestor = nodeId
		let span = 0
		while (ancestor !== tree.rootId && span < STABILITY_WINDOW_LEVELS) {
			ancestor = tree.nodeParent[ancestor]
			span = Math.abs(tree.nodeLevel[ancestor] - tree.nodeLevel[nodeId])
		}
		const window = Math.max(span, 1)
		growth[nodeId] = Math.abs(tree.nodeSubtreeArea[ancestor] - area) / (area * window)
	}

	const mainChild = new Int32Array(tree.nodeCount).fill(-1)
	for (let nodeId = 0; nodeId < tree.nodeCount; nodeId += 1) {
		let best = -1
		for (let index = children.offsets[nodeId]; index < children.offsets[nodeId + 1]; index += 1) {
			const childId = children.ids[index]
			if (best === -1 || tree.nodeSubtreeArea[childId] > tree.nodeSubtreeArea[best]) best = childId
		}
		mainChild[nodeId] = best
	}

	const retained: number[] = []
	const isRetained = new Uint8Array(tree.nodeCount)
	for (let nodeId = 0; nodeId < tree.nodeCount; nodeId += 1) {
		if (nodeId === tree.rootId) {
			isRetained[nodeId] = 1
			retained.push(nodeId)
			continue
		}
		if (tree.nodeSubtreeArea[nodeId] < areaFloor) continue
		const parentId = tree.nodeParent[nodeId]
		if (growth[nodeId] > growth[parentId]) continue
		const childId = mainChild[nodeId]
		if (childId !== -1 && tree.nodeSubtreeArea[childId] >= areaFloor && growth[nodeId] > growth[childId]) continue
		isRetained[nodeId] = 1
		retained.push(nodeId)
	}

	// Drop a retained node whose shape has the same area as its nearest retained ancestor's: same
	// pixel set, because a child's shape is contained in its parent's.
	const retainedAncestor = new Int32Array(tree.nodeCount)
	retainedAncestor[tree.rootId] = tree.rootId
	const survivors: number[] = []
	for (const nodeId of retained) {
		if (nodeId === tree.rootId) {
			survivors.push(nodeId)
			continue
		}
		let ancestor = tree.nodeParent[nodeId]
		while (isRetained[ancestor] === 0) ancestor = tree.nodeParent[ancestor]
		if (tree.nodeSubtreeArea[ancestor] === tree.nodeSubtreeArea[nodeId]) {
			isRetained[nodeId] = 0
			continue
		}
		survivors.push(nodeId)
	}
	for (let nodeId = 0; nodeId < tree.nodeCount; nodeId += 1) {
		retainedAncestor[nodeId] = isRetained[nodeId] === 1 ? nodeId : retainedAncestor[tree.nodeParent[nodeId]]
	}

	return { growth, retained: survivors, retainedAncestor }
}

// ---------------------------------------------------------------------------------------------
// The representative colour of a node
// ---------------------------------------------------------------------------------------------

/** A node's colours: distinct exact triples with their pixel counts, sorted by packed value. */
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
 * **The representative colour, by the spec's one rule for both P2 pipelines.**
 *
 * Bar-density mode: find the OKLab location that maximises the node's colour mass within one
 * same-colour bar, take the mean of the node's pixels within one bar of it, and publish the exact
 * triple in the node nearest that mean.
 *
 * Three details, all of them determinism:
 *
 *  - **The candidate locations are the node's own triples**, not the cells of a lattice. A lattice
 *    would put a bin edge back into a design whose whole robustness argument is that it has none.
 *  - **Mass is summed under `sameColorBar()`**, the contract's regional bar for that specific pair —
 *    the one ruler, no second radius. A uniform OKLab grid at `LARGEST_SAME_COLOR_BAR` is used only
 *    to *find* the neighbours to test; it is an index, and every pair it returns is still measured.
 *  - **Ties break on lexicographic RGB** at every step.
 *
 * This is `SPEC.md`'s rule and it **overrides arm-b′ §2.3's depth-weighted modal triple**, which
 * weights each pixel by its normalised distance to the node's complement. The deviation is recorded
 * in `NOTES.md`: the spec fixes one rule across both P2 pipelines so the two differ in their trees
 * and not in their colour-picking, which is the comparison cycle 1 is set up to make.
 */
export function representativeColor(cloud: ColorCloud): Rgb8 {
	if (cloud.colors.length === 0) throw new TosCandidateError("a node with no pixels has no representative colour")
	if (cloud.colors.length === 1) return unpack(cloud.colors[0])

	const labs = new Float64Array(cloud.colors.length * 3)
	for (let index = 0; index < cloud.colors.length; index += 1) {
		const lab = rgbToOkLab(unpack(cloud.colors[index]))
		labs[index * 3] = lab[0]
		labs[index * 3 + 1] = lab[1]
		labs[index * 3 + 2] = lab[2]
	}
	const labAt = (index: number): OkLab => [labs[index * 3], labs[index * 3 + 1], labs[index * 3 + 2]]

	// A uniform OKLab grid whose cell is the loosest measured bar, so every pair that could be within
	// *any* region's bar is in one of the 27 cells around the candidate. Lookup only.
	const cell = LARGEST_SAME_COLOR_BAR
	const buckets = new Map<string, number[]>()
	const keyOf = (lab: OkLab): string =>
		`${Math.floor(lab[0] / cell)},${Math.floor(lab[1] / cell)},${Math.floor(lab[2] / cell)}`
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
		for (let dl = -1; dl <= 1; dl += 1) {
			for (let da = -1; da <= 1; da += 1) {
				for (let db = -1; db <= 1; db += 1) {
					const bucket = buckets.get(`${baseL + dl},${baseA + da},${baseB + db}`)
					if (bucket !== undefined) found.push(...bucket)
				}
			}
		}
		return found
	}

	// Candidate locations: the most populous triples first, truncated for cost. Ties on count go to
	// the lexicographically smaller RGB, which is the ascending packed order the cloud is already in.
	const candidates = Array.from({ length: cloud.colors.length }, (_unused, index) => index)
	candidates.sort((first, second) => cloud.counts[second] - cloud.counts[first] || cloud.colors[first] - cloud.colors[second])
	const considered = candidates.slice(0, REPR_CANDIDATE_LIMIT)

	// B-EDIT (cost only, same rule): each triple's regional bar is computed once from its OKLab; a
	// pair's bar is the max of the two (`fast-bar.ts` = `sameColorBar` without the per-call
	// PaletteColor/hex/OKLab re-derivation, which was 85% of a 1280² run's CPU).
	const regionBar = new Float64Array(cloud.colors.length)
	for (let index = 0; index < cloud.colors.length; index += 1) regionBar[index] = regionBarOfLab(labAt(index))
	const dist = (i: number, j: number): number =>
		Math.hypot(labs[i * 3] - labs[j * 3], labs[i * 3 + 1] - labs[j * 3 + 1], labs[i * 3 + 2] - labs[j * 3 + 2])
	let bestIndex = considered[0]
	let bestMass = -1
	for (const index of considered) {
		const lab = labAt(index)
		const bar = regionBar[index]
		let mass = 0
		for (const other of neighboursOf(lab)) {
			if (dist(index, other) < Math.max(bar, regionBar[other])) mass += cloud.counts[other]
		}
		if (mass > bestMass || (mass === bestMass && cloud.colors[index] < cloud.colors[bestIndex])) {
			bestMass = mass
			bestIndex = index
		}
	}

	// The mean of the node's pixels within one bar of the mode.
	const modeLab = labAt(bestIndex)
	const modeBar = regionBar[bestIndex]
	let weight = 0
	let meanL = 0
	let meanA = 0
	let meanB = 0
	for (const other of neighboursOf(modeLab)) {
		if (dist(bestIndex, other) >= Math.max(modeBar, regionBar[other])) continue
		const count = cloud.counts[other]
		weight += count
		meanL += labs[other * 3] * count
		meanA += labs[other * 3 + 1] * count
		meanB += labs[other * 3 + 2] * count
	}
	if (weight === 0) return unpack(cloud.colors[bestIndex])
	const mean: OkLab = [meanL / weight, meanA / weight, meanB / weight]

	// The exact triple in the node nearest that mean. Never a colour the node does not contain.
	let nearest = 0
	let nearestDistance = Number.POSITIVE_INFINITY
	for (let index = 0; index < cloud.colors.length; index += 1) {
		const distance = okLabDistance(mean, labAt(index))
		if (distance < nearestDistance || (distance === nearestDistance && cloud.colors[index] < cloud.colors[nearest])) {
			nearestDistance = distance
			nearest = index
		}
	}
	return unpack(cloud.colors[nearest])
}

// ---------------------------------------------------------------------------------------------
// Inradius, for thinness
// ---------------------------------------------------------------------------------------------

/**
 * Felzenszwalb–Huttenlocher exact squared distance transform, one dimension, in place.
 *
 * The lower envelope of the parabolas `(q - p)² + f(p)`, computed in linear time. `vertices` holds
 * the parabolas currently on the envelope and `boundaries` the crossings between them.
 */
function distanceTransform1d(source: Float64Array, length: number, stride: number, offset: number, scratch: Float64Array): void {
	const vertices = new Int32Array(length)
	const boundaries = new Float64Array(length + 1)
	const at = (index: number): number => source[offset + index * stride]
	let k = 0
	vertices[0] = 0
	boundaries[0] = Number.NEGATIVE_INFINITY
	boundaries[1] = Number.POSITIVE_INFINITY
	for (let q = 1; q < length; q += 1) {
		let crossing = (at(q) + q * q - (at(vertices[k]) + vertices[k] * vertices[k])) / (2 * q - 2 * vertices[k])
		while (crossing <= boundaries[k]) {
			k -= 1
			crossing = (at(q) + q * q - (at(vertices[k]) + vertices[k] * vertices[k])) / (2 * q - 2 * vertices[k])
		}
		k += 1
		vertices[k] = q
		boundaries[k] = crossing
		boundaries[k + 1] = Number.POSITIVE_INFINITY
	}
	k = 0
	for (let q = 0; q < length; q += 1) {
		while (boundaries[k + 1] < q) k += 1
		const p = vertices[k]
		scratch[q] = (q - p) * (q - p) + at(p)
	}
	for (let q = 0; q < length; q += 1) source[offset + q * stride] = scratch[q]
}

/** A mask's exact squared Euclidean distance transform, over the mask padded by one on every side. */
export type DistanceField = Readonly<{ squared: Float64Array; width: number; height: number }>

/**
 * The exact squared Euclidean distance transform of a mask, padded by one on every side.
 *
 * The padding is what makes the frame count as outside: a region touching the image edge must not be
 * credited with unbounded thickness. Squared distances, because that is what the
 * Felzenszwalb–Huttenlocher pass produces and every consumer here either compares them (the ridge
 * test, which is monotone in the square) or takes one square root at the end.
 *
 * **One transform, two answers.** Cycle 2 needs both the inradius (thinness, arm-b′ §2.6) and the
 * median ridge distance (stroke width, arm-b §2.4) for every component. They are two readings of the
 * same field, and computing the field once is the difference between one distance transform per
 * component and two.
 */
export function distanceFieldOf(mask: Uint8Array, width: number, height: number): DistanceField {
	const paddedWidth = width + 2
	const paddedHeight = height + 2
	const squared = new Float64Array(paddedWidth * paddedHeight)
	const far = (paddedWidth + paddedHeight) ** 2
	for (let y = 0; y < paddedHeight; y += 1) {
		for (let x = 0; x < paddedWidth; x += 1) {
			const inside = y > 0 && x > 0 && y <= height && x <= width && mask[(y - 1) * width + (x - 1)] === 1
			squared[y * paddedWidth + x] = inside ? far : 0
		}
	}
	const scratch = new Float64Array(Math.max(paddedWidth, paddedHeight))
	for (let x = 0; x < paddedWidth; x += 1) distanceTransform1d(squared, paddedHeight, paddedWidth, x, scratch)
	for (let y = 0; y < paddedHeight; y += 1) distanceTransform1d(squared, paddedWidth, 1, y * paddedWidth, scratch)
	return { squared, width: paddedWidth, height: paddedHeight }
}

/**
 * The largest inscribed radius of a mask, in pixels, from an exact Euclidean distance transform.
 */
export function inradiusOf(mask: Uint8Array, width: number, height: number): number {
	return inradiusFromDistanceField(distanceFieldOf(mask, width, height))
}

/** The inradius read off an already-computed distance field. */
export function inradiusFromDistanceField(field: DistanceField): number {
	let best = 0
	for (let index = 0; index < field.squared.length; index += 1) if (field.squared[index] > best) best = field.squared[index]
	return Math.sqrt(best)
}

// ---------------------------------------------------------------------------------------------
// The parse
// ---------------------------------------------------------------------------------------------

export type FieldVerdict = "flat" | "laminar" | "partitioned" | "textured" | "unreadable"

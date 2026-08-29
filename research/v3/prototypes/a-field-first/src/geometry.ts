/**
 * Arm A — support geometry on binary masks: largest 4-connected component, exact squared
 * Euclidean distance transform, border reach, thickness, enclosure. All are functions of a
 * thresholded support, and are recorded as such (`STATE.md`): they are not area integrals.
 */

export function largestComponent(mask: Uint8Array, w: number, h: number): { mask: Uint8Array; count: number } {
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

/** Exact squared Euclidean distance to the nearest 0 pixel or image edge (Felzenszwalb–Huttenlocher). */
export function edtSquared(mask: Uint8Array, w: number, h: number): Float64Array {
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
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const e = Math.min(x + 1, y + 1, w - x, h - y)
		const i = y * w + x
		if (out[i] > e * e) out[i] = e * e
	}
	return out
}

export type SupportGeometry = Readonly<{
	/** fraction of image-border pixels covered by the largest 4-connected piece */
	reach: number
	/** max distance-to-complement of that piece ÷ image short side */
	thickness: number
	/** fraction of the pixels outside the support that a border flood through non-support cannot reach */
	enclosure: number
	/** largest piece's area fraction */
	pieceFraction: number
	/** whole support's area fraction */
	areaFraction: number
}>

export function supportGeometry(support: Uint8Array, w: number, h: number): SupportGeometry {
	const { mask, count } = largestComponent(support, w, h)
	let border = 0
	let covered = 0
	for (let x = 0; x < w; x++) {
		border += 2
		if (mask[x] === 1) covered++
		if (mask[(h - 1) * w + x] === 1) covered++
	}
	for (let y = 1; y < h - 1; y++) {
		border += 2
		if (mask[y * w] === 1) covered++
		if (mask[y * w + w - 1] === 1) covered++
	}
	const d2 = edtSquared(mask, w, h)
	let max = 0
	for (let i = 0; i < w * h; i++) if (d2[i] > max) max = d2[i]
	let area = 0
	for (let i = 0; i < w * h; i++) if (support[i] === 1) area++
	return {
		reach: border === 0 ? 0 : covered / border,
		thickness: Math.sqrt(max) / Math.min(w, h),
		enclosure: enclosure(support, w, h),
		pieceFraction: count / (w * h),
		areaFraction: area / (w * h),
	}
}

export function enclosure(support: Uint8Array, w: number, h: number): number {
	const seen = new Uint8Array(w * h)
	const stack = new Int32Array(w * h)
	let top = 0
	const push = (p: number) => { if (support[p] !== 1 && seen[p] === 0) { seen[p] = 1; stack[top++] = p } }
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
	for (let i = 0; i < w * h; i++) if (support[i] !== 1) complement++
	return complement === 0 ? 0 : 1 - reached / complement
}

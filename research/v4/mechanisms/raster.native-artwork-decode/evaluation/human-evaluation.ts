import { createHash } from "node:crypto"

import { NATIVE_ARTWORK_DECODE_MECHANISM_ID, NATIVE_ARTWORK_DECODE_REVISION } from "../src/index.ts"

export const DECODE_EVALUATION_QUESTION =
	"Does the result preserve the artwork's visible native orientation, dimensions, and color while making non-opaque refusal clear?"

export const DECODE_EVALUATION_FALSIFIER =
	"Any visible rotation, reflection, crop, resampling, color-management defect, opaque-image refusal, or successful publication of genuine transparency."

export const DECODE_DEFECT_LABELS = [
	"orientation",
	"dimensions-or-crop",
	"resampling",
	"color",
	"alpha-policy",
	"uninspectable",
] as const

export type DecodeDefectLabel = typeof DECODE_DEFECT_LABELS[number]
export type DecodeHumanVerdict = "pass" | "defect" | "unsure"

export interface DecodeHumanEvaluation {
	readonly artifactTypeId: "evaluation.raster.native-artwork-decode.v1"
	readonly mechanismId: typeof NATIVE_ARTWORK_DECODE_MECHANISM_ID
	readonly mechanismRevision: typeof NATIVE_ARTWORK_DECODE_REVISION
	readonly reviewerId: string
	readonly sourceImageId: string
	readonly subjectId: string
	readonly verdict: DecodeHumanVerdict
	readonly defectLabels: readonly DecodeDefectLabel[]
	readonly notes: string
}

export interface DecodeHumanScore {
	readonly artifactTypeId: "human-score.raster.native-artwork-decode.v1"
	readonly mechanismId: typeof NATIVE_ARTWORK_DECODE_MECHANISM_ID
	readonly mechanismRevision: typeof NATIVE_ARTWORK_DECODE_REVISION
	readonly scoreId: string
	readonly evaluations: number
	readonly decidedEvaluations: number
	readonly passes: number
	readonly defects: number
	readonly unsure: number
	readonly visibleDefectFreeRate: number | null
	readonly defectLabelCounts: Readonly<Record<DecodeDefectLabel, number>>
}

function assertNonempty(value: string, field: string): void {
	if (value.trim().length === 0) throw new TypeError(`${field} must not be empty`)
}

export function assertDecodeHumanEvaluation(evaluation: DecodeHumanEvaluation): void {
	if (evaluation.artifactTypeId !== "evaluation.raster.native-artwork-decode.v1"
		|| evaluation.mechanismId !== NATIVE_ARTWORK_DECODE_MECHANISM_ID
		|| evaluation.mechanismRevision !== NATIVE_ARTWORK_DECODE_REVISION) {
		throw new TypeError("Evaluation identity does not match this mechanism revision")
	}
	assertNonempty(evaluation.reviewerId, "reviewerId")
	assertNonempty(evaluation.sourceImageId, "sourceImageId")
	assertNonempty(evaluation.subjectId, "subjectId")
	if (!(["pass", "defect", "unsure"] as const).includes(evaluation.verdict)) {
		throw new TypeError("Unknown decode evaluation verdict")
	}
	const labels = new Set<DecodeDefectLabel>()
	for (const label of evaluation.defectLabels) {
		if (!DECODE_DEFECT_LABELS.includes(label)) throw new TypeError(`Unknown decode defect label ${label}`)
		if (labels.has(label)) throw new TypeError(`Duplicate decode defect label ${label}`)
		labels.add(label)
	}
	if (evaluation.verdict === "defect" && labels.size === 0) {
		throw new TypeError("A defect verdict must identify at least one defect label")
	}
	if (evaluation.verdict !== "defect" && labels.size !== 0) {
		throw new TypeError("Only defect verdicts may carry defect labels")
	}
}

export function scoreDecodeHumanEvaluations(
	evaluations: readonly DecodeHumanEvaluation[],
): DecodeHumanScore {
	const defectLabelCounts = Object.fromEntries(DECODE_DEFECT_LABELS.map((label) => [label, 0])) as Record<DecodeDefectLabel, number>
	let passes = 0
	let defects = 0
	let unsure = 0
	for (const evaluation of evaluations) {
		assertDecodeHumanEvaluation(evaluation)
		if (evaluation.verdict === "pass") passes++
		else if (evaluation.verdict === "defect") defects++
		else unsure++
		for (const label of evaluation.defectLabels) defectLabelCounts[label]++
	}
	const decidedEvaluations = passes + defects
	const canonicalEvaluations = [...evaluations]
		.map((evaluation) => ({ ...evaluation, defectLabels: [...evaluation.defectLabels].sort() }))
		.sort((left, right) => {
			const leftKey = `${left.sourceImageId}\0${left.subjectId}\0${left.reviewerId}`
			const rightKey = `${right.sourceImageId}\0${right.subjectId}\0${right.reviewerId}`
			return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0
		})
	const scoreId = createHash("sha256").update(JSON.stringify(canonicalEvaluations), "utf8").digest("hex")
	return {
		artifactTypeId: "human-score.raster.native-artwork-decode.v1",
		mechanismId: NATIVE_ARTWORK_DECODE_MECHANISM_ID,
		mechanismRevision: NATIVE_ARTWORK_DECODE_REVISION,
		scoreId: `decode-human-score-sha256:${scoreId}`,
		evaluations: evaluations.length,
		decidedEvaluations,
		passes,
		defects,
		unsure,
		visibleDefectFreeRate: decidedEvaluations === 0 ? null : passes / decidedEvaluations,
		defectLabelCounts,
	}
}

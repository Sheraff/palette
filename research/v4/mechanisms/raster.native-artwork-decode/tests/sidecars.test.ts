import assert from "node:assert/strict"
import { access, readFile } from "node:fs/promises"
import test from "node:test"

import {
	assertDecodeHumanEvaluation,
	scoreDecodeHumanEvaluations,
	type DecodeHumanEvaluation,
} from "../evaluation/human-evaluation.ts"
import { knownGoodDecodeFixtures } from "../fixtures/known-good.ts"
import { renderNativeArtworkDecodeReview } from "../visualization/render-review.ts"

const fixtures = new Map(knownGoodDecodeFixtures().map((fixture) => [fixture.id, fixture]))

function fixture(id: string) {
	const value = fixtures.get(id)
	assert.ok(value, `Missing fixture ${id}`)
	return value
}

function evaluation(
	overrides: Partial<DecodeHumanEvaluation> = {},
): DecodeHumanEvaluation {
	return {
		artifactTypeId: "evaluation.raster.native-artwork-decode.v1",
		mechanismId: "raster.native-artwork-decode",
		mechanismRevision: "raster.native-artwork-decode-v1",
		reviewerId: "reviewer-a",
		sourceImageId: "fixture:opaque-rgb-png",
		subjectId: "native-raster-sha256:subject",
		verdict: "pass",
		defectLabels: [],
		notes: "No visible custody defect.",
		...overrides,
	}
}

test("success visualization exposes source, product, custody, and evaluation controls", async () => {
	const html = await renderNativeArtworkDecodeReview(fixture("opaque-rgb-png").input)
	assert.match(html, /Native artwork decode/)
	assert.match(html, /Encoded source/)
	assert.match(html, /Product output/)
	assert.match(html, /native-raster-sha256:[0-9a-f]{64}/)
	assert.match(html, /Human evaluation/)
	assert.match(html, /Download evaluation JSON/)
	assert.match(html, /@media \(max-width: 760px\)/)
	const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
	assert.ok(script)
	assert.doesNotThrow(() => Function(script))
})

test("alpha visualization exposes refusal and transparency inspection", async () => {
	const html = await renderNativeArtworkDecodeReview(fixture("translucent-rgba-png").input)
	assert.match(html, /Product refusal/)
	assert.match(html, /alpha-refusal/)
	assert.match(html, /254 to 255/)
	assert.match(html, /checkerboard/)
	assert.doesNotMatch(html, /Decoded native opaque raster/)
})

test("human evaluation requires defect labels only for defect verdicts", () => {
	assert.doesNotThrow(() => assertDecodeHumanEvaluation(evaluation()))
	assert.doesNotThrow(() => assertDecodeHumanEvaluation(evaluation({
		verdict: "defect",
		defectLabels: ["orientation"],
	})))
	assert.throws(() => assertDecodeHumanEvaluation(evaluation({ verdict: "defect" })), /at least one defect label/)
	assert.throws(() => assertDecodeHumanEvaluation(evaluation({ defectLabels: ["color"] })), /Only defect verdicts/)
})

test("human score retains unsure reviews and per-defect counts", () => {
	const evaluations = [
		evaluation(),
		evaluation({ reviewerId: "reviewer-b", verdict: "defect", defectLabels: ["color", "alpha-policy"] }),
		evaluation({ reviewerId: "reviewer-c", verdict: "unsure" }),
	]
	const score = scoreDecodeHumanEvaluations(evaluations)
	assert.equal(score.evaluations, 3)
	assert.equal(score.decidedEvaluations, 2)
	assert.equal(score.passes, 1)
	assert.equal(score.defects, 1)
	assert.equal(score.unsure, 1)
	assert.equal(score.visibleDefectFreeRate, 0.5)
	assert.equal(score.defectLabelCounts.color, 1)
	assert.equal(score.defectLabelCounts["alpha-policy"], 1)
	assert.match(score.scoreId, /^decode-human-score-sha256:[0-9a-f]{64}$/)
	assert.equal(score.scoreId, scoreDecodeHumanEvaluations([...evaluations].reverse()).scoreId)
})

test("the local manifest registers independently available implementation sidecars", async () => {
	const root = new URL("..", import.meta.url)
	const manifest = JSON.parse(await readFile(new URL("mechanism.json", root), "utf8")) as {
		mechanismId: string
		status: string
		implementation: { available: boolean, entryPoint: string }
		sidecars: Record<string, { available?: boolean, protocolAvailable?: boolean, entryPoint: string, scoreAvailable?: boolean }>
	}
	assert.equal(manifest.mechanismId, "raster.native-artwork-decode")
	assert.equal(manifest.status, "implemented-awaiting-human-evaluation")
	assert.equal(manifest.implementation.available, true)
	assert.equal(manifest.sidecars.fixture.available, true)
	assert.equal(manifest.sidecars.visualization.available, true)
	assert.equal(manifest.sidecars.humanEvaluation.protocolAvailable, true)
	assert.equal(manifest.sidecars.humanEvaluation.scoreAvailable, false)
	await Promise.all([
		access(new URL(manifest.implementation.entryPoint, root)),
		...Object.values(manifest.sidecars).map((sidecar) => access(new URL(sidecar.entryPoint, root))),
	])
})

/**
 * Arm A — what the bounded-resolution mark read loses. For each cover given on the command line,
 * builds families from the mark read at FULL resolution and at the discovery bound (640), and
 * reports: family counts, eligible counts, how many eligible full-resolution families have no
 * bounded family within `sameColorBar(pair)` of their colour (the population lost), and the two
 * timings. Run from `research/v3`.
 */
import { resolve } from "node:path"
import { sameColorBar, okLabDistance } from "../../src/contract/color.ts"
import { DISCOVERY_MAX_EDGE } from "./candidate.ts"
import { decodeAndInventory } from "./src/decode.ts"
import { fitField, fitFieldComponents } from "./src/fieldfit.ts"
import { compositeFieldFit } from "./src/components.ts"
import { readMarks } from "./src/marks.ts"
import { buildFamilies } from "./src/figure.ts"

const REPO_ROOT = resolve(import.meta.dirname, "../../../..")
for (const rel of process.argv.slice(2)) {
	const abs = resolve(REPO_ROOT, rel)
	const full = await decodeAndInventory(abs)
	const t0 = performance.now()
	const fitF = fitField(full.raster)
	const readingF = fitF.noField ? fitFieldComponents(full.raster) : null
	const overlayF = readingF !== null && readingF.components.length > 0 ? compositeFieldFit(readingF, full.raster, fitF) : fitF
	const marksF = readMarks(full.raster, overlayF, readingF)
	const famF = buildFamilies(marksF, full.raster, fitF, full.inventory)
	const msF = Math.round(performance.now() - t0)

	const t1 = performance.now()
	const small = await decodeAndInventory(abs, DISCOVERY_MAX_EDGE)
	const fitS = fitField(small.raster)
	const readingS = fitS.noField ? fitFieldComponents(small.raster) : null
	const overlayS = readingS !== null && readingS.components.length > 0 ? compositeFieldFit(readingS, small.raster, fitS) : fitS
	const marksS = readMarks(small.raster, overlayS, readingS)
	const famS = buildFamilies(marksS, small.raster, fitS, full.inventory)
	const msS = Math.round(performance.now() - t1)

	const eligibleF = famF.filter((f) => f.eligible)
	const lost = eligibleF.filter((f) => !famS.some((s) => okLabDistance(s.lab, f.lab) < sameColorBar(s.color, f.color)))
	const lostEligible = lost.filter((f) => f.eligible)
	console.log(JSON.stringify({
		image: rel,
		size: [full.raster.width, full.raster.height],
		discovery: [small.raster.width, small.raster.height],
		fullMs: msF, boundedMs: msS,
		familiesFull: famF.length, eligibleFull: eligibleF.length,
		familiesBounded: famS.length, eligibleBounded: famS.filter((f) => f.eligible).length,
		lostEligible: lostEligible.length,
		lost: lostEligible.map((f) => ({ hex: f.color.hex, mass: +f.massFraction.toFixed(4), span: +f.span.toFixed(3), inkLike: f.inkLike })),
	}))
}

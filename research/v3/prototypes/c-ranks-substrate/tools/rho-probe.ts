/** Print the field-stage numbers (support ratio, explained fraction, collapse) for a list of covers. */
import { computeStages } from "../src/candidate.ts"
import { colorFromRgb } from "../../../src/contract/color.ts"
import { pixelRgb } from "../src/decode.ts"
for (const p of process.argv.slice(2)) {
	const { image, fit, field } = await computeStages(p)
	console.log(JSON.stringify({ file: p.slice(-24), size: `${image.width}x${image.height}`, explained: +fit.explained.toFixed(3), noField: field.noField, collapsed: field.collapsed, rho: +field.supportRatio.toFixed(3), profile: field.supportProfile.map((v) => Math.round(v)), bg: colorFromRgb(pixelRgb(image, field.background)).hex, sf: colorFromRgb(pixelRgb(image, field.surface)).hex }))
}

import { extractPalette } from "../src/candidate.ts"
const path = process.argv[2]
const { palette, intermediates } = await extractPalette(path)
const r = palette.roles
console.log(JSON.stringify({ bg: r.background.hex, sf: r.surface.hex, fg: r.foreground.hex, ac: r.accent.hex, gradient: palette.gradient?.stops.length ?? null, collapse: palette.collapse, escape: palette.escape ?? null }))
const { millis, ...rest } = intermediates
console.log(JSON.stringify({ ...rest, supportProfile: rest.supportProfile.map(v => +v.toFixed(1)), meanAgreement: rest.meanAgreement.map(v => +v.toFixed(3)), sigmas: rest.sigmas.map(v => +v.toFixed(2)) }))
console.log(JSON.stringify(millis))

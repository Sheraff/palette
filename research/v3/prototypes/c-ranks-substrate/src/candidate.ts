/**
 * Arm C — ranks on an area substrate. The dev-loop candidate adapter.
 *
 * Design: `research/v3/phase-3/proposals/ranks-new-substrate.md`; corrections:
 * `research/v3/phase-3/PROPOSAL_COMPARISON.md` §4 Arm C; mechanism: `../README.md`.
 */

import type { Palette } from "../../../src/contract/types.ts"
import type { CandidatePalette } from "../../../src/devloop/types.ts"
import { CANDIDATE_ID } from "./constants.ts"
import { extractPalette } from "./pipeline.ts"

export const candidateId = CANDIDATE_ID

export const paletteOf: CandidatePalette = async (imagePath: string): Promise<Palette> => {
	const { palette } = await extractPalette(imagePath)
	return palette
}

export { extractPalette, computeStages } from "./pipeline.ts"
export type { Intermediates, Result } from "./pipeline.ts"

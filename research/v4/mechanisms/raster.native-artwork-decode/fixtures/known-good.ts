import {
	encodedArtworkImage,
	type EncodedArtworkImage,
	type SupportedArtworkMediaType,
} from "../src/index.ts"

export const DECODE_FIXTURE_ARTIFACT_ID = "fixture.raster.native-artwork-decode.v1" as const

interface FixtureDefinition {
	readonly id: string
	readonly mediaType: SupportedArtworkMediaType
	readonly base64: string
	readonly expected:
		| {
			readonly kind: "success"
			readonly width: number
			readonly height: number
			readonly rgb: readonly number[]
		}
		| {
			readonly kind: "alpha-refusal"
			readonly alphaMinimum: number
		}
		| {
			readonly kind: "operational-error"
			readonly code: "decode-failed" | "multi-page-input"
		}
}

const FIXTURE_DEFINITIONS: readonly FixtureDefinition[] = [
	{
		id: "opaque-rgb-png",
		mediaType: "image/png",
		base64: "iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFElEQVR42mP4z8DAAMH//4Pp/wwAScoH+SAeZEAAAAAASUVORK5CYII=",
		expected: {
			kind: "success",
			width: 3,
			height: 2,
			rgb: [255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255, 255, 0],
		},
	},
	{
		id: "opaque-jpeg",
		mediaType: "image/jpeg",
		base64: "/9j/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAACAAMDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABsQAAIDAQEBAAAAAAAAAAAAAAYHBAUIAwkC/8QAFQEBAQAAAAAAAAAAAAAAAAAABwr/xAAbEQACAwEBAQAAAAAAAAAAAAAFBgMEBwgCAf/aAAwDAQACEQMRAD8AbTKmLccssFa5Kx8m5oYBHC2t6LA0O/NkQrSu7iBKu9ANMLJZh8a1vRWfO4Cy6WwiJr4FH+Xf4qREHGB4TH4lfQ0tbAjTXdx959y85dS6njnPXZ3V+EZCpSp86rleM9Fa/l+brM7SgKrizzL6OkOANYDSsbcwHmk9IOF1vZdjNlzhD7YJkrtqZhXVdZNj7DAaXQRc8zHWlpYzZQQPIF2BmZ2YufZGI2St15rpU6wnSJA0cL35rBAsWvXCN+xYuWp5vf8A/9k=",
		expected: {
			kind: "success",
			width: 3,
			height: 2,
			rgb: [255, 1, 1, 0, 255, 1, 0, 0, 254, 255, 255, 255, 0, 0, 0, 255, 255, 0],
		},
	},
	{
		id: "opaque-lossless-webp",
		mediaType: "image/webp",
		base64: "UklGRjIAAABXRUJQVlA4TCYAAAAvAkAAAC8gEEjaH3qN+RcQFPk/2vwHskXCBgVpG7C4e04W0f+4Fg==",
		expected: {
			kind: "success",
			width: 3,
			height: 2,
			rgb: [255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255, 255, 0],
		},
	},
	{
		id: "opaque-lossless-avif",
		mediaType: "image/avif",
		base64: "AAAAHGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZgAAAOptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAEOAAEAAAAAAAAAcQAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAamlwcnAAAABLaXBjbwAAABNjb2xybmNseAABAA0AAIAAAAAMYXYxQ4EgAgAAAAAUaXNwZQAAAAAAAAADAAAAAgAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEAYIDBAAAAHltZGF0EgAKBzgEKwgIaAEyZBAAAIyBp////gs0Pi/Zv2YGiGHhh8PiBow+IGjD4v2b9m/Zv2fRBn////////+eDxf0vsvy4WThJOErQDYeT/Lha0A4C4C4C4EYhWQ/3Gf//UEgMc9LPSu6nuI9Ub1aD0ruqig=",
		expected: {
			kind: "success",
			width: 3,
			height: 2,
			rgb: [255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255, 255, 0],
		},
	},
	{
		id: "opaque-gif",
		mediaType: "image/gif",
		base64: "R0lGODlhAwACAIIAAExpcQD/AP//AAAAAP8AAP///wAA/wAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQFAAAAACwAAAAAAwACAAADBEhhNZIAOw==",
		expected: {
			kind: "success",
			width: 3,
			height: 2,
			rgb: [255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255, 255, 0],
		},
	},
	{
		id: "animated-gif",
		mediaType: "image/gif",
		base64: "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwALAAAAAABAAEAAAIBTAA7",
		expected: { kind: "operational-error", code: "multi-page-input" },
	},
	{
		id: "opaque-rgba-png",
		mediaType: "image/png",
		base64: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAG0lEQVR42mPgUbL47xdV/Z9h4vK9/y/defYfAEbOCg8Cbz6LAAAAAElFTkSuQmCC",
		expected: {
			kind: "success",
			width: 2,
			height: 2,
			rgb: [12, 34, 56, 78, 90, 123, 145, 167, 189, 210, 220, 230],
		},
	},
	{
		id: "exif-orientation-6-png",
		mediaType: "image/png",
		base64: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAABP2lDQ1BpY2MAAHicfZC/SwJxGMY/11WWWA05NBQcJU0FUUtTgYZOEfgj1Kbz/FGgdt33QprLoaloiEZrCaLZxhz6A4KgIQqirdWghpKLrw5aUM/yfnh4Xt6XB5TnvFEQ3RoUirYVDvm1eCKpuV5Q8dLPIGO6IczlSDAKIPSSMGwrzw+936PIeTe9rhfTO6/Xq8kFpbo7UY4FP1Yu+F/udEYYwBfgM0zLBkUDxku2KXkJ8BrrehqUODBlxRNJUPakn2vxieRUiy8lW9FwAJQaoOU6ONXBhfy2vCslv/dkirEI0AeMIggTwv9HpreZCRBgBmRfv3sQ2bnZ1pZnEXqeHOdtElyH0DhynM9Tx2mcgfoIta32/mYF5uugHrS91DFc7cPIQ9vzVWCoDNUbU7f0pqUCXdkNqJ/DQAKGb8G99g3j4l+xfPB+eQAAAAlwSFlzAAAD6AAAA+gBtXtSawAAALRlWElmSUkqAAgAAAAGABIBAwABAAAABgAAABoBBQABAAAAVgAAABsBBQABAAAAXgAAACgBAwABAAAAAgAAABMCAwABAAAAAQAAAGmHBAABAAAAZgAAAAAAAAA4YwAA6AMAADhjAADoAwAABgAAkAcABAAAADAyMTABkQcABAAAAAECAwAAoAcABAAAADAxMDABoAMAAQAAAP//AAACoAQAAQAAAAIAAAADoAQAAQAAAAMAAAAAAAAAJRfmjAAAABVJREFUeJxj+M/AwADCDP///4fSDABOxgf5sjPQkwAAAABJRU5ErkJggg==",
		expected: {
			kind: "success",
			width: 3,
			height: 2,
			rgb: [0, 0, 0, 0, 0, 255, 255, 0, 0, 255, 255, 0, 255, 255, 255, 0, 255, 0],
		},
	},
	{
		id: "translucent-rgba-png",
		mediaType: "image/png",
		base64: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAG0lEQVR42mPgUbL47xdV/Y9h4vK9/y/defYfAEbECg6e2LVVAAAAAElFTkSuQmCC",
		expected: { kind: "alpha-refusal", alphaMinimum: 254 },
	},
	{
		id: "transparent-rgba-png",
		mediaType: "image/png",
		base64: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAG0lEQVR42mPgUbL47xdVzcAwcfne/5fuPPsPADzYCRBYBKuCAAAAAElFTkSuQmCC",
		expected: { kind: "alpha-refusal", alphaMinimum: 0 },
	},
	{
		id: "malformed-png",
		mediaType: "image/png",
		base64: "iVBORw0KGgoAAAANSUhEUgAAAAE=",
		expected: { kind: "operational-error", code: "decode-failed" },
	},
]

export interface KnownGoodDecodeFixture {
	readonly artifactId: typeof DECODE_FIXTURE_ARTIFACT_ID
	readonly id: string
	readonly input: EncodedArtworkImage
	readonly expected: FixtureDefinition["expected"]
}

export function knownGoodDecodeFixtures(): KnownGoodDecodeFixture[] {
	return FIXTURE_DEFINITIONS.map((fixture) => ({
		artifactId: DECODE_FIXTURE_ARTIFACT_ID,
		id: fixture.id,
		input: encodedArtworkImage(
			`fixture:${fixture.id}`,
			Buffer.from(fixture.base64, "base64"),
			fixture.mediaType,
		),
		expected: fixture.expected,
	}))
}

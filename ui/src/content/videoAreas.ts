export const VIDEO_AREAS = ['ai', 'finansije', 'ostalo'] as const

export type VideoArea = (typeof VIDEO_AREAS)[number]

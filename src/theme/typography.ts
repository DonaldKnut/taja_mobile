import type { RamilasFontFamily } from '@theme/ramilasFonts';

export const font = {
  body: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  bodyItalic: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  emphasis: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  emphasisItalic: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  title: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  light: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  /** Tight UI labels — use with `track.tight` or `track.ui` */
  fitTitle: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  fitBody: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  slimDisplay: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  slimBody: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  wideHeadline: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  wideBody: 'NeuePower-Ultra' satisfies RamilasFontFamily,
  /** Hero / screen titles */
  display: 'NeuePower-Ultra' satisfies RamilasFontFamily,
} as const;

/**
 * Letter spacing (px). Ramillas reads well with a touch of air at small sizes.
 * @see https://reactnative.dev/docs/text#letterspacing
 */
export const track = {
  none: 0,
  tight: 0.12,
  ui: 0.22,
  body: 0.32,
  label: 0.28,
  title: 0.38,
  /** Hero headings */
  display: 0.42,
} as const;

/** Line height from font size (mult default ~1.5 for body comfort). */
export function lh(size: number, mult = 1.5): number {
  return Math.round(size * mult);
}

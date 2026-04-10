/**
 * App font set loaded via Expo font loader.
 */
export const ramilasFonts = {
  'NeuePower-Ultra': require('../../assets/fonts/neue_power/NeuePower-Ultra.ttf'),
} as const;

export type RamilasFontFamily = keyof typeof ramilasFonts;

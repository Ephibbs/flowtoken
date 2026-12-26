export const animations = {
  fadeIn: "ft-fadeIn",
  slideUp: "ft-slideUp",
  wave: "ft-wave",
  elastic: "ft-elastic",
  bounceIn: "ft-bounceIn",
  rotateIn: "ft-rotateIn",
  colorTransition: "ft-colorTransition",
  fadeAndScale: "ft-fadeAndScale",
  slideInFromLeft: "ft-slideInFromLeft",
  blurIn: "ft-blurIn",
  typewriter: "ft-typewriter",
  highlight: "ft-highlight",
  blurAndSharpen: "ft-blurAndSharpen",
  dropIn: "ft-dropIn",
} as const;

export type AnimationName = keyof typeof animations;

/** These do not move the text, so the words can stay inline and lines break like normal text. */
const INLINE = new Set<string>([animations.fadeIn, animations.blurIn, animations.blurAndSharpen, animations.colorTransition, animations.highlight]);
export const needsBox = (name: string) => !INLINE.has(name);

/** "0.5s" or "500ms" in milliseconds. */
export function toMs(duration: string): number {
  const n = parseFloat(duration);
  if (!Number.isFinite(n)) return 1000;
  return /ms\s*$/.test(duration) ? n : n * 1000;
}

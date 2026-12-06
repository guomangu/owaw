/** Borne un point focal normalisé à [0, 1] avec 3 décimales. */
export function clampFocal(value: number): number {
  return Math.min(1, Math.max(0, Math.round(value * 1000) / 1000));
}

/** Point focal (0..1) depuis un tap sur l'aperçu image (offsets natifs vs dimensions affichées). */
export function focalFromTap(offsetX: number, offsetY: number, width: number, height: number): { focalX: number; focalY: number } {
  if (width <= 0 || height <= 0) return { focalX: 0.5, focalY: 0.5 };
  return { focalX: clampFocal(offsetX / width), focalY: clampFocal(offsetY / height) };
}

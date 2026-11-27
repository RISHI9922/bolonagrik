/**
 * Turns a measured loudness (root mean square, 0 to 1) into a 0 to 1 level for the
 * orb, on a decibel scale like hearing. A plain multiple made an ordinary speaking
 * voice move the orb by well under one percent. Silence is still exactly zero.
 */
const FLOOR_DB = -50;
const CEILING_DB = -15;

export function loudness(rms: number): number {
  if (!(rms > 0)) return 0;
  const decibels = 20 * Math.log10(rms);
  return Math.max(0, Math.min(1, (decibels - FLOOR_DB) / (CEILING_DB - FLOOR_DB)));
}

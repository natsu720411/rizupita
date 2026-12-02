// One bar per row. Strong beats are targets, and quiet beats keep the tempo.
export const ACCENT_CHART = [
  [true, false, true, false],
  [true, false, false, true],
  [false, true, true, false],
  [true, false, false, true]
];

export function buildAccentTargets(start, interval) {
  return ACCENT_CHART.flat().flatMap((accent, beat) =>
    accent ? [{time:start + beat * interval, hit:null, index:beat + 1}] : []
  );
}

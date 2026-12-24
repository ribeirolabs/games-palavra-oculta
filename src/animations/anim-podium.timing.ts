// Timings of anim-podium, in seconds. Only those that set its length; the rest
// move here when a task changes them (decision 101).

/** When each group below first starts rising and for how long, worst first. */
const SLOTS: [start: number, duration: number][] = [
  [0.9, 0.8],
  [2, 0.85],
  [3.15, 0.9],
  [4.5, 1.05],
];
/** With nobody below first, the winners start here. */
const ALL_TIED_AT = 0.9;
/** From the last group's landing to the winners' start. */
const WINNERS_GAP = 0.7;
/** How long the winners rise. */
export const WINNERS = 1.7;
/** From the winners' landing to the title. */
const TITLE_GAP = 0.3;
/** Everything holds after the title comes in. */
const HOLD = 2.8;

/** The place of each score, as Podium: 1 + the number of players with more points. */
export const placeOf = (score: number, scores: number[]) =>
  1 + scores.filter((other) => other > score).length;

/** The scene's step times, up to `length`, when it ends. `places` are those below first, worst first. */
export function podiumSteps(scores: number[]) {
  const places = [...new Set(scores.map((score) => placeOf(score, scores)))]
    .filter((place) => place > 1)
    .sort((a, b) => b - a);
  // Past four groups, the worst share the first slot, 0.1 s apart.
  const extra = Math.max(places.length - SLOTS.length, 0);
  /** When a place below first rises. */
  const rise = (place: number): [start: number, duration: number] => {
    const k = places.indexOf(place);
    const [start, duration] = SLOTS[Math.max(k - extra, 0)]!;
    return [start + Math.min(k, extra) * 0.1, duration];
  };
  const last = places.length ? rise(places.at(-1)!) : null;
  const winnersAt = last ? last[0] + last[1] + WINNERS_GAP : ALL_TIED_AT;
  const titleAt = winnersAt + WINNERS + TITLE_GAP;
  return { places, rise, winnersAt, titleAt, length: titleAt + HOLD };
}

/** Puts the typed letters into the hidden tiles, in order, and joins the word. */
export function fillGuess(tiles: (string | null)[], value: string): string {
  let k = 0;
  return tiles.map((letter) => letter ?? value[k++] ?? "").join("");
}

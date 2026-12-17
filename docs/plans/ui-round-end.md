# Plan: ui-round-end

## Goal

The round-end screen on the 1920×1080 stage: the round number, a title that says how the round ended (someone guessed it, the word was completed, or nobody got it), the whole word revealed, one pedestal per player from highest to lowest score, and a bar that says which round comes next and who gets the last-place card. Nobody sees it until `screen-single` and `wire-round-end-split` show it.

## Scope

- [rules.md](../scope/rules.md), Round end and Game end: "The end of each round shows the revealed word and one pedestal per player, as tall as their score … Names sit above the pedestals."
- Design `tv-round-end`: the main board (top), "Palavra completada por letras" and "Todos ficaram de fora".
- [getting-cards.md](../scope/getting-cards.md), last place: the player in last place gets a card before the next round.
- [ui-pedestal](ui-pedestal.md): only the guesser is gold, with the "+N" band; everyone else is plain.

## Files owned

From the roadmap: `src/components/RoundEnd/`. The task creates:

- `src/components/RoundEnd/RoundEnd.tsx`
- `src/components/RoundEnd/variants.ts`
- `src/components/RoundEnd/RoundEnd.stories.tsx`

It also adds `src/i18n/pt-BR/ui-round-end.ts` (the translations rule). It uses `Pedestal` and `WordBoard` without changing them.

## Not included

- **No next-round button.** On the single screen it is in `HostControls` (`screen-single`); in the admin, `wire-round-end-split`.
- **No animation:** `anim-round-end` (rising pedestals, cards flying to last place).
- **No "+2" under each tile** and no raised tiles for the letters the guess revealed (see Decisions).
- **No rules.** Who gets the last-place card and whether the podium comes next are props; the component never decides them.
- **No own scaling.** It is a 1920×1080 canvas meant for `Stage`'s `overlay` slot, which zooms it to the screen.

## Steps

### 1. Translations and variants

`src/i18n/pt-BR/ui-round-end.ts`, with the `declare module` block as in `ui-pedestal.ts`:

- `round`: "Rodada {round}"
- `guessed`: "{name} acertou a palavra!"
- `completed`: "Palavra completa!"
- `completedDetail`: "{name} achou a última letra. Desta vez, sem bônus"
- `nobody`: "Ninguém acertou"
- `nobodyDetail`: "Todos ficaram de fora. Os pontos das letras continuam valendo"
- `nextRound`: "Rodada {round} já vem"
- `podiumNext`: "Agora, o pódio"
- `lastPlace`: "{name} está em último e ganha uma carta"
- `lastPlaceTie`: "{names} estão em último e ganham uma carta cada"
- `freeCard`: "Ganha uma carta" (screen-reader label of the badge)
- `up`: "Subiu {n}", `down`: "Desceu {n}" (screen-reader labels of the arrows)

`src/components/RoundEnd/variants.ts`: one `tv()` with slots `root`, `rays`, `header`, `round`, `title`, `detail`, `word`, `row`, `bar`, `barNext`, `barLast`. Values from `tv-round-end.html`, through theme tokens:

- `root`: `relative h-[1080px] w-[1920px] overflow-hidden texture-stone`, flex column.
- `rays`: the `texture-rays` utility, centered behind the word.
- `round`: `font-ui` bold 36/40 px, in the token for the design's `#c4b9a1`.
- `title`: `font-title` bold 96/109 px, the gold gradient text (`bg-linear-to-b from-gold-145 via-gold-260 to-gold-510 bg-clip-text text-transparent`, as in `Startup`), with the design's two drop shadows as a theme shadow if one exists, else the closest token.
- `detail`: `font-ui` bold 36/40 px, in the token for `#d8d1c0`.
- `bar`: the dark band at the bottom, full width; `barNext` in the token for `#f0d48a`, `barLast` for `#d8d1c0`, a small diamond between them as in `RoundInfo`.

Any design color with no token gets the nearest existing token, listed in the PR; no new arbitrary colors.

Check: `pnpm typecheck && pnpm lint`.

### 2. The component

```ts
import type { PlayerId, RoundEnd as RoundEndKind } from "../../engine/types";

export interface RoundEndPlayer {
  id: PlayerId;
  name: string;
  score: number;
  /** Points this round: `PublicPlayer.roundPoints`. */
  roundPoints: number;
}

export interface RoundEndProps {
  /** The round just played: `view.roundNumber`. */
  round: number;
  /** `phase.end` of the `roundEnd` phase. `by` is the guesser, or who found the last letter of a completed word. */
  end: RoundEndKind;
  /** `view.tiles`: every letter is shown at round end. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** In turn order (`view.players`). */
  players: RoundEndPlayer[];
  /** Who gets the last-place card before the next round; empty for none. From the view (`engine-next-round` adds it). */
  lastPlace: PlayerId[];
  /** The next round's number, or `null` when the podium comes next. From the view (`engine-next-round` adds it). */
  nextRound: number | null;
}
```

- **Header:** "Rodada {round}", then the title. `guessed` uses `end.by`'s name; `completed` adds "{name} achou a última letra…" with `end.by`'s name; `nobody` adds its detail line.
- **Word:** `WordBoard look="stage"` inside a wrapper with the design's scale (read it from the HTML, about `zoom: .74`), and `maxWidth` set so a long phrase fits 1720 design px at that scale.
- **Pedestals:** players sorted by score, highest first, ties in turn order (a stable sort). Each column is 252 px with a 20 px gap, as the design; the row zooms to `min(1, 1720 / natural width)`, so eight players fit (the same approach as `WordBoard`). Each `Pedestal` gets `size="round"` and `topScore` = the highest score. The guesser (`end.kind === "guessed"`) gets `medal="gold"` and `gain={roundPoints}`.
- **Badges** (the `badge` slot, both can show):
  - A player in `lastPlace` gets the design's small free-card mark, labelled "Ganha uma carta".
  - Rank change: rank before the round is from `score - roundPoints`, rank now from `score`, both as "1 plus the number of players with more points". A non-zero change shows the design's small ▲ or ▼ with the number, labelled "Subiu N" or "Desceu N".
- **Bar:** "Rodada {nextRound} já vem", or "Agora, o pódio" when `nextRound` is `null`; then, when `lastPlace` isn't empty, the diamond and "{name} está em último e ganha uma carta", or `lastPlaceTie` with the names joined by `Intl.ListFormat("pt-BR", { type: "conjunction" })`.
- **Decor:** the design's scattered small diamonds, a fixed list of positions copied from the HTML, `aria-hidden`. `ponytail:` duplicated in `C/Podium/` because the two tasks run in parallel; a later cleanup can share them.

Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/RoundEnd/RoundEnd.stories.tsx`, title `Components/RoundEnd`, `layout: "fullscreen"`, each in a 1920×1080 box. Names, scores and words are story data, built with the design's sample (AEROPORTO, prize on the T).

Check: in `pnpm storybook`, `Guessed`, `Completed` and `Nobody` side by side with `docs/design/screens/tv-round-end.html` in a browser. All four commands pass.

## Stories

- `Guessed`: Nina guessed, 25 with +8; Bia 14, Rui 12, Leo 9, Davi 6; Davi in `lastPlace`; next round 4. The design's main board.
- `Completed`: Bia found the last letter ("Bia achou a última letra"); Bia 18 (up 1), Nina 17 (down 1), Rui 12, Leo 9, Davi 6 with the free card.
- `Nobody`: the design's "Ninguém acertou" board.
- `TiedLast`: two players tied for last, both with the badge, and the bar naming both.
- `BeforePodium`: `nextRound: null`, `lastPlace: []`: "Agora, o pódio" and no last-place text.
- `FirstRoundZeroes`: round 1, `nobody`, every score 0: all pedestals at the minimum height, no arrows.
- `EightPlayers`: eight players, one with a long name ("Maria Eduarda Albuquerque"), the row zoomed to fit.
- `LongPhrase`: "quem não tem cão caça com gato", fitting the width.

The AGENTS hard states that apply are eight players and long phrases (and long names). Full hand, cursed, blocked and out of the round don't reach this screen.

## Visual checks

- `Guessed` next to the design: title, word size and place, pedestal row, bar.
- In `EightPlayers` nothing overflows the 1920 px canvas and names are cut with an ellipsis.
- The bar's text fits one line with two tied last-place names.

## Risks and questions

- **Engine fields this relies on.** `lastPlace` and `nextRound` are added to the view by `engine-next-round`, and `by` on the completed `RoundEnd` by the engine; `lastPlace` and `nextRound` are plain props that stories pass directly, so they don't wait on `engine-next-round`.
- **Toll and `roundPoints`.** The rank before the round is `score - roundPoints`. If a card moves points between players without counting them in `roundPoints`, an arrow can be off by one place. Check when `card-toll` merges.
- **A player who left.** If `end.by` isn't in `players`, the title or detail has no name. Leaving at round end is rare; the line then reads with an empty name. A fallback can come with `engine-player-leaves` if it allows that.
- **`by` on the completed `RoundEnd`.** Until the engine adds it, the type check fails on `end.by` for `completed`, so this task starts after that change merges (the roadmap row should list it).

## Decisions for the owner

- Assumed: the gold band shows the guesser's points this round (`roundPoints`), not only the guess's points. Why: the state after the guess doesn't keep the guess's own points; in the design's example the two are the same.
- Assumed: no "+2" under the tiles and no raised tiles for the letters the guess revealed. Why: `WordBoard` has no such marks and the state doesn't keep which letters were hidden before the guess; the gold band already shows the points.
- Assumed: when the podium comes next, the bar says "Agora, o pódio" and nobody is named for the last-place card. Why: the design only draws the bar mid-game, and there is no next round to get a card for.
- Assumed: rank arrows show on any round end where someone's place changed, not only after a completed word. Why: the design draws them on the completed board only, but the same change can happen after a guess.

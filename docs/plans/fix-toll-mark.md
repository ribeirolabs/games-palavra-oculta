# Plan: fix-toll-mark

## Goal

A player under a Toll shows its icon beside their name on every screen, and in the target lists, until the round ends. The Toll card lands on that icon.

The owner approved the look in [player-marks](../design/screens/player-marks.html) on 2026-12-20, exactly as the design answer describes it.

## Scope

- Owner decision 170 in [owner-decisions.md](owner-decisions.md): "an icon like Block's and Curse's".
- [cards.md, Card list](../scope/cards.md#card-list), Toll.
- The design answer, `inbox/dev/fix-toll-mark.md`, with the sizes for each place. It also settles that several Tolls show one icon, and that the icon stays until the round ends when the player is out.

## Files owned

From the roadmap:

- `src/engine/types.ts`, `src/engine/view.ts` and `src/engine/cards/toll.ts`, with their tests
- `src/components/PlayerPanel/`, and a new `src/components/marks.ts`
- `src/animations/anim-attack-defend.stories.tsx`

**Not in the roadmap, for the owner to approve:**

- `src/components/TargetPicker/` (component, variants, stories). The design answer adds the Toll there. It draws both the stage rows and the host panel's tiles.
- `src/screens/admin/moments/target.stories.tsx` and `src/screens/single/moments/target.stories.tsx`: one stale comment and one check in each `TollOutPlayer`.

## Not included

- The Pressure mark, which `card-pressure-anytime` adds. The sizes for three or more marks already fit a fourth.
- Any change to `anim-attack-defend.tsx`. It looks inside the name's parent for an image named after the card, at any depth, so it finds the new icon.
- Any change to Toll's rules. Its effect already ends in `roundEnd` and stays when the target goes out.

## Steps

### 0. Merge `main` into the branch

The design page is in commit 54a15a0.

### 1. Engine

- `types.ts`: the `mark` hook can also return `"tolled"`, and `PublicPlayer` gets `tolled: boolean`.
- `view.ts`: one line beside `blocked` in `publicView`.
- `toll.ts`: `mark` returns `"tolled"` while any Toll effect is on the player.
- `types.test.ts`: extend "lets a card mark a player cursed or blocked" and rename it to include tolled.

Only `publicView` builds a `PublicPlayer`, so no fixture changes.

Check: the engine tests below. Commit: `feat: mark a player under a Toll`.

### 2. Player panel

- New `src/components/marks.ts` with `marksOf(player)`. It returns the card ids of the player's marks in the design's order: Curse, Block, Toll. Both `Marks` components use it, so the order lives in one place.
- `PlayerPanel.tsx`: `Marks` maps over that list inside one wrapper, and draws nothing when it is empty. The wrapper has its own gap, so the space before the name stays the same.
- `variants.ts`: a `many` variant, true from three marks, sets the gap and the icon size from the design's table. The Curse's color moves to the wrapper, so the Toll gets it too, with its out colors. The Block keeps its red. The Curse is still drawn slightly larger with a negative margin, scaled so it takes the same room as the others. `tailwind-merge` isn't installed, so each size goes in one compound variant only.

Check: the stories below. Commit: `feat: show the Toll mark in the player panel`.

### 3. Landing stories

In `anim-attack-defend.stories.tsx`:

- `after()` also sets `tolled` when the attack is a Toll.
- The Toll of `HitWithoutMark` moves to a new `TollNoCountdown`.
- `HitWithoutMark` uses Card Steal, the one aimed attack that never leaves a mark.

In the two `target.stories.tsx` files, `TollOutPlayer` expects one Toll mark after the pick. Remove "Toll leaves no mark" from the admin one.

Check: in `TollNoCountdown` the card lands on the icon, which pops. In `HitWithoutMark` it lands on the name. Commit: `test: land the Toll card on its mark`.

### 4. Target lists

Starts after `fix-deflect-attacker` merges, with `main` merged in again: it edits the same label chains.

`TargetPicker.tsx` and its `variants.ts`:

- **Stage rows:** use `marksOf`, so the Curse now comes before the Block. Same wrapper and `many` variant, with the Target rows sizes. Dimmed rows keep every mark grey. The Curse gets the size correction the page draws, which these rows lack today.
- **"Próximo" gives way:** the name and the label share a box one line high that hides what doesn't fit, copied from the `who` slot in `PlayerPanel/variants.ts`. The marks stay outside it, so they never wrap. "Fora da rodada" gives way the same way (design answer of 12:24). "Não pode ser alvo" never disappears. Screen readers still get a hidden label.
- **Host tiles:** "Pedágio" goes after "Maldição" and before "Próximo a jogar" in the label chain, from `i18n-cards.toll.name`.

Check: the stories below. Commit: `feat: show the Toll in the target lists`.

After the last step, run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

All in `toll.mark.test.ts`, so no test file is shared with another branch. Reading `hostView(state).players`:

- The target is marked until the round ends: ana's Toll lands on bruno → only bruno is `tolled`. After carla's correct guess → nobody is. The same after bruno's own correct guess.
- The mark waits for the defense: bruno holds a Shield → not marked during the countdown, marked after `letAttackThrough`.
- The mark stays after the target's correct letter.
- A reversed Toll marks the player it lands on: bruno reverses to ana → ana is marked, bruno isn't.

The file uses the `vi.mock("./index")` setup of `toll.edge.test.ts`, which `fix-round-end-toll` owns now. It also checks:

- The mark stays when the target goes out: bruno's last wrong guess → `out` and `tolled` are both true.
- Two Tolls are one mark: ana and carla toll bruno, with dani as a fourth player. Ana leaves → still marked. Carla leaves too → not marked.
- A Toll stopped by Shield or Capture marks nobody.
- A deflected Toll marks only the new target.
- The target leaves during the countdown → nobody is marked.
- The round ends with no correct guess → nobody is marked.
- One player can be cursed, blocked and tolled at once: all three effects on bruno → all three are true.

## Stories

`PlayerPanel` (TV, TV current player and host row):

- `Tolled`, `CursedAndTolled`, `BlockedAndTolled`, `AllMarks`.
- `LongNameMarks`: one, two and three marks. A `play` checks that nothing spills out of the panel.
- `OutTolled`.
- `EightPlayers` and `AdminEightPlayers`: some players get one, two and three marks.
- `AdminLongest` and `AdminDense`: the `full` player gets all three marks, so their `play` covers the tightest row.

`TargetPicker`:

- `Tolled`: alone, with the Curse, on the next player, and on Rui, who is out.
- `AllMarks`, including a long name.
- `NextGivesWay`: "Próximo" shows beside a short name and is hidden beside a long one. The `play` compares the label's position with its box.
- `AdminTolled`: "Pedágio" alone and on the next player, "Bloqueio" and "Maldição" when those are also there.
- `EightPlayers` and `AdminEightPlayers`: add Tolls.

Also remove the comments in both story files that say Curse and Block have no `mark` yet.

## Risks

- **`fix-deflect-attacker` is editing `TargetPicker` now.** Its branch removes the "Atacou" label from the same label chains. Step 4 comes last and waits for it.
- **Other open branches.** `anim-ban-letter` and `cards-mid-turn` edit `types.ts` and `view.test.ts`. `fix-round-end-toll` also edits `types.ts`. This task changes two lines of the first and leaves the second alone.
- **Tightest name.** The design page shows neither a three-digit score nor the round's "+12". On the TV's current player, both with three marks leave the name an estimated 85 px, about one or two letters. Measure it in `LongNameMarks`. If it is that short, ask design instead of choosing a size.

## Questions for the owner

1. Can this task also change `TargetPicker` and the two `target.stories.tsx` files? Recommended: yes, the approved look includes the target lists.
2. [cards.md, Hand rules](../scope/cards.md#hand-rules) describes the Block and Pressure icons but not the Toll's. Can the `main` session add this line? "A player under a Toll has the Toll icon there until the round ends, also when they are out. Several Tolls show one icon."

# Plan: anim-second-chance

- **Goal:** Two cards are played on the player's own turn with nothing to pick, and both now animate. When Second Chance is played, the prompt's big card flies to the player's name and the plate dips. When Extra Life is played, the card flies from the hand to the guesses counter, and the number goes up as it lands. Both work on the TV and the single screen. Extra Life also animates when played from its details. Second Chance can't be: the owner decided the pause offers only Usar, with no Jogar in its details. On the host panel no card flies: the turn controls rise in after Second Chance, and the guesses number swells after Extra Life.
- **Scope:** [roadmap](roadmap/later.md#anim-second-chance), the [design answer](/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/dev/anim-second-chance.md) (its "Segunda chance" and "Vida extra" sections), and the scenes `seg_joga` (`SG`) and `vid_joga` (`VD`) in [`docs/design/animations/index.html`](../design/animations/index.html). All of it is binding, including the stories. The card rules are in [cards.md](../scope/cards.md).

## Files owned

- **New:** `src/animations/self-play.ts`, `self-play.test.ts`, `SelfPlay.tsx` and `SelfPlay.stories.tsx`.
- **Changed:**
  - `src/animations/index.tsx` and `src/animations/CardDetailsMotion.tsx`, with its stories if one of them breaks.
  - `src/components/PlayerPanel/PlayerPanel.tsx`, for one export.
  - `src/components/AdminTurn/AdminTurn.tsx` and `src/components/AdminMoment/variants.ts`.
  - `src/screens/admin/AdminScreen.tsx`, `src/screens/admin/moments/turn.tsx`, `src/screens/admin/moments/cardDetails.tsx` and `src/screens/admin/moments/afterMiss.stories.tsx`.
- No engine file changes.

## Not included

- **Sound.** The design asks for `card-play`, which isn't in `src/sounds` yet. Wiring it is left to the sound session.
- **No motion on Desfazer or on "Não usar".** Both show their result at once.

## Steps

1. **Detection and the shared flight** (`self-play.ts` and its test).
   - **Timings.** `SG` holds `{ text 0.15, veil 0.3, fly 0.5, size 0.3, gone 0.1 }`. `VD` holds `{ fly 0.5, size 0.24, gone 0.1, pop [1.5, 0.12, 0.26] }`. The hand reuses `HAND_SLIDE`, and the dip reuses `SLIDE.hit`.
   - **`selfPlay(before, after)`.** It returns `{ before, after, card, player, index, held, waiting }` (`useUndone` needs `after`) or `null`. It finds a play only when all of these hold:
     - The turn player is the same in both views.
     - `after.lastActionType` is `"playCard"`.
     - `after.lastCard` is `second-chance` or `extra-life`.
     - The player holds fewer of that card in `after` than in `before`.
     - For Second Chance, the phase goes from `afterMiss` to `turn`. For Extra Life, the phase is `turn` in both views and the player's `maxWrongGuesses` is higher in `after`.

     A decline never passes these checks, because the hand doesn't shrink. Undoing a letter that earned a second copy does shrink it, and the limit check stops that for Extra Life. Second Chance's phase check does the same.

   - **`target(main, layer, view, player, card)`.** It returns the box of a 186 × 252 card at the card's `size`, centred on the turn player's panel. The panel is `[data-part="players"] > :nth-child(i+1)`, with `i` taken from `view.players`.
     - Second Chance aims at the name text, at `> :first-child > :first-child > :last-child`. The name div is `flex-1`, so the text is measured with a `Range` (`selectNodeContents`), its width capped at the div's box.
     - Extra Life aims at the guesses counter, the `[role="img"]` whose label is `ui-player-panel.guesses` for `after`'s numbers.
   - **`flyTo(play, el, from, to, fly, gone)`.** One shared flight:
     - It uses `place()` from `from` to `to`, in `fly` seconds with `io`.
     - It fades the card out from `fly − gone`, over `gone`, linear.
     - It pauses the element's idle loop and moves `--idle-card` from 1 to 0 in 0.1 s, with `track`, as `anim-shop` does.
2. **The stage scenes** (`SelfPlay.tsx`, `index.tsx`, `PlayerPanel.tsx`).
   - **How the scene runs.** `useUndone(view, sceneOf)`, where `sceneOf` is `selfPlay`. It also returns `null` under `covered(after)` or `reducedMotion()`. Mount it in `Animations` after `UndoPlay`. Because it uses `ground`, any action by the host drops the scene.
   - **For both cards:**
     - `moveHand(…{ index, change: "out", held, waiting }, 0, HAND_SLIDE)`.
     - `detailsBox(player, card)` is set when the card was played from its details. Then step 3 flies the card, and this scene plays only the rest.
   - **Second Chance:**
     - It draws a copy of `AfterMissPrompt layout="stage"` from `before`, with its timer stopped, as `PickCopy` does. The copy's own `after-miss-card` is the card that flies, with `flyTo` and `SG`. Its idle loop moves only `transform`, so `translate`, `scale` and `opacity` add to it.
     - The card's two sibling divs (the words and the ring) and its gold ring (its `boxShadow`, as `shadowIn` does in reverse) fade in `SG.text`, linear. The veil fades in `SG.veil`, `io`.
     - At `SG.fly`, the plate dips with PlayerPanel's `dip`, now exported, over `SLIDE.hit.down + back`. This follows `PlayerRow`: if a `[data-part="plate"]` exists, the scene dips it and the panel's `:scope > :not([data-stone], [data-copy])`. If not, it dips the panel itself.
   - **Extra Life:**
     - It draws a `Card` that starts at `leftFrom(main, layer, index, held, waiting)` and flies with `flyTo` and `VD`.
     - The counter's number (its `span`) shows `before`'s value until `VD.fly`. Then it shows the new value and its scale goes to 1.5 in 0.12 s, `out`, and back in 0.26 s, `io`.
     - The cleanup puts the number back only if it still shows the value the scene wrote.
   - **Check:** the stage stories.
3. **From its details** (`CardDetailsMotion.tsx`).
   - Only Extra Life. The owner decided the after-miss pause has no Jogar in the card details, only Usar, so Second Chance is never played from them and `isPlayed` keeps `before.phase.kind === "turn"`.
   - For Extra Life, `goalOf` returns `target(...)` with `tilt: 0` and `by: [fly, "io"]`, so the big card flies there with the face crossfade it already has. The effect adds the fade at `fly − gone`. This replaces Extra Life's drop with the band. The veil and the band keep `PLAY`.
   - **Check:** the "from its details" stories, and the existing `CardDetailsMotion` stories.
4. **Host panel** (`variants.ts`, `AdminTurn.tsx`, `turn.tsx`, `cardDetails.tsx`, `AdminScreen.tsx`).
   - Move the rise-in class from `cardDetails.tsx` into `AdminMoment/variants.ts` as `riseIn`.
   - `AdminTurn` passes a new `className` prop on to its `AdminMoment`.
   - `turn.tsx` calls `useUndone(view, selfPlay)` and passes `riseIn` while the scene's card is Second Chance.
   - `AdminScreen` calls `useUndone(view, selfPlay)` too. For Extra Life, it swells that row's guesses number from 0, with `VD.pop`, and not under reduced motion.
   - Because both use `selfPlay`, nothing moves on an undo or at a new round.
   - **Check:** the host panel stories.

## State

There are no engine changes. The new type is `SelfPlay`, in `self-play.ts`.

## Tests

These go in `self-play.test.ts`. The games are built from `doubleGame` and run through `reduce`.

- **Second Chance after a wrong letter:** the play gives a scene with the hand index and the size of the hand left.
- **"Não usar":** it gives `null`.
- **Undoing the Second Chance play** (turn back to the pause, with `events: []`): it gives `null`.
- **Second Chance played, the card earned again later, then another miss:** undoing that miss lands on a turn whose `lastCard` is Second Chance, but the hand is unchanged, so it gives `null`.
- **Extra Life from the middle of the hand:** it gives a scene with `index` 1.
- **A second Extra Life**, after the limit went from 2 to 3: it gives a scene, and the limit goes from 3 to 4.
- **Extra Life beside a waiting Double:** `waiting` has the Double, and `index` counts only hand places.
- **Undoing the Extra Life play:** it gives `null`.
- **Extra Life played, then a letter that earns another Extra Life, called and undone:** it gives `null`.
- **Another card's play, a pass and `nextRound`:** each gives `null`.

## Stories

These go in `SelfPlay.stories.tsx`, built on `UndoGame` and the `anim-double` fixtures. Each one checks two things: one card is shown in every frame, and nothing is left moved or hidden.

- **Second Chance:**
  - After a wrong letter, on the TV and the single screen. The card ends on the name's text box, and the plate dips (check `[data-part="plate"]` when it is there).
  - After a wrong word guess.
  - With an active Double. The fixture holds Second Chance and one other card beside the Double, so the hand keeps 3 places and the lifted card stays put.
- **Extra Life:**
  - From the hand, with cards on both sides. The number holds its old value until 0.5 s, then swells.
  - From its details.
  - A second one, from 3 to 4.
  - With an active Double. The lifted card stays lifted, and its place follows `moveHand`.

The host panel stories go in `afterMiss.stories.tsx`:

- After "Usar", the prompt is gone at once and the turn's `AdminMoment` has a running `translate` transition.
- After Extra Life, the row's number swells.

## Risks and questions

- **This plan is larger than the usual task.** It has two cards and four steps, near the limit. If review finds it too big, Extra Life can split off as its own task that depends on this one, since they share files.
- **Brittle selectors.** The prompt's parts, the name and the counter are found by their position or their label. A change to their markup breaks the scene, and the stories catch that.
- **The number's label.** While the number holds its old value, its accessible label already says the new one.

# Wave 7

Abbreviations and rules: [roadmap](../roadmap.md).

## Order

These share files, so they run one after another:

- `S/single/moments/turn.tsx`: `wire-card-play`, then `ui-single-paused`, then `single-guess-line`. The last two also share `C/HostControls/`.
- `S/admin/AdminScreen.tsx`: `ui-cut-in-judging`, then `wire-game-menu`.

`wire-card-play` doesn't wait for `ui-control-line-fit`'s design answer.

## To do

### wire-shop

- **Goal:** Wire the shopping round in all views. On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both. While broke scenes play, the phase already points at the next payer: the plan decides with the owner whether the admin disables shop choices until `countdown.endsAt - durationMs`.
- **Covers:** getting-cards.md (card shop)
- **Files owned:** `{3}/shop.tsx`
- **Depends on:** screens, ui-shop, shop-round, shop-buy, ui-admin-choice, ui-admin-moments-smaller
- **Done when:** A game with the shop on gives the last-place card, then runs a shopping round before round 2. Its keys and `inert` use `isCovered(view)` (`S/single/covered.ts`), so a menu or word peek on top stops them (from wire-peek-word). Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds. Space doesn't work in the shop, so a pause carried in from the round end needs a visible Continuar, as wire-incoming-card has.

### anim-shop-skip

- **Goal:** Animate the shop's skips on the TV: "Pula e passa a vez" for a chosen skip; a short scene of its own for a player skipped because they can't afford anything (owner decision 86); and "Fecha a loja" after the last shopper. When nobody could pay, "Fecha a loja" doesn't play; one short "nobody can buy" notice plays instead (owner decision 88, wording proposed in the plan). `AN/index.tsx` sends `shopSkipped` to this file. The shop's end is an event whose action left the `shop` phase (`view.phase.kind !== "shop"`): after a skip this file plays the close, and after the last purchase `anim-shop` hands over to it at the end of its scene. The broke scene's wording isn't in the design: the plan proposes it for the owner to approve, and design-reviewer has no reference for it.
- **Covers:** The shop's skip moments on the TV, owner decision 86, owner decision 100, owner decision 103
- **Files owned:** `AN/anim-shop-skip.tsx` and its stories, `AN/index.tsx` (the `shopSkipped` entry only), `AN/anim-shop.tsx` (the hand-over to the close after the last purchase only)
- **Depends on:** anim-shop, anim-kit, anim-cleanup (same file), shop-skip-broke
- **Done when:** Stories play a chosen skip, a broke skip (`reason: "broke"`), and the close after a last skip and after a last purchase; nothing plays the close when the round starts with no shop phase; every scene respects reduced motion. Stories also play the "nobody can buy" notice (`reason: "nobodyCanBuy"`) with no "Fecha a loja", and a last purchase followed by broke skips, where the close plays only after the action's last shop event. The broke scene lasts `BROKE_SCENE_MS` and the "nobody can buy" notice `NOBODY_CAN_BUY_MS`, imported from `G/shop.ts`, never its own numbers (owner decision 100). It plays one broke scene per broke player, never one scene for a run, since the clock waits one `BROKE_SCENE_MS` per skip, including skips just before the round starts; the plan proposes their final values, `BROKE_SCENE_MS` about 1 s or less (7 broke players in a row wait 10.5 s at the 1500 ms placeholder). Its scene lengths come from exported constants (owner decision 101). A story plays a `nobodyCanBuy` that comes after a shop phase ran (the shopper left with only broke players after them, owner decision 103): the notice plays and "Fecha a loja" doesn't.

### shop-leave-rules

- **Goal:** Apply owner decisions 102 to 104 and keep decision 100's waits after a full-hand choice. The shop order starts with the coming round's starting player, not `players[0]`, so going first rotates like turns. When the shopper on their turn leaves and only broke players are after them, one `shopSkipped` with `player: null` and `reason: "nobodyCanBuy"` replaces the broke skips, and the first turn's clock waits `NOBODY_CAN_BUY_MS`. When the last-place card's owner leaves during the full-hand choice, the shop or round starts right away, as today (decision 104: the host already pressed "next round"); a test pins it. A shop or round start released by a full-hand choice keeps its `BROKE_SCENE_MS` and `NOBODY_CAN_BUY_MS` waits instead of starting under the incoming-card pause and resuming at full time. No type change.
- **Covers:** getting-cards.md (card shop: when), owner decisions 100, 102, 103 and 104
- **Files owned:** `G/shop.ts` and its tests (`G/shop.test.ts`, `G/shop.broke.test.ts`, `G/shop.broke.edge.test.ts`), `A/startRound.ts` (exporting `nextStarter` only), `A/playerLeaves.ts` (the shop branch only), `E/resume.ts` and its tests (`E/resume.test.ts`, `E/resume.edge.test.ts`), and the shop-order and leave-at-round-end cases in `A/nextRound.test.ts`, `A/nextRound.edge.test.ts`, `A/playerLeaves.test.ts` and `A/playerLeaves.edge.test.ts`. Not `E/timer.ts`: the waits are fixed where `settleIncoming` runs the held-back steps
- **Depends on:** shop-skip-broke (same files), fix-deflect-two-players (same files), engine-star-word (same file), engine-resume-after-choice
- **Done when:** Tests, each named after its rule, show: the shop order is the next round's turn order, starting with its starting player and wrapping round, also after the starter left mid-round; the shopper on their turn leaving with only broke players after them gives one `nobodyCanBuy` event and no `broke` skips, and the first turn's `endsAt` is the leave's `now` + `NOBODY_CAN_BUY_MS` + the turn time, while a payer after them still gets the shop as before, and the last shopper leaving starts the round with no notice, as today; the last-place card's owner leaving during the choice opens the shop or starts the round at once, without counting rare cards down again, and keeps the `BROKE_SCENE_MS` and `NOBODY_CAN_BUY_MS` waits; after a full-hand last-place choice, the shop timer ends at the choice's `now` + `BROKE_SCENE_MS` per broke player before the payer + 15 s, and with nobody able to pay the first turn's clock includes `NOBODY_CAN_BUY_MS`; under a host pause those clocks stay stopped at full time; the same actions replay to the same game. rules-tester joins.

### card-toll-combos

- **Goal:** Test Toll counted after Double and after All or Nothing.
- **Covers:** cards.md (Toll)
- **Files owned:** `K/toll.combos.test.ts`
- **Depends on:** card-toll, card-double, card-all-or-nothing
- **Done when:** Tests cover Toll with Double and Toll with All or Nothing.

### wire-reaction

- **Goal:** Wire the defense countdown, including the Deflect target and chains. Clicking the countdown's attack card opens its details.
- **Covers:** cards.md (hidden defenses, chaining)
- **Files owned:** `{3}/reaction.tsx`
- **Depends on:** screens, ui-attack-countdown, ui-target-picker, engine-attack-redirect, card-block, card-deflect, card-reverse, wire-card-target, ui-admin-choice, wire-card-details, ui-admin-moments-smaller
- **Done when:** A Block, then Deflect, then Reverse chain plays out from the admin in split mode, and from a sample state in single mode. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### wire-card-play

- **Goal:** Own the single-screen Cartas panel: open any card and dispatch `playCard`, then let the target, position and steal moments take over. While Cartas is open (`panel === "cardPlay"`), the Cut In offer hides, so a digit key 4 to 9 can't start a Cut In by accident.
- **Covers:** cards.md (hand rules, card list, Cut In), screens.md (single-screen layout), design `single-screen`, wire-cut-in's follow-ups (Cut In offer hidden under Cartas; owner asked for them as roadmap tasks, 2026-12-18)
- **Files owned:** `S/single/moments/cardPlay.tsx`, `S/single/moments/turn.tsx` (what shows and which keys work while `panel === "cardPlay"`, and the Cartas action's digit chips, only)
- **Depends on:** screen-single, engine-play-card, ui-card-details, ui-alphabet, wire-card-target, wire-card-position, wire-card-steal, card-remove-letters, card-double, card-extra-life, card-all-or-nothing, card-pressure, card-x-ray, card-block, card-steal, wire-cut-in, admin-space-pause (same file)
- **Done when:** In single mode, Double, Extra Life, All or Nothing, Pressure and Block (each on a player with no defense), Remove 1 and 3 Letters, X-Ray and Card Steal all play from Cartas, and removed letters show on the alphabet. With Cartas open at a turn's start, the Cut In tabs are gone and 4 to 9 send nothing; closing Cartas brings the offer back. The Cartas action shows the digit chips again, each one bound.

### wire-game-menu

- **Goal:** Wire the Partida menu: remove a player (not when only two are left), add one, switch mode (to split behind a warning like the peek's), see the word and end the game, replacing the single-screen fallback. On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both.
- **Covers:** screens.md (corrections, mode switch, seeing the word)
- **Files owned:** `S/single/moments/menu.tsx`, `S/admin/moments/menu.tsx`, `S/admin/AdminScreen.tsx` (the `onOpenMenu` line only), `C/GameMenu/` (hiding the Esc chip on the admin only), `S/admin/moments/cardDetails.tsx` (hiding the close button's Esc chip under the menu only)
- **Depends on:** screen-single, screen-admin, ui-game-menu, wire-peek-word, engine-player-leaves, engine-player-joins, engine-mode-switch, engine-end-game, engine-host-pause, ui-cut-in-judging (same file), ui-admin-smaller (same file), ui-admin-moments-smaller (same files)
- **Done when:** Each item works mid-game in both modes, the timer pauses while the menu is open, "see the word" opens the peek, switching to split shows the warning first, and Tirar is disabled with two players. Its keys and `inert` use `isCovered(view)` (`S/single/covered.ts`), so a menu or word peek on top stops them (from wire-peek-word). The admin menu binds no Esc (admin-space-pause), so `GameMenu` hides its Esc chip there. The admin `CardDetailsClose` hides its Esc chip under the menu too, where Esc is unbound.

### ui-single-paused

- **Goal:** Under every manual pause (owner decision 97), the single screen's control line follows `single-screen-cut-in-paused`: "Jogo pausado" in the 32 px serif, then the gold "Continuar" with its Espaço keycap beside it, and on the right only Desfazer and the menu (no second Continuar, and no Cartas, Chutar a palavra or Passar a vez). `HostControls` gets a button after the status text. "O tempo está parado" stays where it belongs: the word peek and the card-details status.
- **Covers:** screens.md (single-screen layout), design `single-screen-cut-in-paused`, `single-screen-x-ray-position-paused`, `single-screen-banned-letter-paused`
- **Files owned:** `S/single/moments/turn.tsx` (the paused branch only), `S/single/moments/incomingCard.tsx` (its control line under a manual pause only), `S/single/moments/position.tsx` and `bannedLetter.tsx` (the paused control line only), `C/HostControls/` (a button after the status text)
- **Depends on:** picker-space-resume-only (same file), ui-control-line-fit (same files), wire-cut-in, wire-incoming-card (same file), wire-card-position (same file), wire-card-letter (same file), wire-card-play (same file)
- **Done when:** The `Screens/Single` `TurnPaused` and `Screens/Single/CutIn` `Paused` stories match the control line of `single-screen-cut-in-paused`, with or without a Cut In offer, and so does the incoming-card choice under a manual pause; the paused X-Ray and Banned Letter picks match their paused frames, with Continuar right after "Jogo pausado"; Continuar and Space resume; the single screen's card details while paused still read "O tempo está parado".

### ui-cut-in-judging

- **Goal:** Make the admin's Cut In judging screen match `host-panel-cut-in-judging`. The guesser's player row gets the steel-blue left edge (`steel-375`) and a blue (`#a9c8dd`, a new theme color) "Chuta agora" note; wire-cut-in set only the note's text (`S/admin/rowNote.ts`). The stopped turn ring becomes a real 52 px `CountdownRing` size with a grey (`iron-480`) arc and a brass (`brass-305`) number at 23 px, replacing `size="xs"` shrunk with `[zoom:0.53]`.
- **Covers:** cards.md (Cut In), design `host-panel-cut-in-judging`
- **Files owned:** `C/PlayerPanel/` (a guessing look for the admin row), `S/admin/AdminScreen.tsx` (the rows' look during `cutInGuess` only), `C/CountdownRing/` (the new size), `S/admin/moments/cutIn.tsx` (the ring only), `src/theme/colors.css` (the `#a9c8dd` token only)
- **Depends on:** wire-cut-in, wire-card-position (same file), ui-player-panel, ui-countdown-ring, ui-admin-smaller (same files), ui-admin-moments-smaller (same files)
- **Done when:** The `Screens/Admin/CutIn` `Guess` story matches `host-panel-cut-in-judging`: Davi's row has the steel-blue edge and the blue "Chuta agora", Nina's keeps the gold edge and "Em pausa", and the ring is 52 px with a grey arc and a brass 23 px number, with no `zoom`. New `PlayerPanel` and `CountdownRing` stories show the guessing row and the new size; the other rows and the `xs` ring look as before.

### single-guess-line

- **Goal:** Remove the copy of the typed-guess controls in `S/single/moments/cutIn.tsx`: the turn's word guess and the Cut In guess build their control line (letters left, Conferir, Apagar and the letter keys) from one shared helper, and the Desfazer icon, now in four files, lives in one place. Nothing on screen changes. Runs last on `turn.tsx` and `C/HostControls/`, once nothing else changes them.
- **Covers:** design `single-screen` (word guess), `single-screen-cut-in-typing`
- **Files owned:** `S/single/guessLine.tsx` (new), `S/single/moments/turn.tsx` (the guess branch and the Desfazer action only), `S/single/moments/cutIn.tsx` (the `Guess` line only), `C/HostControls/UndoIcon.tsx` (new) and `C/HostControls/HostControls.stories.tsx` (using it), `S/admin/moments/undo.tsx` (the icon only)
- **Depends on:** guess-by-click (same files), wire-cut-in, wire-undo, ui-single-paused (same files), wire-card-play (same file), ui-admin-smaller (same `undo.tsx`)
- **Done when:** One copy of the guess controls and one Desfazer icon remain, the `ponytail:` note in `cutIn.tsx` is gone, and these stories play as before: `Screens/Single` (`Guessing`, `GuessReady`, `EraseThenCheck`), `Screens/Single/CutIn` (`Guess`, `GuessUndo`, `TurnPlayerTyping`), `Screens/Admin/Undo` and `Components/HostControls`.

### ui-double-waiting

- **Goal:** Show a played Double that is waiting for its letter or word guess, as design answered (owner decision 108): on the TV the Dobro card stays in the hand, lifted 28 px with a gold "×2" badge ("×4" with a second card behind it); on the host panel it is raised in "Jogou uma carta" with an "Esperando" button and the badge on "Letra vale" and "Vale N". On a hit it flies to the score; on a miss or an unused turn end it drops and fades. The doubled "Palavra vale N" comes from engine-word-value, not from this task.
- **Covers:** owner decisions 105, 107 and 108, design `tv-double-waiting`, `tv-double-waiting-two`, `host-panel-double-waiting` (answer in `inbox/dev/ui-double-waiting.md`)
- **Files owned:** Set by its plan once design answers
- **Depends on:** card-double, wire-card-play, engine-word-value, ui-admin-smaller (same files)
- **Done when:** Stories show one and two waiting Doubles on the TV and the host panel, the hit, the miss and the unused turn end, matching the three design frames and the answer's animation notes; the value lines show engine-word-value's number.

### single-undo-everywhere

- **Goal:** Give every single-screen choice moment the Desfazer action and Ctrl/Cmd Z, as wire-undo did for the turn: the pause after a miss first (`turn.tsx` returns null there today), then the incoming card, the shop and the target, position, steal and letter picks. Not the round end or the podium, where undo doesn't work. Owner decision 116. In the pause after a miss, the control bar also gets the gold top line the design draws (`tone="gold"`, which `HostControls` already has).
- **Covers:** screens.md (Undo), owner decision 116, design `single-screen` ("Pausa depois de um erro")
- **Files owned:** `S/single/moments/afterMiss.tsx`, `incomingCard.tsx`, `shop.tsx`, `target.tsx`, `position.tsx`, `steal.tsx` and `bannedLetter.tsx` (the Desfazer entry and its key only, plus the bar's tone in `afterMiss.tsx`), using `src/screens/undo.ts`
- **Depends on:** wire-undo, wire-after-miss, wire-incoming-card, wire-shop, wire-card-target, wire-card-position, wire-card-steal, wire-card-letter (same files)
- **Done when:** Stories show Desfazer in each of those moments' control lines, and Ctrl/Cmd Z undoes from each; the round end and the podium still show none. The pause after a miss has the gold top line.

# Plan: single-fallbacks 🎯 PLAYABLE

## Goal

On the single screen, every moment that can open during a plain game has a way out: the pause after a miss can be declined, a card arriving to a full hand can be kept, swapped or refused, card details close, the shopping round can be skipped, the Partida menu closes and can end the game, and the podium shows the winners with Jogar de novo and Voltar ao lobby. They are plain versions; the `wire-*` tasks of waves 6 and 7 replace them.

## Scope

- [screens.md](../scope/screens.md): Card details, Round end and podium, Corrections during a game (player leaves, player joins).
- [cards.md](../scope/cards.md): Hand rules (the full-hand choice; the game waits), Second Chance and Banned Letter (the pause after a miss).
- [rules.md](../scope/rules.md): Game end (podium, play again, back to lobby).
- [shop.md](../scope/shop.md): the shopping round (skip, and the timer that skips for the player).
- Owner decisions 7 (adding a player only at round end, not in the shop), 15 (the menu refuses player actions), 23, 27 (no removing with two players left), 28 (warn before switching to split).

## Files owned

From the roadmap: `src/screens/single/moments/{afterMiss,incomingCard,cardDetails,menu,podium}.tsx`. Added in review: `src/screens/single/moments/shop.tsx` (the roadmap row needs it). Under the tests-and-stories and translations rules, also `src/screens/single/moments/fallbacks.stories.tsx` (the glob in `SingleScreen.tsx` leaves `*.stories.tsx` out) and `src/i18n/pt-BR/single-fallbacks.ts`.

## Not included

- **No Usar** in the pause after a miss: `wire-after-miss` (Banned Letter needs the letter step, `wire-card-letter`).
- **No reveal step** of an earned card; the fallback goes straight to the choice. `wire-incoming-card`.
- **No Jogar** on card details: `wire-card-play`.
- **No buying** in the shop fallback: only Pular, and the timer skips for the player. `wire-shop` adds the options and the discard step.
- **No mode switch and no "Ver a palavra"** in the menu: the switch is drawn disabled with a reason, because it needs the warning screen (owner decision 28). The peek is `wire-peek-word`. See Decisions.
- **No real stage behind the layers.** Each fallback draws its block on an empty `Stage` (stone only), so it doesn't depend on `screen-single`'s `SingleStage`. The blocks bring their own dark veils, so little is lost.
- **No animation**, no engine change.

## How a fallback is drawn

Each file default-exports a `Moment` that returns `null` unless its condition holds, and otherwise a `fixed inset-0` layer holding `<Stage players={null} word={null} info={null} footer={null} overlay={block} controls={<HostControls … />} />`. The menu is the exception: a drawer, as drawn in `single-screen`.

| File               | Shows when                           | Layer  |
| ------------------ | ------------------------------------ | ------ |
| `afterMiss.tsx`    | `phase.kind === "afterMiss"`         | no z   |
| `shop.tsx`         | `phase.kind === "shop"`              | no z   |
| `podium.tsx`       | `phase.kind === "podium"`            | no z   |
| `incomingCard.tsx` | `view.pendingCards.length > 0`       | `z-10` |
| `cardDetails.tsx`  | `view.cardDetails !== null`          | `z-20` |
| `menu.tsx`         | `view.pauseReasons.includes("menu")` | `z-30` |

`screen-single`'s turn and round-end moments go inert and drop their shortcuts under the last three (and under `peek`). Each fallback's own keys do nothing while a layer above it is open (for example Esc in card details does nothing while the menu is open). Every `onMenu` sends `setPause { reason: "menu", paused: true }`.

## Steps

### 1. Translations, the pause after a miss and card details

- `src/i18n/pt-BR/single-fallbacks.ts`: `keepNew: "Guardar a carta nova"`, `playAgain: "Jogar de novo"`, `backToLobby: "Voltar ao lobby"`, `switchLater: "Troca de tela no meio da partida chega em breve"`. Everything else reuses existing keys (`ui-after-miss-prompt.decline`, `ui-incoming-card.ask` and `.refuse`, `ui-card-details.close`, `ui-host-controls.paused` and `.keyEsc`, `.keyEnter`).
- `afterMiss.tsx`: `AfterMissPrompt layout="stage"` with the player's name, `cards={phase.cards}`, `miss` = `{ kind: "letter", letter: phase.missed }` or `{ kind: "guess" }` when `missed` is missing (types.ts: missing after a wrong guess), `countdown={view.countdown}` (nothing renders if it is null), `now={useNow()}`, `onOpenCard(card)` → `openCardDetails` with the hand index of that card. Controls: one action "Não usar" (Esc) → `declineAfterMiss`.
- `cardDetails.tsx`: `CardDetails` (stage layout) with `card={view.cardDetails.card}` and `owner` = that player's name. Controls: `status` "O tempo está parado" (quiet) and "Fechar" (Esc) → `closeCardDetails`.
- Check: `pnpm typecheck && pnpm lint`; the stories of these two (step 4's file, started here).

### 2. The full-hand choice, the shop and the podium

- `incomingCard.tsx`: the first waiting card, `pending = view.pendingCards[0]`, its owner and their hand. `IncomingCard step="choose"` with `playerName`, `card={pending.card}`, `source`, `hand`, `onDiscard(d)` → `resolveIncomingCard { pending: pending.id, discard: d }` (a hand index swaps, `"new"` refuses), `onOpenCard("new")` → `openCardDetails { kind: "pending", id }`, `onOpenCard(i)` → the hand card. Controls: `status` "Qual carta sai?"; actions "Recusar a carta nova" → `discard: "new"`, and when the hand has room (`hand.length < config.handSize`) "Guardar a carta nova" → `discard: hand.length`.
- `shop.tsx`: `Shop` with `player` = `view.players` at `phase.order[phase.index]`, `prices={view.settings.shopPrices}`, `option={phase.option}`, `timer={view.countdown}`, `now={useNow()}` and `onSkip` → `shopSkip`. It gets no `onChoose`, `onDiscard` or `onBack`, so the options are not buttons. Controls: one action "Pular" (Esc) → `shopSkip`, reusing `ui-shop.skip`. When the timer runs out, `screen-single`'s ticker sends `timerExpired`, which skips for the player.
- `podium.tsx`: `Podium players={view.players}`. Controls: "Jogar de novo" (Enter, gold) → `playAgain`; "Voltar ao lobby" → `backToLobby`.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`: a game with the shop on and 2 rounds goes through the shop after round 1, where Pular moves to the next buyer. A game with 1 round ends on the podium, and both buttons work.

### 3. The menu

`menu.tsx`: `GameMenu` in a `fixed top-0 right-0 z-30` box that stops above the control line (90 px, as `GameMenu`'s stories), with:

- `players={view.players}`, `currentPlayer={view.turn?.player ?? null}`, `isNameFree={(name) => nameIsFree(view.players, name)}`, `screenMode`.
- `canRemove={view.players.length > config.minPlayers}`, `onRemove` → `playerLeaves`.
- `addBlocked`: `undefined` at a round end with room, `"full"` at a round end with 8, `"shop"` in the shop, `"midRound"` otherwise (decision 7); `onAddPlayer` → `playerJoins`.
- `onEndGame` → `endGame` alone: `toPodium` already clears every pause reason (`src/engine/winners.ts`).
- `onClose` and Esc → `setPause { reason: "menu", paused: false }`.
- The mode switch is drawn disabled, with the reason under it: `switchBlocked={t("single-fallbacks.switchLater")}` = "Troca de tela no meio da partida chega em breve". No `onPeek`. **`GameMenu` has no prop for this, and this task doesn't own `src/components/GameMenu/`.** Before this step, the roadmap row needs `GameMenu.tsx`, its stories and `ui-game-menu.ts`. The change: an optional `switchBlocked?: string` that disables the button and shows the note the way `addBlocked` does, and `onSwitchMode` becomes optional.
- Check: `pnpm typecheck && pnpm lint`; in `pnpm dev`, ≡ opens the menu and the timer stops, Fechar and Esc close it, Tirar removes a player and is disabled with two left, Encerrar shows the podium.

### 4. Stories

`fallbacks.stories.tsx`, title `Screens/Single/Fallbacks`, `layout: "fullscreen"`. Each story renders one moment with `view = singleView(makeState(…))`, `dispatch: fn()`, `panel: null`, `setPanel: fn()`, and a `play` that checks the dispatched action.

- Check: all four commands.

## Stories

- `AfterMissSecondChance`: Nina missed B; a `play` clicks Não usar, then presses Esc: `declineAfterMiss` each time.
- `AfterMissBoth`: Second Chance and Banned Letter.
- `AfterMissGuess`: no `missed`: "Nina errou o chute".
- `AfterMissUnderDetails`: with card details open too, Esc doesn't decline.
- `IncomingFullHand`: a streak card to Block, X-Ray and Double; a `play` clicks the first mark (`discard: 0`) and Recusar (`"new"`).
- `IncomingFaceDown`: a defense coming face down: no defense id in the DOM.
- `IncomingWithRoom`: two cards waiting and room in the hand: "Guardar a carta nova" sends `discard: 2`.
- `CardDetailsRare`: Toll with 2 rounds left; Esc sends `closeCardDetails`.
- `CardDetailsFaceDown`: "a defense", never which one.
- `ShopSkip`: Nina buying with 7 points and 40 s left; the options are not buttons; Pular and Esc send `shopSkip`.
- `ShopFullHand`: Nina with three cards: the shop draws its full-hand look, and Pular still works.
- `Menu`: five players mid-round: adding disabled ("Só no fim da rodada"), the mode switch disabled with its reason; Fechar sends `setPause` off; Encerrar, then Encerrar again, sends `endGame` and nothing else.
- `MenuTwoPlayers`: Tirar disabled.
- `MenuAtRoundEnd`: adding enabled; a new name sends `playerJoins`.
- `MenuEightPlayers`: the long list.
- `PodiumOneWinner`, `PodiumTie`, `PodiumEightPlayers`: a `play` clicks Jogar de novo (`playAgain`) and Voltar ao lobby (`backToLobby`).

## Risks and questions

- **Layer order is a contract with `screen-single`.** Its turn and round-end moments go inert under the same three conditions, and its animations sit above `z-30`. If either side changes, the other must follow; both plans list the table.
- **The roadmap row doesn't list the components.** These files use `AfterMissPrompt`, `IncomingCard`, `CardDetails`, `Shop`, `GameMenu`, `Podium`, `HostControls` and `Stage`, all merged in waves 3 and 4, and `playerLeaves` and `playerJoins`, merged in wave 4. No new dependency on `screen-single`.
- **`GameMenu` needs a prop this task doesn't own.** Disabling the mode switch with a reason needs `switchBlocked` in `src/components/GameMenu/GameMenu.tsx` (with a story and a `ui-game-menu.ts` key if the note has fixed text). The roadmap row must add these files, or a small task must add the prop first. Until then, step 3 can't draw the switch disabled.
- **Replaced later.** `wire-after-miss`, `wire-incoming-card`, `wire-card-details`, `wire-shop`, `wire-podium` (wave 6) and `wire-game-menu` (wave 7) overwrite these files; their plans can keep or drop the layer table.

## Decisions for the owner

- Chosen (review): the menu's mode switch is drawn disabled, with a reason, until `wire-game-menu`. Why: switching to split shows the word on the notebook, and decision 28 asks for a warning first. A silent switch would leak the word.
- Chosen (review): a plain shop moment (`Shop` and Pular) so a game with the shop on doesn't go blank between rounds.
- Chosen (review): Encerrar sends `endGame` alone, because `toPodium` clears the menu pause.
- Assumed: Tirar and Adicionar jogador already work in the fallback menu. Why: each is one dispatch the engine already checks, and a disabled button would show a false reason ("Só no fim da rodada" at a round end).
- Assumed: the full-hand fallback lets the host swap, refuse or keep the card, not only refuse. Why: `IncomingCard` already draws the marks; refusing alone would throw away every card earned with a full hand.

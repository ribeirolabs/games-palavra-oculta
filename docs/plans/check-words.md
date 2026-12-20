# Plan: check-words

## Goal

In split mode, Começar and Jogar de novo open a page that lists the game's words. The host can draw another or edit any of them, then starts round 1.

## Scope

- [screens.md](../scope/screens.md), Words page, and [rules.md](../scope/rules.md), Words and hints and Turns. The words page text is on `main`: rebase first.
- [Owner decisions](owner-decisions.md) 30 and 184 to 189.
- Design: [host-panel-words](../design/screens/host-panel-words.html), the Points and TV frames of [next-word-ideas](../design/screens/next-word-ideas.html), and `inbox/dev/next-word-swap.md`.

This plan assumes the recommended answers below.

## Files owned

- `src/engine/`: `types.ts`, `word.ts`, `reduce.ts`, `actions/words.ts` (new), `actions/startRound.ts`, `createGame.ts`, `playAgain.ts`, `backToLobby.ts`, with tests. `lastPlaceHold.edge.test.ts` lists every action, so it gains the new ones.
- `src/screens/words/` (new), `src/i18n/pt-BR/check-words.ts` (new), `src/App.tsx`, `src/screens/undo.ts`.
- `src/screens/lobby/LobbyScreen.tsx`, `src/screens/admin/moments/podium.tsx` and their stories; `src/screens/admin/pageCheck.ts`.
- `src/components/AdminHeader/`, `src/i18n/pt-BR/ui-admin-header.ts`.

## Not included

- The page on the single screen, or reopening it during a game.
- Undo on the page: like the lobby, it has no Desfazer.
- A maximum number of rounds in the lobby.

## State

- `GameState.words?: WordEntry[]`: the words still to be played, in order.
- The `lobby` phase gains `checking?: true` while the page is open. Staying in `lobby` means the TV already shows "Já vai começar" and the engine already refuses every game action. The list must never go inside `phase`, because the TV's view includes it.
- New actions: `openWords`, `swapWord { index }`, `editWord { index, word, category }`, `moreWords`. In `reduce.ts` they aren't refused by a pause, and in `undo.ts` they have no label.

Old saves have neither field and keep drawing each word at random. No migration.

## Steps

### 1. The engine

**Filling the list.** One helper in `words.ts` fills the list to a length, keeping what is there. Rounds games have exactly one word per round. The others have at least 10, and `moreWords` adds 10.

**Drawing.** `pickWord` also takes the listed words and compares without accents, case or extra spaces, so a typed "jacare" blocks "jacaré". It prefers words neither used nor listed, then any not listed, then any. So a game with more rounds than unused words still gets a full list, as today's rule allows repeats.

**The actions:**

- `openWords` works from a valid lobby or the podium. From the podium it resets the players as `backToLobby` does, but keeps `usedWords` and the words not reached.
- `swapWord` is refused when no word is both unused and unlisted.
- `editWord` uses a validation function that the page shares. It refuses, in this order: no letter, a character that isn't a space, a hyphen or a letter from A to Z once its accent is removed, more than 23 characters, and a word already on another row. The A to Z check matters because the board can't hide or call "ß" or "Ж". It saves the word trimmed, with single spaces and in lower case, like the game's list. A word from an earlier game tonight is allowed, since the host chose it.
- `backToLobby` also works while checking. It keeps `words` and clears `usedWords` (decision 30).

**Playing:**

- `newRound` takes the first word of `words`, or draws one if there is none. Only then does the word join `usedWords`, so words not reached never count as used.
- `buildGame` stops clearing `usedWords`, since every way into the lobby already does, and `playAgain` drops its own override. It drops `words` in single mode, where the host may be playing.
- `createGame` still deals the hands and starts round 1 paused, in one action. The page's Começar jogo sends it.

**Replay:** every draw uses its action's seed, so the same actions give the same game.

Check: `pnpm test:run`.

### 2. The header

Before round 1, `AdminHeader` shows "10 rodadas" ("1 rodada" for one), "Meta: 50 pontos", or nothing in Endless. Without `onOpenMenu`, Partida is disabled.

Check: stories.

### 3. The page

`WordsScreen` takes `state` and `dispatch`, like `LobbyScreen`. Layout, texts and validation messages follow the design. The open row and its error are local state.

- Reuse `AdminHeader`, `adminButton`, `menuButton`'s outline look, `thinScrollbar` and the `categories` texts.
- The suggestions are a native `<datalist>` and the category a native `<select>`. The field has `maxLength` 23, so that limit needs no message.
- Focus returns to Editar after Salvar or Cancelar.
- Começar jogo ignores the second click of a double-click, because it sits where the lobby's Começar was.
- `expectPage` needs a word board today: make that part optional.

Check: stories.

### 4. The wiring

- `App.tsx` shows the page when the phase is `checking`.
- In split mode the lobby's Começar sends `openWords`, after the missing-TV warning as today. The admin's Jogar de novo sends it too. Single mode doesn't change.

Check: the full command from `AGENTS.md`. Then in `pnpm dev`, with the TV open, play a game, reload on the page, switch screens during a round, and play again.

## What follows from this

- **Undo:** `createGame` clears the history, so undo stops at round 1's start, as today. Undoing "next round" brings the list back, so the same word comes again.
- **Switching screens mid-game** changes only the mode: the list goes on being played, both ways. A game started on the single screen has no list.
- **Reload:** the page reopens with the same words. Only an unsaved edit is lost.
- **Starting hands:** they have no animation today (`createGame` drops those events), and that stays. The TV moves to the stage on Começar jogo.

## Tests

In `words.test.ts`, unless an existing file fits better.

- Lobby with 10 rounds, `openWords` → 10 different words, `checking`, no round, no cards dealt.
- Points or Endless → 10 words; `moreWords` → 20, the first 10 unchanged.
- Invalid lobby, mid-game or already checking → refused.
- `swapWord` → only that row changes, to an unused and unlisted word. Nothing left → refused.
- 330 rounds → 330 words, with repeats only after all 320 are listed.
- `editWord`: each refusal; 23 characters accepted and 24 refused; "JACARÉ" refused when "jacare" is on another row; a new category for the same word accepted; " Pão de Mel " saved as "pão de mel".
- `createGame` from the page → round 1 has the first word and its category, is paused, and has no `cardEarned` event.
- Three rounds → the first three words, in order. Points past the list → a random unused word.
- Typed "jacare" already played → "jacaré" isn't drawn later.
- Game ended in round 4 of 10 → 4 used words. `openWords` → the 6 left come first, then 4 new ones that weren't used.
- Voltar → a lobby with `words` kept and `usedWords` empty. Then 5 rounds → the first 5; 12 rounds → 2 more.
- Voltar, single mode, `createGame` → no list. `playAgain` in single mode → the same.
- `setScreenMode` mid-game, both ways → `words` unchanged.
- The same round end with two seeds → the same listed word.
- Same actions and seeds → same game.
- `publicView`, on the page and in round 1 → no listed word, no `words` field, and no category or tiles on the page.
- An old save mid-game or at the podium → next round and `openWords` work.

**Existing tests that change:** `createGame.test.ts`, where two cases expect `buildGame` to clear `usedWords`.

## Stories

- `WordsScreen`: 10 rounds, 1 round, 25 rounds, Points, after "Ver mais", Endless, longest phrases, a 23-letter word, editing, each error, a suggestion filling in the category, nothing left to draw, TV off, double-click, and the whole flow. `expectPage` at 480x600, 960x600, 1024x768, 1440x900 and 2560x1080.
- `TvScreen` with a checking state, in the same story file: "Já vai começar" and no word.
- `AdminHeader`: before round 1 in each mode, Partida disabled.
- Lobby and admin podium stories: expect `openWords` in split mode.

## Size

This is more than one 15-minute review. Build it on one branch and review it in two parts: step 1, which changes nothing on screen, then steps 2 to 4. They could also be two tasks, `engine-check-words` and `check-words`.

## Overlaps with open worktrees

From their plans, not their diffs:

- `double-whole-turn`: `types.ts`, where it only changes comments.
- `wire-shop`: none. If its `shop-buy-option` task goes ahead, `types.ts` and `lastPlaceHold.edge.test.ts`.
- `anim-attack-open`, `wire-admin-shortcuts`, `sound-map`: none.

## Risks

- `App.tsx` says no later task edits it. This one has to, by one condition.
- A 23-letter word with no spaces stays on one row and shrinks. It is one letter longer than the longest board story, so check it on the TV.

## Questions for the owner

The simplest option comes first.

1. **Voltar, then Começar: what happens to the checked words?** (a) All are drawn again. (b) They stay, and only a change in the number of rounds adds or removes some. **Recommended: b**, so fixing a name doesn't lose the host's edits. It costs almost nothing.
2. **Where does Voltar go after Jogar de novo?** (a) To the lobby, as "Voltar ao lobby" does, which also forgets the used words. (b) Back to the podium, which means keeping the finished game. **Recommended: a.**
3. **What happens to words not reached when a game ends early?** (a) They go back to the pool, and Jogar de novo draws a new list. (b) They come first in the next list. **Recommended: b**, since the host already checked them and may have typed some. "Voltar ao lobby" drops them.
4. **What does Sortear do when every word was used or is listed?** (a) It turns grey, and Editar still works. (b) It brings back words from earlier games tonight. **Recommended: a**, since avoiding those is the point of the page.
5. **What does Partida do on this page?** (a) It is greyed out: Voltar leads to the lobby, which has the players and the screen mode. (b) It opens with only the screen switch, which needs a design. **Recommended: a.**

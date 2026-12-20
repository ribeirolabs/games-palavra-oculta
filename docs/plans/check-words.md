# Plan: check-words

## Goal

In split mode, Começar and Jogar de novo open a page that lists the game's words. The host can draw another or edit any of them, then starts round 1.

## Scope

- [screens.md](../scope/screens.md), Words page, and [rules.md](../scope/rules.md), Words and hints and Turns.- [Owner decisions](owner-decisions.md) 30 and 184 to 189.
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

**Setting the list's length.** One helper in `words.ts` keeps the words already there, in order, and draws the missing ones. In Rounds games it also cuts the extra ones from the end, so there is exactly one word per round. The other modes have at least 10 and are never cut. `moreWords` adds 10, and is refused in Rounds games.

**Drawing.** `pickWord` gets an optional third argument, the listed words. Without it, it makes the same single draw from the same words as today, so the seeded tests in `startRound.test.ts` still pass. It now compares without accents, case or extra spaces, so a typed "jacare" blocks "jacaré".

It picks a word that is neither used nor listed. Only when none is left, as today, can a word repeat: first one that isn't listed, then any. This is how a game with more rounds than unused words still gets a full list. Decision 30 covers the normal case.

**The actions:**

- `openWords` works from a valid lobby or the podium. From the podium it first resets the whole game (players, round, effects, waiting and held-back cards, events, timers) through a helper taken out of `backToLobby`, so both reset the same things. Then it puts back `usedWords` and the words not reached, sets the list's length and sets `checking`.
- `swapWord`, `editWord` and `moreWords` work only while `checking`. `swapWord` is also refused when no word is both unused and unlisted.
- `editWord` uses a validation function that the page shares. It first turns the text into NFC, trims it and squeezes its spaces, then refuses, in this order:
  1. No letter at all: "Escreva uma palavra".
  2. A character that is not a space or a hyphen, and for which `letterAt` returns null: "Use só letras, espaços e hífens". This includes "ß" and "Ж", which the board can't hide or call. They need no message of their own.
  3. More than 23 NFC characters. The field already stops this, so it has no message.
  4. A word on another row: "Essa palavra já está na lista".

  It saves the word in lower case, like the game's list. A word from an earlier game tonight is allowed, since the host chose it.

- `backToLobby` has two cases. Both clear `usedWords` (decision 30):
  - **Voltar on the page** keeps `words`, so Começar opens the same list.
  - **"Voltar ao lobby" at the podium** drops `words`, so the next list is new.

**Playing:**

- `newRound` takes the first word of `words`, or draws one if there is none. Only then does the word join `usedWords`, so words not reached never count as used.
- `buildGame` drops `words` in single mode, where the host may be playing. Being there, the rule covers both `createGame` and `playAgain`.
- `buildGame` stops clearing `usedWords`, since every way into the lobby already does. `playAgain` no longer needs its own line for it.
- `createGame` still deals the hands and starts round 1 paused, in one action. The page's Começar jogo sends it.

**Replay:** every draw uses its action's seed, so the same actions give the same game.

Check: `pnpm test:run`.

### 2. The header

Before round 1, `AdminHeader` shows "10 rodadas" ("1 rodada" for one), "Meta: 50 pontos", or nothing in Endless. Without `onOpenMenu`, Partida is disabled.

Check: stories.

### 3. The page

`WordsScreen` takes `state` and `dispatch`, like `LobbyScreen`. Layout, texts and validation messages follow the design. The open row and its error are local state.

- Reuse `AdminHeader`, `adminButton`, `menuButton`'s outline look, `thinScrollbar` and the `categories` texts.
- The suggestions are a native `<datalist>` and the category a native `<select>`. The field has `maxLength` 23, which counts UTF-16 units, so the engine's NFC count is the real rule. The two differ only for pasted text with separate accents, which the field cuts sooner.
- Focus returns to Editar after Salvar or Cancelar.
- Começar jogo ignores the second click of a double-click, because it sits where the lobby's Começar was.
- `expectPage` needs a word board today: make that part optional.

Check: stories.

### 4. The wiring

- `App.tsx` shows the page when the lobby phase is `checking`. This branch goes before the `lobby` one, which would otherwise catch it.
- In split mode the lobby's Começar sends `openWords`, after the missing-TV warning as today. The admin's Jogar de novo sends it too. Single mode doesn't change.

Check: the full command from `AGENTS.md`. Then in `pnpm dev`, with the TV open, play a game, reload on the page, switch screens during a round, and play again.

## What follows from this

- **Undo:** `createGame` clears the history, so undo stops at round 1's start, as today. Undoing "next round" brings the list back, so the same word comes again.
- **Voltar after Jogar de novo** goes to the lobby, as design's answer says, and the used words are forgotten (decisions 30 and 189).
- **Switching screens mid-game** changes only the mode: the list goes on being played, both ways. A game started on the single screen has no list.
- **Reload:** the page reopens with the same words. Only an unsaved edit is lost.
- **Starting hands:** they have no animation today (`createGame` drops those events), and that stays. The TV moves to the stage on Começar jogo.

## Tests

In `words.test.ts`, unless an existing file fits better.

- Lobby with 10 rounds, `openWords` → 10 different words, `checking`, no round, no cards dealt.
- Points or Endless → 10 words; `moreWords` → 20, the first 10 unchanged.
- Invalid lobby, mid-game or already checking → refused.
- `openWords` from a podium with effects, waiting and held-back cards, events and a round → all reset, as after `backToLobby`, with `usedWords` kept.
- `swapWord`, `editWord` and `moreWords` in a plain lobby, mid-game and at the podium → refused. `moreWords` in a Rounds game → refused.
- `swapWord` → only that row changes, to an unused and unlisted word. Nothing left → refused.
- 330 rounds → 330 words, with repeats only after all 320 are listed.
- `editWord`: each refusal, with "ß" and "Ж" as wrong characters; 23 characters accepted and 24 refused, also when typed with separate accents; "JACARÉ" refused when "jacare" is on another row; a new category for the same word accepted; capitals and extra spaces removed from "Pão de Mel".
- `createGame` from the page → round 1 has the first word and its category, is paused, and has no `cardEarned` event.
- `buildGame` while `checking` → a plain `lobby` phase. `createGame` goes straight on to the first turn, so only `buildGame` can show this.
- A `startRound` refused because nobody can play → `words` unchanged.
- Shop on → the round after the shop takes the next listed word, and only one.
- Three rounds → the first three words, in order. Points past the list → a random unused word.
- Typed "jacare" already played → "jacaré" isn't drawn later.
- Game ended in round 4 of 10 → 4 used words. `openWords` → the 6 left come first, then 4 new ones that weren't used.
- Voltar → a plain lobby with `words` kept and `usedWords` empty. Then 5 rounds → the first 5; 12 rounds → 2 more.
- "Voltar ao lobby" at a podium with words left → no `words`.
- Voltar, single mode, `createGame` → no list. `playAgain` in single mode → the same.
- `setScreenMode` mid-game, both ways → `words` unchanged.
- The same round end with two seeds → the same listed word.
- Same actions and seeds → same game.
- `publicView`, on the page and in round 1 → no listed word, no `words` field, and no category or tiles on the page.
- An old save mid-game or at the podium → next round and `openWords` work.

**Existing tests that change:** `createGame.test.ts`, where two cases expect `buildGame` to clear `usedWords`.

## Stories

- `WordsScreen`: 10 rounds, 1 round, 25 rounds, Points, after "Ver mais", Endless, longest phrases, a 23-letter word, editing, each error, a suggestion filling in the category, nothing left to draw, TV off, double-click, and the whole flow. `expectPage` at 480x600, 960x600, 1024x768, 1440x900 and 2560x1080.
- Undoing "next round", in the same story file → the list is back, and the next round has the same word. It uses the real `restore`, as `reaction.stories.tsx` does, because undo is in `src/storage`, which has no automated tests.
- `TvScreen` with a checking state, in the same story file: "Já vai começar" and no word.
- `AdminHeader`: before round 1 in each mode, Partida disabled.
- Lobby and admin podium stories: expect `openWords` in split mode.

## Size

One task on one branch, reviewed in two parts:

1. Step 1, which changes nothing on screen: `code-reviewer` and `rules-tester`.
2. Steps 2 to 4: `code-reviewer` and `design-reviewer`.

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
2. **After a game that ended early, what does Jogar de novo do with the words not reached?** (a) They go back to the pool, and the list is all new. (b) They come first in the new list. **Recommended: b**, since the host already checked them and may have typed some. Either way, "Voltar ao lobby" at the podium drops them.
3. **What does Sortear do when every word was used or is listed?** (a) It turns grey, and Editar still works. (b) It brings back words from earlier games tonight. **Recommended: a**, since avoiding those is the point of the page.
4. **What does Partida do on this page?** (a) It is greyed out: Voltar leads to the lobby, which has the players and the screen mode. (b) It opens with only the screen switch, which needs a design. **Recommended: a.**

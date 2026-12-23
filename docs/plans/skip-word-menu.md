# Plan: skip-word-menu

## Goal

The Partida menu, on the admin and the single screen, has "Pular palavra", which skips the word in play. When no word is in play it stays visible, greyed.

## Scope

- [screens.md, "Skipping the word"](../scope/screens.md) and [rules.md, Round end](../scope/rules.md#round-end), owner decision 230.
- [screens.md, "Disabled, not hidden"](../scope/screens.md), owner decision 133.
- Design: asked in `inbox/design/skip-word-menu.md`. Where the item goes, its icon, its greyed look, and whether it asks first come from its answer. Building waits for it, and for skip-word-engine, sit-out-menu and sit-out-getting in `main`.

## Behavior

- **When it works:** while a word is in play and no card waits. It is greyed at the round end, in the shop and at the podium, like "Ver a palavra", and also while any player's full-hand choice or shown card waits (`view.pendingCards`), when "Ver a palavra" still works (owner's answer to skip-word-engine, 2026-12-23). A Cut In guess, a card pick, a countdown and a manual pause don't grey it. Whether the waiting card shows a reason is asked in the design message.
- **Asking first:** the request to design suggests an in-place question like the one for "Encerrar" ("Pular esta palavra?", "Pular", "Voltar"), because undo can't hide a word the players have seen. If design answers that one click is enough, step 2 drops the question.
- **After the skip the menu closes,** as it does after "Encerrar", so the host and the single screen's players see the word being revealed. Neither the scope nor design says this; it follows the existing item that also ends something for everyone.
- **Undo** brings the word back with the menu closed. This needs no work here: undo keeps the menu as it is now, not as it was.

## Steps

1. **`src/screens/gameMenu.ts`**: one `wordInPlay` check on `view.phase.kind`. `gameMenuProps` returns `canPeek: wordInPlay`, and `onSkipWord`, which is undefined when `view.turn` is null or `view.pendingCards` isn't empty, the engine's own guard, like `onEndGame`. `onSkipWord` dispatches `setPause` with `reason: "menu", paused: false`, then `skipWord`. The order matters: every action empties `events`, so closing the menu last would drop `roundEnded` and the reveal would never play. The clock resumes only for the instant between the two.
2. **`src/components/GameMenu/GameMenu.tsx`** (and `variants.ts` only if the design needs it): the optional prop `onSkipWord`; without it the button is drawn disabled. The question is one more `kind` of the existing `Open` state, so only one is open at a time, and Voltar returns the focus as it does today.
3. **`src/screens/single/moments/menu.tsx`**: delete its own `canPeek` line, now in the shared props. This file isn't on the roadmap's list; it is one deleted line.
4. **`src/i18n/pt-BR/skip-word-menu.ts`**: the new words. "Voltar" reuses its key.
5. **`GameMenu.stories.tsx`**:
   - enabled, on the admin (no "Ver a palavra") and on the single screen;
   - greyed;
   - skipping: the first click sends nothing, Voltar closes the question with the focus back on the button, and confirming calls `onSkipWord` once;
   - from real game states through `hostView` and `gameMenuProps`, the way sit-out-menu's stories do it: enabled in a turn, under a manual pause and in a Cut In guess; greyed at the round end, in the shop, at the podium and while a card waits; and confirming dispatches the menu's close, then `skipWord`. Run through `reduce`, the two leave `roundEnded` in `events` and no `menu` pause.

## Not included

- What a skip does, and its label on Desfazer (skip-word-engine).
- The reveal on the TV and the single screen: it is the round end's own.

## Checks

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`, side by side.
- `pnpm test:stories src/components/GameMenu src/screens/single/moments/menu.stories.tsx`: the second one covers "Ver a palavra" greyed, which step 3 touches.
- `code-reviewer`, `product-manager` and `design-reviewer`, in parallel.

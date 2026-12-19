# Plan: wire-peek-word

## Goal

In single-screen mode, while the `peek` pause reason is set, the host sees the "Só o host olha agora" warning over the whole screen. The word shows only while they hold the button (or Enter), and the timer stays stopped until they close the warning with Fechar or Esc.

## Scope

- [screens.md](../scope/screens.md) (Seeing the word): "it is in the game menu, behind a warning screen, and shows only while the host holds the button." The single screen "never shows anything that would help a player unless the host presses the button."
- [rules.md](../scope/rules.md) (Turns): while the word peek is on, the game refuses player moves and every countdown pauses. The engine already does this (`engine-host-pause`, `engine-pause-gate`).
- Design `single-screen`, frames "Ver a palavra: primeiro o aviso" and "Ver a palavra: só enquanto segura". `PeekWord` (ui-peek-word) already draws both.

## Files owned

From the roadmap: `S/single/moments/peek.tsx`. By the roadmap's "Tests and stories" rule it also owns `S/single/moments/peek.stories.tsx` (new). `SingleScreen`'s glob already leaves `*.stories.tsx` out.

## How the peek is reached today

Nothing in the app sets `peek` yet. Only engine tests dispatch `setPause { reason: "peek" }`. The menu fallback (`S/single/moments/menu.tsx`) passes no `onPeek`, so `GameMenu` hides "Ver a palavra". Until `wire-game-menu` (wave 7) passes `onPeek={() => dispatch({ type: "setPause", reason: "peek", paused: true })}`, the moment can be seen in two ways:

- In Storybook (`Screens/Single/Peek`), from a state with `pauseReasons: ["peek"]`. This is how the done-when is checked.
- In `pnpm dev`, after a reload, if a saved game already has `peek` set. Normal play never sets it, so in practice Storybook is the only way.

The rest is already in place. `singleView` keeps the word only while `peek` is set. `isCovered` already counts `peek`, so the turn and round-end moments go inert and drop their shortcuts under it. `setPauseReason` stops both timer slots, and `history.ts` carries the host's pause reasons across an undo.

## Not included

- **The menu item.** `wire-game-menu` adds `onPeek` and decides whether opening the peek also closes the menu.
- **The admin.** Split mode shows the word in the admin panel, so it has no peek, and the TV never mounts single moments.
- **Engine changes.** None are needed.
- **Fixes to other moments' keys under the peek.** See Risks.

## Steps

### 1. The moment

`src/screens/single/moments/peek.tsx`, following `menu.tsx`:

```tsx
function Peek({ view, dispatch }: MomentProps) {
  const [showing, setShowing] = useState(false);
  return (
    <PeekWord
      word={view.word}
      tiles={view.tiles}
      prizePosition={view.prizePosition}
      showing={showing}
      onHoldChange={setShowing}
      onClose={() =>
        dispatch({ type: "setPause", reason: "peek", paused: false })
      }
    />
  );
}

const PeekMoment: Moment = (props) =>
  props.view.pauseReasons.includes("peek") ? <Peek {...props} /> : null;
export default PeekMoment;
```

- Holding and letting go are local state only. They never dispatch, so `peek` stays set and the timer stays stopped for as long as the warning is open. Only Fechar or Esc clears it.
- `showing` starts as `false` on every mount, so a reload with `peek` saved opens on the warning, never on the word.
- `PeekWord` handles the rest: it is `fixed z-50` (above the Animations layer at z-40), autofocuses the hold button, hides the word on blur, ignores Esc while the word shows, and renders the tiles only while `showing`.

Check: `pnpm typecheck && pnpm lint`.

### 2. Stories

`src/screens/single/moments/peek.stories.tsx`, title `Screens/Single/Peek`, `layout: "fullscreen"`. The component is the moment itself, with `view = singleView(state)`, `dispatch: fn()`, `panel: null` and `setPanel: () => {}`.

The state is a turn in "aeroporto", with A, O and T on the table and the prize at index 7 (the same word as `PeekWord`'s `Showing` story) and a running turn timer. It is passed through `setPauseReason(state, "peek", true, now)` from `E/timer.ts`, so the engine stops the timer, as it will when the menu dispatches.

Check: `pnpm storybook`, then run all four commands.

## Stories

- `Warning`: the state above. The play finds no tile (`queryAllByRole("img")` is empty).
- `HoldToSee`: the play focuses the hold button, presses `{Enter>}` and finds 9 tiles, then releases with `{/Enter}` and finds none. It checks that `dispatch` was never called, since nothing resumes the timer. Then `{Escape}` sends `setPause { reason: "peek", paused: false }`.
- `NotPeeking`: the same state without `peek`. The moment renders nothing and `view.word` is `""`.
- `LongPhrase`: "pão de queijo com café coado" (the hard state from AGENTS), held in a play so the wrap shows.

Full hand, cursed, blocked, out of the round and eight players don't change this screen: the warning covers the stage.

## Tests

The engine is unchanged. These existing tests already cover the rules this task relies on:

- `E/timer.test.ts`: the peek pauses every countdown, and clearing it resumes them.
- `E/view.test.ts`: the single screen's view has no word unless the host is peeking.
- `E/pauseGate.edge.test.ts` and `E/reduce.test.ts`: moves are refused while the peek is on.
- `src/storage/history.ts` keeps the host's reasons, `peek` included, across an undo. No test names `peek` there, but the code treats it the same as `manual` and `menu`.

## Risks and questions

- **Other moments' keys fire under the peek.** The fallbacks in `afterMiss.tsx`, `incomingCard.tsx`, `podium.tsx`, `shop.tsx` and `menu.tsx` don't treat `peek` as covering, and listen on the window in capture (`cardDetails.tsx` already counts `peek` and goes inert). With the peek on top of one of them, Esc or Enter reaches them too. The engine refuses the player moves (`declineAfterMiss`, `shopSkip`, `resolveIncomingCard`), but these go through:
  - `PeekWord` doesn't trap focus and those layers aren't `inert`, so Tab or Shift+Tab can reach hidden controls, such as the menu's "Encerrar jogo", and Enter presses them.
  - With the menu still open under the peek, one Esc closes both. The menu's Esc listener doesn't check for the peek, so it clears `menu` while `PeekWord` clears `peek`, and the clock starts again.
  - At the podium with the focus off the hold button, Enter sends `playAgain`.

  None of this can happen until `wire-game-menu` opens the peek. These files aren't owned here. `wire-game-menu` and the tasks that replace the other moments (`wire-card-details`, `wire-podium`, `wire-after-miss`, `wire-incoming-card`, `wire-shop`) should decide whether they are covered with `isCovered(view)`, and use it for `inert` as well as for their shortcuts. Worth adding to those rows.

The product-manager found the scope silent on all three questions below. All three belong to `wire-game-menu`, and none blocks this task. These are its recommendations:

- **Q1: where does closing the peek go?** Back to the menu: `menu` stays set, so the clock stays stopped. This moment works with that as it is, because the menu shows again when `peek` clears.
- **Q2: should "Ver a palavra" work in the app before wave 7?** No, wait for `wire-game-menu`. Until then the peek can be reached only in Storybook.
- **Q3: when does the menu offer "Ver a palavra"?** Only while a word is in play. During the shop, `state.round` still holds the previous round. At the podium after a game that ended mid-round, the word was never revealed. In both cases the peek would show a stale word with dashed tiles.

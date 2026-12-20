# Plan: card-pressure-anytime

## Goal

Pressão is played on a chosen player, on any player's turn. The turn player drops to 5 seconds at once; anyone else gets 5 seconds on their next turn. An icon marks who is under it.

## Scope

- [cards.md](../scope/cards.md): Hand rules and Pressure. [rules.md, Turns](../scope/rules.md#turns): letter time. [screens.md, Corrections](../scope/screens.md#corrections-during-a-game): Player leaves.
- [Owner decisions](owner-decisions.md) 20, 31, 37, 43, 98, 99, 110, 133, 161 to 169, 172 and 175. Decision 168 (no out-of-turn Pressure during a typed word or a Cut In guess) is a standing assumption.
- Design: [pressure-anytime](../design/screens/pressure-anytime.html), [host-panel-pressure-anytime](../design/screens/host-panel-pressure-anytime.html), [player-marks](../design/screens/player-marks.html), and `inbox/dev/card-pressure-anytime.md`.

## Files owned

The roadmap leaves them to this plan.

- `src/engine/`: `types.ts`, `view.ts`, `timer.ts`, `cards/pressure.ts`, `actions/playCard.ts`, `actions/chooseTarget.ts`, `actions/playerLeaves.ts`, `config.ts`, `reaction.ts` (exports `hasDefense`), with tests.
- `src/components/`: `marks.ts`, `PlayerPanel/`, `TargetPicker/`, `CutInTab/`.
- `src/screens/{single,admin}/moments/cutIn.tsx`.
- `src/i18n/pt-BR/i18n-cards.ts` and `wire-cut-in.ts`; `src/theme/colors.css`.
- The stories listed below.

## Not included

- Keys for either card, or new animations.
- The offers on the TV, which never shows them.
- Jogar in the details of another player's Pressão: the offer is the only way to play it out of turn.
- **A card flying back on Cancelar out of turn.** `anim-cancel-play` plays only when the card returns to the turn player's hand, and its approved design asks for no motion otherwise. The pick closes in one frame, the card is back in its holder's panel, and the timer runs on from its old time. A flight to a panel would need a new design. The turn player's own Pressão does fly back, with no change.

## Steps

### 1. The rule

- `types.ts`, `playCard.ts`: a new timing, `anyTurn`, allows the card in phase `turn`, whoever's turn it is. The phase and the existing checks already refuse it everywhere else (see Tests). `cardsPlayed` counts it only for the turn player.
- `playCard.ts`: opening an `anyTurn` pick adds the existing `reaction` pause reason, so the turn timer stops. Landing, defending and `endStep` already remove it. Cut In is closed during the pick, because the phase isn't `turn`.
- `timer.ts`: `capTurnTime` lowers the timer's length and time left to 5 seconds, running or stopped, and never raises the time left. `addTurnTime` then refills only to 5. It gives the timer a new id, so the bar is redrawn instead of growing.
- `pressure.ts`: it needs a target. A player is under Pressure while an effect is unspent, or while a spent one is on the turn player. `canTarget` refuses them, which also filters Reverse and Deflect. `canPlay` needs one other valid target. Landing on the turn player stores a spent effect and caps the timer; on anyone else, an unspent one. `turnStart` and `turnSeconds` stay.
- **The wait under the scene** (answer 3): when Pressure lands on the turn player and the attack scene covers the word, the 5 seconds show at once but start counting after the scene. `capTurnTime` takes the wait and moves the timer's end later by it. The wait is a number in `config.ts`, and `hasDefense` is exported from `reaction.ts` to tell which landings have a scene. No wait when they hold no defense and it wasn't sent back, or when they already had less than 5 seconds. A pause or a correct letter during the wait ends it early, with 5 seconds left.

Check: engine tests. The turn player can already aim Pressão on every screen.

### 2. Players leaving

`chooseTarget.ts` always stores `caster` on the attack, and redirects keep it. `playerLeaves.ts` falls back to the turn player only when it is missing, in older saves. In a countdown or a Deflect pick, the first match wins:

1. The caster leaves → discarded.
2. The last sender (`from`) leaves → discarded.
3. The target leaves → the card returns to the caster, even when the target is the turn player.
4. Another player in the chain leaves → discarded.
5. The turn player leaves, uninvolved → the card returns to the caster (answer 1).
6. Anyone else → the attack goes on.

This replaces today's first check, which discards whenever the turn player leaves.

For a target pick, today's branch discards the card when its owner or the turn player leaves. New code (answer 1): when the turn player leaves someone else's pick, the card goes back to `play.player` with its `roundsLeft`, through a helper extracted from case 3.

When whoever cast Pressure leaves, its effect and mark end, as screens.md says. The 5-second limit lives in the timer, not in the effect, so letters still refill only to 5 seconds for the rest of that turn.

Check: engine tests.

### 3. The mark and the texts

- `types.ts`, `view.ts`, `marks.ts`: `pressured`, last in the order. Its label is the card's name, "Pressão".
- `PlayerPanel` and `TargetPicker` variants: a `pressure` slot with Toll's sizes. "Próximo" and "Fora da rodada" already give way before the name is cut; four marks must keep that. The host tile says "Pressão" after "Pedágio" in the label chain.
- The field is required, so the stories and type tests that set marks change in this step.
- `i18n-cards.ts`: the new card texts (answer 2).

Check: stories. `anim-attack-defend` finds the icon by its name, so the card lands on it.

### 4. The offers

- `view.ts`: `hostView.pressure` lists who can play it now, without the turn player, who uses Cartas.
- Single: one tab per card under the holder's panel, Fura-fila first, all 56 px. Both stay inside `CutInOffer`, which `single/moments/turn.tsx` draws only while no word guess is open. The engine can't see typing, so that check covers Pressão too, and `turn.tsx` doesn't change. Keep `data-part="cut-in"`, which animations query.
- Remove Cut In's keys 4 to 9, their chips and `aria-keyshortcuts`.
- Admin: one box with a line per card and a button per holder replaces the banner.
- Both are grey and disabled while paused. Add the missing colors to the theme.

| Place                  | Fura-fila                                 | Pressão                                 |
| ---------------------- | ----------------------------------------- | --------------------------------------- |
| Tab                    | "Fura-fila"                               | "Pressão"                               |
| Admin line             | "Furou a fila"                            | "Jogou Pressão"                         |
| Screen reader          | "{name} fura a fila"                      | "{name} joga Pressão"                   |
| Screen reader, tab off | "{name}: Fura-fila indisponível na pausa" | "{name}: Pressão indisponível na pausa" |

Admin buttons show only the name. `canCutIn`, `whoCutIn`, `untilTurnEnds`, `backWhenResumed` and `guessed` go away.

Check: stories, then the full command from `AGENTS.md`.

## State

`CardTiming` gains `anyTurn`; `mark` gains `"pressured"`; `PublicPlayer.pressured: boolean`; `HostView.pressure: PlayerId[]`; `Attack.caster?: PlayerId`. No new action and no migration: an old unspent effect waits for its player's next turn.

## Tests

Ana's turn, 45 s left, with bruno and carla, unless said.

**Playing**

- Ana, before or after a letter or card → picks bruno, carla or an out player.
- Bruno plays on ana's turn → the pick is his; `cardsPlayed` unchanged.
- Refused for an out holder and during another pick, a countdown, a Cut In guess, a full-hand choice, open card details, a host pause, round end and shop.
- Ana misses with Second Chance in hand → bruno's is refused in the pause, allowed once she plays it.
- Pick open for 10 s → still 45 s; Cut In refused, then open again after landing.

**Landing**

- On ana at 45 s → 5 s. At 3 s → 3 s. At zero → zero.
- Ana holds a defense and lets it through, or it is sent back to her → 5 s left until the scene ends, then counts down. With no scene, or with 3 s left → counts at once. A pause or a letter during the wait → 5 s left, no wait after.
- The wait in `config.ts` covers the scene's length.
- On ana, then a correct letter at 2 s → 5 s.
- On ana, then a miss and Second Chance, then a correct letter → never above 5 s.
- On carla → ana keeps 45 s; carla's next turn has 5 s, the one after is normal.
- Ana hit mid-turn, then again on bruno's turn → one 5 s turn with one effect, then a normal one.
- Timer stopped by the menu (a leave makes Deflect fall back on ana) → 5 s once resumed.
- On blocked carla → waits through the lost turn.
- Round ends first → an unspent one carries over; one that hit mid-turn is used up.
- Two players → both directions work.

**Defenses**

- Bruno attacks carla, who holds a defense → ana's timer stays at 45 s through the countdown. After Shield or Capture it runs on from 45 s, and nobody is marked.
- Ana's Pressure reversed by bruno → ana drops to 5 s now.
- Bruno's, reversed by ana → bruno gets 5 s next turn; ana keeps her time.
- Deflected onto ana → drops now.
- Sender already under Pressure → Reverse refused, and the Deflect list leaves them out.
- The sender is the only one left to deflect to, and already under Pressure → Deflect refused. If a leave causes this during the Deflect pick → discarded (decisions 37 and 99).

**Mark and lists**

- Marked from landing until the pressured turn or the round ends, not during the countdown.
- Target already pressured → refused; everyone pressured → not playable; after the pressured turn → can be picked again.
- `hostView.pressure` → never the turn player; empty whenever the card is refused.
- TV view of a pick and countdown → no unrevealed defense named.

**Leaving**

- Each case of step 2, in a countdown and in a Deflect pick, checking the card, the timer and whose turn it is.
- Target ana leaves during bruno's countdown → his card is back, the countdown is gone, and his turn starts with a running timer.
- Ana reversed it, then leaves during bruno's countdown → discarded, not returned.
- Bruno leaves his own pick → discarded, ana's timer resumes. The last valid target leaves it → discarded.
- Ana leaves during bruno's pick, or while he attacks carla → his card is back in his hand and the turn passes.
- Bruno leaves after pressuring carla → her next turn is normal. After pressuring ana → no mark, and a letter still refills only to 5 s.
- An attack without `caster` → behaves as today.

**Existing tests that change**

- `pressure.test.ts`, `pressure.edge.test.ts`: choose a target; next-player, own-turn and Reverse cases follow the new rule.
- `deflect.edge.test.ts`, `cut-in.edge.test.ts`, `playCard.edge.test.ts`, `double.waiting.edge.test.ts`: one case each gets a target or the 5 s drop. The random test in the last also plays Pressure out of turn.
- `chooseTarget.test.ts`, and any test comparing a whole chosen attack: `caster`.
- `cardEvents.edge.test.ts` (include `anyTurn`), `types.test.ts`, `view.test.ts`.

## Stories

- `anim-cancel-play.stories.tsx`, TV and single: Davi's Pressure cancelled on Nina's turn. Undo is checked here, not in the engine, because this story already uses the real `restore`. No scene plays, the card is back in his panel, and the timer has its old time.
- `CutInTab`: each card alone, both, paused, long name.
- Single and admin `cutIn.stories.tsx`: Pressão only, both on one holder, seven holders of both, paused, after a letter. Single also checks that typing a word closes both tabs; admin also at 960x600.
- The three `target.stories.tsx`: a pick by someone else, with the timer stopped.
- `PlayerPanel`, `TargetPicker`: Pressure alone, all four marks, long name, next, out, eight players.
- `SingleScreen`, `AdminScreen`, `TvScreen`: turn player marked at 5 s.
- Update `cardPlay.stories.tsx` (Pressure now opens a pick; no Cut In keys) and `anim-attack-defend.stories.tsx` (set the mark). Recheck `anim-earn-card.stories.tsx`, where Davi now has a tab.

## Size

One branch, built and reviewed in two parts: steps 1 to 3, then step 4.

`anim-cancel-play` is merged. `wire-admin-shortcuts` and `wire-shop` share no files.

## Owner's answers (2026-12-20)

1. **The turn player leaves while someone else's Pressure is being aimed or defended, and they aren't its target:** the card returns to whoever played it.
2. **The card texts:**
   - Short: "O alvo tem no máximo 5 segundos para jogar."
   - When: "Na sua vez ou na de outro jogador, mesmo depois de letras e cartas."
   - Effect: "Escolha outro jogador. Se for a vez dele, ele fica com no máximo 5 segundos, na hora. Se não, ele tem 5 segundos na próxima vez."
   - Limits: "Não vale em quem já está sob Pressão. Letras certas só devolvem tempo até 5 segundos."
3. **The 5 seconds and the animation:** 5 seconds show at once, and start counting after the scene that covers the word (about 2.8 s when the turn player holds a defense and lets it through, 2 to 2.4 s when it is sent back to them). Only when Pressure hits the turn player.
4. **One branch,** not two tasks.

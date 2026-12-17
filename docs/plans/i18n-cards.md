# Plan: i18n-cards

## Goal

Every card shows its Portuguese name, the short text on its face, its type and rarity labels, and the longer rules (when, effect, if you miss, points, limits) that the card details band shows. The face-down defense gets its labels and explanation too.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list): the Portuguese names, effects and limits.
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "clicking a face-down card only explains that it is one of the defense cards".
- [screens.md, Card details](../scope/screens.md#card-details): "Clicking any card opens a modal with its description, type and limits."
- Design `cards-detail` (each card's name, face text, type and rarity labels) and `tv-card-details` (the details sections for Fura-fila and Raio-X, and the face-down explanation).
- [Roadmap, File structure](roadmap.md#file-structure-that-keeps-tasks-apart), "Translations type": the file extends `Messages` by declaration merging and its object `satisfies` its own part.

## Files owned

From the roadmap: `src/i18n/pt-BR/i18n-cards.ts`. No test file: tests stay engine-only (technical.md), and `satisfies` catches missing keys.

## Not included

- No `t()` and no loading. `scaffold-app` writes `src/i18n/index.ts`, which collects this file with `import.meta.glob`.
- No text with a value inside it, such as "Carta de Davi" or "Expira em 2 rodadas". Those belong to `ui-card-details` and `ui-card`, which add their own translation files.
- No art or layout. Line breaks are `\n` in the strings, and `ui-card` shows them with `whitespace-pre-line`.
- No text for anything an open question decides: nothing on Pressure after a redirect (G6), Double after a miss or at round end (G15, G18), Capture or Card Steal with a full hand (G16), X-Ray with Curse or Double (G14), or the after-miss countdown's length (G1).

## Steps

### 1. Types, labels, names and face text

Write `src/i18n/pt-BR/i18n-cards.ts`:

- Key types, built from the engine types so a missing card fails `pnpm typecheck`:
  - `CardText = 'name' | 'short' | 'when' | 'effect' | 'ifMiss' | 'points' | 'limits'`
  - keys: `` `${CardId}.${CardText}` ``, `` `type.${CardType | 'defense'}` ``, `` `rarity.${Rarity}` ``, `` `section.${Exclude<CardText, 'name' | 'short'>}` `` and `faceDown.label`, `faceDown.title`, `faceDown.oneOfFour`, `faceDown.reveal`
- `declare module '../../engine/types' { interface Messages { 'i18n-cards': Record<Key, string> } }`
- `export default { … } satisfies Messages['i18n-cards']`
- Keys have one dot inside them (`block.name`), so a full key is `i18n-cards.block.name`. `MessageKey` allows this, because it is `` `${file}.${key}` `` (see Risks).
- In this step every card gets `name` and `short`, and the detail keys are `''`. The labels are filled in:
  - `type.attack` "Ataque", `type.reaction` "Reação", `type.defense` "Defesa", `type.advantage` "Vantagem". Defense cards show "Defesa" in `cards-detail`, though their `CardType` is `reaction`.
  - `rarity.common` "Comum", `rarity.uncommon` "Incomum", `rarity.rare` "Rara".
  - `section.when` "Quando", `section.effect` "Efeito", `section.ifMiss` "Se errar", `section.points` "Pontos", `section.limits` "Limites". The band shows a card's sections in this order and skips the empty ones.
  - `faceDown.label` "Verso da carta de defesa" (the back's accessible name), `faceDown.title` "Defesa virada para baixo", `faceDown.oneOfFour` "É uma destas quatro.\nNinguém sabe qual é, nem o dono.", `faceDown.reveal` "Ela se revela quando o dono é atacado." The four defenses listed under it reuse each defense's `name` and `effect`.

Names and face text, copied exactly from `cards-detail` (`\n` where the design has a line break):

- `block`: "Bloqueio" / "O alvo perde a próxima vez."
- `toll`: "Pedágio" / "Se o alvo acertar a palavra nesta rodada, metade dos pontos é sua."
- `banned-letter`: "Letra proibida" / "No fim da sua vez, proíba uma letra por uma volta."
- `pressure`: "Pressão" / "O próximo jogador tem 5 segundos para jogar."
- `card-steal`: "Roubo de carta" / "Pegue uma carta aberta de outro jogador."
- `curse`: "Maldição" / "A próxima letra certa do alvo não vale pontos."
- `cut-in`: "Fura-fila" / "Chute a palavra no começo da vez de outro jogador."
- `shield`: "Escudo" / "Cancela um ataque."
- `reverse`: "Reverso" / "Devolve o ataque para quem atacou."
- `deflect`: "Desvio" / "Mande o ataque para outro jogador."
- `capture`: "Captura" / "Cancele o ataque e fique com a carta."
- `double`: "Dobro" / "Sua próxima letra ou palavra vale o dobro."
- `x-ray`: "Raio-X" / "Escolha uma posição e revele a letra. Se ela se repetir, ganhe os pontos."
- `second-chance`: "Segunda chance" / "Errou?\nContinue jogando."
- `extra-life`: "Vida extra" / "Mais um chute errado nesta rodada."
- `all-or-nothing`: "Tudo ou nada" / "Acertou: pontos em triplo.\nErrou: perde os pontos da rodada."
- `remove-1-letter`: "Eliminar 1 letra" / "Mostra uma letra que não está na palavra."
- `remove-3-letters`: "Eliminar 3 letras" / "Mostra três letras que não estão na palavra."

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and the 18 names read against cards.md's "Name in game (Portuguese)" column.

### 2. Details sections

Fill in the detail keys. A card has at most 3 sections, because the band in `tv-card-details` has 3 columns. Fura-fila, Raio-X and the four defense effects are copied from `tv-card-details`, except where cards.md says more (noted below). The rest are drafted from cards.md, since screens.md requires details for every card, and the owner proofreads them. Keys not listed stay `''`.

- `block`: effect "Escolha um jogador. Ele perde a próxima vez dele." / limits "Ninguém pode ser bloqueado duas vezes seguidas. O bloqueado fica marcado até perder a vez."
- `toll`: effect "Escolha um jogador. Se ele acertar a palavra nesta rodada, metade dos pontos que ganhar é sua." / points "A metade é contada depois de Dobro ou Tudo ou nada. Pontos de letras não entram."
- `banned-letter`: when "No fim da sua vez, depois de um erro." / effect "Escolha uma letra que ninguém pediu ainda. Ninguém mais pode pedi-la até a sua próxima vez começar ou a rodada acabar." / limits "Defesas não a impedem, porque ela não tem um alvo só."
- `pressure`: effect "O próximo jogador tem 5 segundos para jogar a vez dele. Depois, o tempo volta ao normal."
- `card-steal`: effect "Pegue uma carta aberta de outro jogador. Uma carta rara roubada mantém as rodadas que faltam." / limits "Não vale uma carta que você já tem, nem uma defesa virada para baixo."
- `curse`: effect "A próxima letra certa do alvo não vale pontos, e a maldição acaba." / points "A letra ainda conta para a sequência e para a estrela. Chutar a palavra vale o normal." / limits "Letras erradas não acabam com ela. Dura até uma letra certa, mesmo na próxima rodada."
- `cut-in` (design): when "Na vez de outro jogador, antes da primeira letra." / effect "Você chuta a palavra." / ifMiss "Conta como um chute errado seu. A vez do outro jogador continua."
- `shield`: when "Quando você é atacado, durante a contagem." / effect (design) "Cancela o ataque."
- `reverse`: when "Quando você é atacado, durante a contagem." / effect (design) "Devolve o ataque a quem atacou." / limits "Depois de um Desvio, volta para quem desviou. Quem recebe o ataque pode usar uma defesa também."
- `deflect`: when "Quando você é atacado, durante a contagem." / effect (design) "Manda o ataque para outro jogador." / limits "Não pode ser quem atacou. Quem recebe o ataque pode usar uma defesa também."
- `capture`: when "Quando você é atacado, durante a contagem." / effect (design) "Cancela o ataque e você fica com a carta."
- `double`: effect "Sua próxima letra ou palavra vale o dobro."
- `x-ray` (design): effect "Escolha o número de uma posição escondida. A letra aparece em toda a palavra." / points "Letra repetida vale 1 ponto por posição. Se aparecer uma vez só, nada." / limits "Se revelar a estrela, a carta dela se perde. Não conta para a sequência, nem a zera." The design ends at "sequência."; cards.md adds "and doesn't reset it", so the text keeps it. Noted for the owner.
- `second-chance`: when "Logo depois de uma letra errada ou de um chute errado." / effect "Você continua na vez." / limits "Nunca é usada sozinha: o jogo pausa para você escolher. O chute errado ainda conta para o limite."
- `extra-life`: effect "Você pode errar mais um chute da palavra nesta rodada." / limits "Só enquanto você ainda está na rodada."
- `all-or-nothing`: effect "Se você acertar a palavra, os pontos valem o triplo." / ifMiss "Você perde os pontos desta rodada e conta como um chute errado. Se ainda tiver chutes, continua na rodada." / limits "Precisa de pelo menos 1 ponto nesta rodada e de mais da metade da palavra escondida."
- `remove-1-letter`: effect "Mostra uma letra que não está na palavra." / limits "Só enquanto mais da metade da palavra está escondida."
- `remove-3-letters`: effect "Mostra três letras que não estão na palavra." / limits "Só enquanto mais da metade da palavra está escondida."

Check: the four commands pass, and no card has more than 3 non-empty detail keys.

## State

No engine change. The file adds the `'i18n-cards'` property to `Messages` in `src/engine/types.ts` by declaration merging, without editing that file. It reads `CardId`, `CardType` and `Rarity` from there.

## Tests

None: tests stay engine-only. `pnpm typecheck` catches a missing key through `satisfies`, and the step checks cover the names and the 3-section limit.

## Stories

None here. `ui-card` and `ui-card-details` show this text in their stories.

## Risks and questions

- **16 details texts are drafted, not designed.** screens.md requires them, and the owner proofreads step 2 before it merges. No draft states a rule that an open question decides.
- **Keys with a dot** (`block.name`) work because `t()` splits at the first dot (scaffold-app's step 2).
- **Defense type label.** `CardType` has no `defense`, but the cards show "Defesa". `ui-card` picks the label with `defenses` from `src/engine/deck.ts` (engine-deck), not from `CardType`.
- **Values written into the text.** "5 segundos" (Pressure) repeats `config.pressureSeconds`. "metade" (Remove Letter, All or Nothing) repeats `config.hiddenLimit` and stays until G17 says which limits the host can pick. Noted for the owner.
- **X-Ray text differs from the design** by "nem a zera" (see step 2). Noted for the owner.
- **Details band order.** The band shows sections in the fixed order when, effect, if you miss, points, limits. Both designed cards follow it.

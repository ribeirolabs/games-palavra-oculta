import type { CardId, CardType, Messages, Rarity } from "../../engine/types";

type CardText =
  "name" | "short" | "when" | "effect" | "ifMiss" | "points" | "limits";

type Key =
  | `${CardId}.${CardText}`
  | `type.${CardType | "defense"}`
  | `rarity.${Rarity}`
  | `section.${Exclude<CardText, "name" | "short">}`
  | "faceDown.label"
  | "faceDown.title"
  | "faceDown.oneOfFour"
  | "faceDown.nobodyKnows"
  | "faceDown.reveal";

declare module "../../engine/types" {
  interface Messages {
    "i18n-cards": Record<Key, string>;
  }
}

export default {
  "type.attack": "Ataque",
  "type.reaction": "Reação",
  "type.defense": "Defesa",
  "type.advantage": "Vantagem",

  "rarity.common": "Comum",
  "rarity.uncommon": "Incomum",
  "rarity.rare": "Rara",

  "section.when": "Quando",
  "section.effect": "Efeito",
  "section.ifMiss": "Se errar",
  "section.points": "Pontos",
  "section.limits": "Limites",

  "faceDown.label": "Verso da carta de defesa",
  "faceDown.title": "Defesa virada para baixo",
  "faceDown.oneOfFour": "É uma destas quatro.",
  "faceDown.nobodyKnows": "Ninguém sabe qual é, nem o dono.",
  "faceDown.reveal": "Ela se revela quando o dono é atacado.",

  "block.name": "Bloqueio",
  "block.short": "O alvo perde a próxima vez.",
  "block.when": "",
  "block.effect": "Escolha um jogador. Ele perde a próxima vez dele.",
  "block.ifMiss": "",
  "block.points": "",
  "block.limits":
    "Ninguém pode ser bloqueado duas vezes seguidas. O bloqueado fica marcado até perder a vez.",

  "toll.name": "Pedágio",
  "toll.short":
    "Se o alvo acertar a palavra nesta rodada, você tira dele metade dos pontos.",
  "toll.when": "",
  "toll.effect":
    "Escolha um jogador. Se ele acertar a palavra nesta rodada, você tira dele metade dos pontos que ganhar.",
  "toll.ifMiss": "",
  "toll.points":
    "A metade é contada depois de Dobro ou Tudo ou nada. Pontos de letras não entram.",
  "toll.limits": "",

  "banned-letter.name": "Letra proibida",
  "banned-letter.short": "Proíba uma letra por uma volta.",
  "banned-letter.when": "",
  "banned-letter.effect":
    "Escolha uma letra que ninguém pediu ainda. Ninguém pede a letra por uma volta.",
  "banned-letter.ifMiss": "",
  "banned-letter.points": "",
  "banned-letter.limits":
    "Defesas não a impedem, porque ela não tem um alvo só.",

  "pressure.name": "Pressão",
  "pressure.short": "O alvo tem no máximo 5 segundos para jogar.",
  "pressure.when":
    "Na sua vez ou na de outro jogador, mesmo depois de letras e cartas.",
  "pressure.effect":
    "Escolha outro jogador. Se for a vez dele, ele fica com no máximo 5 segundos, na hora. Se não, ele tem 5 segundos na próxima vez.",
  "pressure.ifMiss": "",
  "pressure.points": "",
  "pressure.limits":
    "Não vale em quem já está sob Pressão. Letras certas só devolvem tempo até 5 segundos.",

  "card-steal.name": "Roubo de carta",
  "card-steal.short": "Pegue uma carta aberta de outro jogador.",
  "card-steal.when": "",
  "card-steal.effect":
    "Pegue uma carta aberta de outro jogador. Uma carta rara roubada mantém as rodadas que faltam.",
  "card-steal.ifMiss": "",
  "card-steal.points": "",
  "card-steal.limits":
    "Não vale uma carta que você já tem, a não ser uma defesa revelada. Defesas viradas para baixo não valem.",

  "curse.name": "Maldição",
  "curse.short": "A próxima letra certa do alvo não vale pontos.",
  "curse.when": "",
  "curse.effect":
    "A próxima letra certa do alvo não vale pontos, e a maldição acaba.",
  "curse.ifMiss": "",
  "curse.points":
    "A letra ainda conta para a sequência e para a estrela. Chutar a palavra vale o normal.",
  "curse.limits":
    "Letras erradas não acabam com ela. Dura até uma letra certa, mesmo na próxima rodada.",

  "cut-in.name": "Fura-fila",
  "cut-in.short": "Chute a palavra na vez de outro jogador.",
  "cut-in.when": "Na vez de outro jogador, mesmo depois de letras e cartas.",
  "cut-in.effect": "Você chuta a palavra.",
  "cut-in.ifMiss":
    "Conta como um chute errado seu. A vez do outro jogador continua.",
  "cut-in.points": "",
  "cut-in.limits": "",

  "shield.name": "Escudo",
  "shield.short": "Cancela um ataque.",
  "shield.when": "Quando você é atacado, durante a contagem.",
  "shield.effect": "Cancela o ataque.",
  "shield.ifMiss": "",
  "shield.points": "",
  "shield.limits": "",

  "reverse.name": "Reverso",
  "reverse.short": "Devolve o ataque para quem atacou.",
  "reverse.when": "Quando você é atacado, durante a contagem.",
  "reverse.effect": "Devolve o ataque a quem atacou.",
  "reverse.ifMiss": "",
  "reverse.points": "",
  "reverse.limits":
    "Depois de um Desvio, volta para quem desviou. Quem recebe o ataque pode usar uma defesa também.",

  "deflect.name": "Desvio",
  "deflect.short": "Mande o ataque para outro jogador.",
  "deflect.when": "Quando você é atacado, durante a contagem.",
  "deflect.effect": "Manda o ataque para outro jogador.",
  "deflect.ifMiss": "",
  "deflect.points": "",
  "deflect.limits":
    "Pode ser quem atacou. Quem recebe o ataque pode usar uma defesa também.",

  "capture.name": "Captura",
  "capture.short": "Cancele o ataque e fique com a carta.",
  "capture.when": "Quando você é atacado, durante a contagem.",
  "capture.effect": "Cancela o ataque e você fica com a carta.",
  "capture.ifMiss": "",
  "capture.points": "",
  "capture.limits": "",

  "double.name": "Dobro",
  "double.short": "Até o fim da vez, seus pontos valem o dobro.",
  "double.when": "",
  "double.effect": "Até o fim da vez, seus pontos valem o dobro.",
  "double.ifMiss": "Se a Segunda chance salvar a sua vez, o Dobro continua.",
  "double.points":
    "Vale para letras, palavra e Raio-X. Os pontos de antes da carta não mudam.",
  "double.limits":
    "Acaba quando a vez ou a rodada acaba. Dois Dobros ativos valem ×4.",

  "x-ray.name": "Raio-X",
  "x-ray.short":
    "Escolha uma posição e revele a letra. Se ela se repetir, ganhe os pontos.",
  "x-ray.when": "",
  "x-ray.effect":
    "Escolha o número de uma posição escondida. A letra aparece em toda a palavra.",
  "x-ray.ifMiss": "",
  "x-ray.points":
    "Letra repetida vale 1 ponto por posição. Se aparecer uma vez só, nada.",
  "x-ray.limits":
    "Se revelar a estrela, a carta dela se perde. Não conta para a sequência, nem a zera.",

  "second-chance.name": "Segunda chance",
  "second-chance.short": "Errou?\nContinue jogando.",
  "second-chance.when":
    "Logo depois de uma letra errada ou de um chute errado.",
  "second-chance.effect": "Você continua na vez.",
  "second-chance.ifMiss": "",
  "second-chance.points": "",
  "second-chance.limits":
    "Nunca é usada sozinha: o jogo pausa para você escolher. O chute errado ainda conta para o limite.",

  "extra-life.name": "Vida extra",
  "extra-life.short": "Mais um chute errado nesta rodada.",
  "extra-life.when": "",
  "extra-life.effect": "Você pode errar mais um chute da palavra nesta rodada.",
  "extra-life.ifMiss": "",
  "extra-life.points": "",
  "extra-life.limits": "Só enquanto você ainda está na rodada.",

  "all-or-nothing.name": "Tudo ou nada",
  "all-or-nothing.short":
    "Acertou: pontos em triplo.\nErrou: perde os pontos da rodada.",
  "all-or-nothing.when": "",
  "all-or-nothing.effect":
    "Se você acertar a palavra, os pontos valem o triplo.",
  "all-or-nothing.ifMiss":
    "Você perde os pontos desta rodada e conta como um chute errado. Se ainda tiver chutes, continua na rodada.",
  "all-or-nothing.points": "",
  "all-or-nothing.limits":
    "Precisa de pelo menos 1 ponto nesta rodada e de mais da metade da palavra escondida.",

  "remove-1-letter.name": "Eliminar 1 letra",
  "remove-1-letter.short": "Mostra uma letra que não está na palavra.",
  "remove-1-letter.when": "",
  "remove-1-letter.effect": "Mostra uma letra que não está na palavra.",
  "remove-1-letter.ifMiss": "",
  "remove-1-letter.points": "",
  "remove-1-letter.limits": "",

  "remove-3-letters.name": "Eliminar 3 letras",
  "remove-3-letters.short": "Mostra três letras que não estão na palavra.",
  "remove-3-letters.when": "",
  "remove-3-letters.effect": "Mostra três letras que não estão na palavra.",
  "remove-3-letters.ifMiss": "",
  "remove-3-letters.points": "",
  "remove-3-letters.limits": "",
} satisfies Messages["i18n-cards"];

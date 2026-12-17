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
  "faceDown.oneOfFour":
    "É uma destas quatro.\nNinguém sabe qual é, nem o dono.",
  "faceDown.reveal": "Ela se revela quando o dono é atacado.",

  "block.name": "Bloqueio",
  "block.short": "O alvo perde a próxima vez.",
  "block.when": "",
  "block.effect": "",
  "block.ifMiss": "",
  "block.points": "",
  "block.limits": "",

  "toll.name": "Pedágio",
  "toll.short":
    "Se o alvo acertar a palavra nesta rodada, metade dos pontos é sua.",
  "toll.when": "",
  "toll.effect": "",
  "toll.ifMiss": "",
  "toll.points": "",
  "toll.limits": "",

  "banned-letter.name": "Letra proibida",
  "banned-letter.short": "No fim da sua vez, proíba uma letra por uma volta.",
  "banned-letter.when": "",
  "banned-letter.effect": "",
  "banned-letter.ifMiss": "",
  "banned-letter.points": "",
  "banned-letter.limits": "",

  "pressure.name": "Pressão",
  "pressure.short": "O próximo jogador tem 5 segundos para jogar.",
  "pressure.when": "",
  "pressure.effect": "",
  "pressure.ifMiss": "",
  "pressure.points": "",
  "pressure.limits": "",

  "card-steal.name": "Roubo de carta",
  "card-steal.short": "Pegue uma carta aberta de outro jogador.",
  "card-steal.when": "",
  "card-steal.effect": "",
  "card-steal.ifMiss": "",
  "card-steal.points": "",
  "card-steal.limits": "",

  "curse.name": "Maldição",
  "curse.short": "A próxima letra certa do alvo não vale pontos.",
  "curse.when": "",
  "curse.effect": "",
  "curse.ifMiss": "",
  "curse.points": "",
  "curse.limits": "",

  "cut-in.name": "Fura-fila",
  "cut-in.short": "Chute a palavra no começo da vez de outro jogador.",
  "cut-in.when": "",
  "cut-in.effect": "",
  "cut-in.ifMiss": "",
  "cut-in.points": "",
  "cut-in.limits": "",

  "shield.name": "Escudo",
  "shield.short": "Cancela um ataque.",
  "shield.when": "",
  "shield.effect": "",
  "shield.ifMiss": "",
  "shield.points": "",
  "shield.limits": "",

  "reverse.name": "Reverso",
  "reverse.short": "Devolve o ataque para quem atacou.",
  "reverse.when": "",
  "reverse.effect": "",
  "reverse.ifMiss": "",
  "reverse.points": "",
  "reverse.limits": "",

  "deflect.name": "Desvio",
  "deflect.short": "Mande o ataque para outro jogador.",
  "deflect.when": "",
  "deflect.effect": "",
  "deflect.ifMiss": "",
  "deflect.points": "",
  "deflect.limits": "",

  "capture.name": "Captura",
  "capture.short": "Cancele o ataque e fique com a carta.",
  "capture.when": "",
  "capture.effect": "",
  "capture.ifMiss": "",
  "capture.points": "",
  "capture.limits": "",

  "double.name": "Dobro",
  "double.short": "Sua próxima letra ou palavra vale o dobro.",
  "double.when": "",
  "double.effect": "",
  "double.ifMiss": "",
  "double.points": "",
  "double.limits": "",

  "x-ray.name": "Raio-X",
  "x-ray.short":
    "Escolha uma posição e revele a letra. Se ela se repetir, ganhe os pontos.",
  "x-ray.when": "",
  "x-ray.effect": "",
  "x-ray.ifMiss": "",
  "x-ray.points": "",
  "x-ray.limits": "",

  "second-chance.name": "Segunda chance",
  "second-chance.short": "Errou?\nContinue jogando.",
  "second-chance.when": "",
  "second-chance.effect": "",
  "second-chance.ifMiss": "",
  "second-chance.points": "",
  "second-chance.limits": "",

  "extra-life.name": "Vida extra",
  "extra-life.short": "Mais um chute errado nesta rodada.",
  "extra-life.when": "",
  "extra-life.effect": "",
  "extra-life.ifMiss": "",
  "extra-life.points": "",
  "extra-life.limits": "",

  "all-or-nothing.name": "Tudo ou nada",
  "all-or-nothing.short":
    "Acertou: pontos em triplo.\nErrou: perde os pontos da rodada.",
  "all-or-nothing.when": "",
  "all-or-nothing.effect": "",
  "all-or-nothing.ifMiss": "",
  "all-or-nothing.points": "",
  "all-or-nothing.limits": "",

  "remove-1-letter.name": "Eliminar 1 letra",
  "remove-1-letter.short": "Mostra uma letra que não está na palavra.",
  "remove-1-letter.when": "",
  "remove-1-letter.effect": "",
  "remove-1-letter.ifMiss": "",
  "remove-1-letter.points": "",
  "remove-1-letter.limits": "",

  "remove-3-letters.name": "Eliminar 3 letras",
  "remove-3-letters.short": "Mostra três letras que não estão na palavra.",
  "remove-3-letters.when": "",
  "remove-3-letters.effect": "",
  "remove-3-letters.ifMiss": "",
  "remove-3-letters.points": "",
  "remove-3-letters.limits": "",
} satisfies Messages["i18n-cards"];

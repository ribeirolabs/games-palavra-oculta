const messages = {
  region: "Escolha do alvo",
  attacks: "ataca",
  deflects: "desvia",
  who: "Quem?",
  next: "Próximo",
  out: "Fora da rodada",
  unavailable: "Não pode ser alvo",
  attacked: "Atacou",
  attack: "Atacar {name}",
  sendTo: "Mandar para {name}",
  seconds: "segundos",
  turnPaused: "vez em pausa",
  cancel: "Cancelar",
  keyEsc: "Esc",
  cardOf: "Carta de {name}",
  defenseOf: "Defesa de {name}",
  nextToPlay: "Próximo a jogar",
  isOut: "Está fora",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-target-picker": typeof messages;
  }
}

export default messages;

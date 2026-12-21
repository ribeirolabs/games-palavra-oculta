const messages = {
  name: "Palavra Oculta",
  round: "Rodada {round}",
  roundOf: "Rodada {round} de {total}",
  target: "Meta: {target} pontos",
  rounds: "{total} rodadas",
  oneRound: "1 rodada",
  tvOn: "TV conectada",
  tvOff: "TV não conectada",
  openTv: "Abrir TV",
  menu: "Partida",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-admin-header": typeof messages;
  }
}

export default messages;

const messages = {
  region: "Contagem da defesa",
  attacks: "ataca",
  willDefend: "vai se defender?",
  reversed: "devolveu!",
  deflected: "desviou!",
  seconds: "segundos",
  turnPaused: "vez em pausa",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-attack-countdown": typeof messages;
  }
}

export default messages;

const messages = {
  bar: "Tempo da vez",
  disc: "{n} segundos restantes",
  discPaused: "{n} segundos restantes, em pausa",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-turn-timer": typeof messages;
  }
}

export default messages;

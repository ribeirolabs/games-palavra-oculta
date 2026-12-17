const messages = {
  label: "{n} segundos",
  labelPaused: "{n} segundos, em pausa",
  labelOne: "1 segundo",
  labelOnePaused: "1 segundo, em pausa",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-countdown-ring": typeof messages;
  }
}

export default messages;

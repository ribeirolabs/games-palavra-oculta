const messages = {
  label: "{n} segundos",
  labelPaused: "{n} segundos, em pausa",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-countdown-ring": typeof messages;
  }
}

export default messages;

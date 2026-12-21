const messages = {
  label: "Som nos últimos segundos",
  off: "Desligado",
  seconds: "{n} s",
};

declare module "../../engine/types" {
  interface Messages {
    "sound-timer": typeof messages;
  }
}

export default messages;

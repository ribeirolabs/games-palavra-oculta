const messages = {
  pick: "Posição {n}",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-position-picker": typeof messages;
  }
}

export default messages;

const messages = {
  pick: "Escolher a posição {n}",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-position-picker": typeof messages;
  }
}

export default messages;

const messages = {
  left: "{n} segundos para cancelar",
  leftOne: "1 segundo para cancelar",
};

declare module "../../engine/types" {
  interface Messages {
    "card-cancel-window": typeof messages;
  }
}

export default messages;

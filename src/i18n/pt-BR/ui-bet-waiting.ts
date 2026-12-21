const messages = {
  closed: "Vale normal",
  hint: "Tudo ou nada vale até o fim da vez",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-bet-waiting": typeof messages;
  }
}

export default messages;

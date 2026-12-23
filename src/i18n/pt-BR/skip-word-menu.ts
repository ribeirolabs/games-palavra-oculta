const messages = {
  skip: "Pular palavra",
  ask: "Pular esta palavra?",
  confirm: "Pular",
};

declare module "../../engine/types" {
  interface Messages {
    "skip-word-menu": typeof messages;
  }
}

export default messages;

const messages = {
  label: "Sequência: {count} de {length} para ganhar uma carta",
  short: "Sequência: {count} de {length}",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-streak-tray": typeof messages;
  }
}

export default messages;

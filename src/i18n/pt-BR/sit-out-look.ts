const messages = {
  away: "Ausente",
};

declare module "../../engine/types" {
  interface Messages {
    "sit-out-look": typeof messages;
  }
}

export default messages;

const messages = {
  titleTie: "Cartas do último lugar",
  tied: "{names} empataram",
};

declare module "../../engine/types" {
  interface Messages {
    "fix-last-place-card-wait": typeof messages;
  }
}

export default messages;

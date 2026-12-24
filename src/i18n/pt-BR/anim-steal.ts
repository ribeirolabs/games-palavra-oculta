// Drawn between the thief's name and the victim's.
const messages = {
  stole: "roubou de",
};

declare module "../../engine/types" {
  interface Messages {
    "anim-steal": typeof messages;
  }
}

export default messages;

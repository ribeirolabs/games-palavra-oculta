const messages = {
  place: "{place}º lugar",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-pedestal": typeof messages;
  }
}

export default messages;

const messages = {
  // Split around `{name}` as `ui-shop.ask` is, so only the name is cut.
  broke: "{name} não tem pontos suficientes",
};

declare module "../../engine/types" {
  interface Messages {
    "anim-shop-skip": typeof messages;
  }
}

export default messages;

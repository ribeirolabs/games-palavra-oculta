import type { PublicCard } from "../../engine/types";
import { t } from "../../i18n";

/** A face-down card is only ever "Defesa", so no text tells which one it is. */
export const cardName = (card: PublicCard) =>
  card.faceDown
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.${card.card}.name`);

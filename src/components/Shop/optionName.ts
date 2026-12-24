import type { ShopOption } from "../../engine/types";
import { t } from "../../i18n";

/** The option's own word: "Defesa", "Comum", "Incomum", "Rara". */
export const optionName = (option: ShopOption) =>
  option === "defense"
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.rarity.${option}`);

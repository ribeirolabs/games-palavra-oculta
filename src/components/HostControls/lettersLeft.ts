import { t } from "../../i18n";

/** "Faltam 3 letras", under a typed guess. */
export const lettersLeft = (left: number) =>
  left === 0
    ? t("ui-host-controls.ready")
    : left === 1
      ? t("ui-host-controls.oneLetterLeft")
      : t("ui-host-controls.lettersLeft", { n: left });

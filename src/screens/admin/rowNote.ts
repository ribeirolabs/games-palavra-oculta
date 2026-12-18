import type { HostView, PlayerId } from "../../engine/types";
import { t } from "../../i18n";

/** Replaces a player row's role label in some moments. Card details wins over the shop. */
export function rowNote(view: HostView, id: PlayerId): string | undefined {
  if (view.cardDetails?.owner === id) return t("screen-admin.cardOnTv");
  const { phase } = view;
  if (phase.kind === "shop" && phase.order[phase.index] === id)
    return t("screen-admin.buyingNow");
  if (phase.kind === "cutInGuess" && phase.player === id)
    return t("wire-cut-in.rowGuessing");
  if (phase.kind === "cutInGuess" && view.turn?.player === id)
    return t("wire-cut-in.rowPaused");
  return undefined;
}

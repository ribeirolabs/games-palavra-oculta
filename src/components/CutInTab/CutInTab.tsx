import type { PlayerId, PublicPlayer } from "../../engine/types";
import { t } from "../../i18n";
import { CardArt } from "../CardArt/CardArt";
import { PlayerRow } from "../PlayerPanel/PlayerPanel";
import { cutInTab } from "./variants";

export interface CutInTabsProps {
  /** `view.players`, in seat order: one slot per panel. */
  players: PublicPlayer[];
  /** `view.turn?.player`: its slot is the wide current panel. */
  current: PlayerId | null;
  /** Who gets a tab, with its key label ("4", "5", …) when it has one. */
  tabs: { player: PlayerId; key?: string }[];
  /** offer: blue buttons; paused: grey disabled buttons; guessing: "Está chutando". */
  look: "offer" | "paused" | "guessing";
  onCutIn?: (player: PlayerId) => void;
}

/**
 * Cut In tabs hanging under the stage's player panels. It draws the players row
 * again without panels, so a tab sits under its player at every zoom.
 */
export function CutInTabs({
  players,
  current,
  tabs,
  look,
  onCutIn,
}: CutInTabsProps) {
  const s = cutInTab({ look });
  return (
    <div className={s.root()}>
      <PlayerRow>
        {players.map((player) => {
          const tab = tabs.find((x) => x.player === player.id);
          return (
            <div
              key={player.id}
              className={s.slot({ current: player.id === current })}
            >
              {tab && (
                <Tab
                  name={player.name}
                  shortcut={tab.key}
                  look={look}
                  onClick={() => onCutIn?.(player.id)}
                />
              )}
            </div>
          );
        })}
      </PlayerRow>
    </div>
  );
}

function Tab({
  name,
  shortcut,
  look,
  onClick,
}: {
  name: string;
  shortcut?: string;
  look: CutInTabsProps["look"];
  onClick: () => void;
}) {
  const s = cutInTab({ look });
  const content = (
    <>
      <CardArt card="cut-in" className={s.art()} />
      <span>
        {look === "guessing"
          ? t("wire-cut-in.guessingTab")
          : t("i18n-cards.cut-in.name")}
      </span>
      {look !== "guessing" && shortcut && (
        <span aria-hidden="true" className={s.key()}>
          {shortcut}
        </span>
      )}
    </>
  );

  if (look === "guessing")
    return (
      <div
        role="status"
        aria-label={t("wire-cut-in.isGuessing", { name })}
        className={s.tab()}
      >
        {content}
      </div>
    );
  return (
    <button
      type="button"
      disabled={look === "paused"}
      aria-label={t(
        look === "paused" ? "wire-cut-in.unavailable" : "wire-cut-in.cutsIn",
        { name },
      )}
      aria-keyshortcuts={look === "offer" ? shortcut : undefined}
      onClick={onClick}
      className={s.tab()}
    >
      {content}
    </button>
  );
}

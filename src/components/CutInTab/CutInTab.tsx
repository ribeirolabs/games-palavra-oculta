import {
  drawnCurrent,
  type TurnSlide,
} from "../../animations/turn-slide.timing";
import type { PlayerId, PublicPlayer } from "../../engine/types";
import { t } from "../../i18n";
import { CardArt } from "../CardArt/CardArt";
import { PlayerRow } from "../PlayerPanel/PlayerPanel";
import { cutInTab } from "./variants";

/** The cards played on another player's turn, in the order they are offered. */
type OfferedCard = "cut-in" | "pressure";

export interface CutInTabsProps {
  /** `view.players`, in seat order: one slot per panel. */
  players: PublicPlayer[];
  /** `view.turn?.player`: its slot is the wide current panel. */
  current: PlayerId | null;
  /** Who gets a Cut In tab. */
  cutIn: PlayerId[];
  /** Who gets a Pressure tab, under their Cut In one. */
  pressure?: PlayerId[];
  /** offer: coloured buttons; paused: grey disabled buttons; guessing: "Está chutando". */
  look: "offer" | "paused" | "guessing";
  onPlay?: (player: PlayerId, card: OfferedCard) => void;
  /** The view's slide, so the slots follow the panels' widths. */
  slide?: TurnSlide | null;
}

/**
 * Cut In and Pressure tabs hanging under the stage's player panels. It draws the
 * players row again without panels, so a tab sits under its player at every zoom.
 */
export function CutInTabs({
  players,
  current,
  cutIn,
  pressure = [],
  look,
  onPlay,
  slide = null,
}: CutInTabsProps) {
  const s = cutInTab({ look });
  const wide = drawnCurrent(current, slide);
  return (
    <div className={s.root()}>
      <PlayerRow ids={players.map((p) => p.id)} slide={slide}>
        {players.map(({ id, name }) => (
          <div key={id} className={s.slot({ current: id === wide })}>
            {cutIn.includes(id) && (
              <Tab
                card="cut-in"
                name={name}
                look={look}
                onClick={() => onPlay?.(id, "cut-in")}
              />
            )}
            {pressure.includes(id) && (
              <Tab
                card="pressure"
                name={name}
                look={look}
                onClick={() => onPlay?.(id, "pressure")}
              />
            )}
          </div>
        ))}
      </PlayerRow>
    </div>
  );
}

const labels = {
  "cut-in": { offer: "wire-cut-in.cutsIn", paused: "wire-cut-in.unavailable" },
  pressure: {
    offer: "wire-cut-in.playsPressure",
    paused: "wire-cut-in.pressureUnavailable",
  },
} as const;

function Tab({
  card,
  name,
  look,
  onClick,
}: {
  card: OfferedCard;
  name: string;
  look: CutInTabsProps["look"];
  onClick: () => void;
}) {
  const s = cutInTab({ look, card });
  const art = <CardArt card={card} className={s.art()} />;

  if (look === "guessing")
    return (
      <div
        role="status"
        aria-label={t("wire-cut-in.isGuessing", { name })}
        className={s.tab()}
      >
        {art}
        <span>{t("wire-cut-in.guessingTab")}</span>
      </div>
    );
  return (
    <button
      type="button"
      disabled={look === "paused"}
      aria-label={t(labels[card][look], { name })}
      onClick={onClick}
      className={s.tab()}
    >
      {art}
      <span>{t(`i18n-cards.${card}.name`)}</span>
    </button>
  );
}

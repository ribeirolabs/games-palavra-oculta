import {
  drawnCurrent,
  moves,
  slideOf,
} from "../../animations/turn-slide.timing";
import type { MessageKey, PlayerId, PublicView } from "../../engine/types";
import { activePlayer } from "../../engine/view";
import { t } from "../../i18n";
import {
  PlayerPanel,
  PlayerPlate,
  PlayerRow,
} from "../PlayerPanel/PlayerPanel";
import { RoundInfo } from "../RoundInfo/RoundInfo";
import type { HandPlace } from "../StageFooter/wells";
import { StreakTray } from "../StreakTray/StreakTray";
import { valueIconsOf } from "../ValueIcons/icons";
import { ValueIcons } from "../ValueIcons/ValueIcons";

/**
 * The stage's row of panels, for the TV, the single screen and anim-letter's
 * copy. While the view's slide moves the plate, the row draws it under the
 * current player's content.
 */
export function StagePlayers({
  view,
  now,
  onCardClick,
}: {
  view: PublicView;
  now: number;
  onCardClick?: (owner: PlayerId, place: HandPlace) => void;
}) {
  const { settings } = view;
  const slide = slideOf(view);
  const current = drawnCurrent(activePlayer(view), slide);
  const plated = !!slide && moves(slide);
  return (
    <PlayerRow
      ids={view.players.map((p) => p.id)}
      slide={slide}
      plate={<PlayerPlate turnTimer={view.turnTimer} now={now} slide={slide} />}
    >
      {view.players.map((player, place) => {
        const isCurrent = player.id === current;
        return (
          <PlayerPanel
            key={player.id}
            player={player}
            layout="tv"
            place={place}
            role={
              isCurrent
                ? "current"
                : player.id === view.nextPlayer
                  ? "next"
                  : undefined
            }
            maxWrongLetters={settings.maxWrongLetters}
            plated={plated}
            swap={
              plated &&
              slide.start !== null &&
              (player.id === slide.from || player.id === slide.to)
                ? {
                    slide,
                    was: player.id === slide.from ? "current" : undefined,
                  }
                : undefined
            }
            turnTimer={isCurrent ? view.turnTimer : undefined}
            slide={isCurrent ? slide : undefined}
            now={isCurrent ? now : undefined}
            streak={
              // The round's end already reset the streak: no tray then.
              isCurrent &&
              view.turn &&
              player.streak !== null && (
                <StreakTray
                  streak={player.streak}
                  length={settings.streakLength}
                />
              )
            }
            onCardClick={
              onCardClick && ((place) => onCardClick(player.id, place))
            }
          />
        );
      })}
    </PlayerRow>
  );
}

/** The stage's line under the word, for the same three. */
export function StageInfo({
  view,
  onCardClick,
}: {
  view: PublicView;
  /** The footer's: an icon opens its card's details. */
  onCardClick?: (place: HandPlace) => void;
}) {
  return (
    <RoundInfo
      hint={
        view.category === null
          ? null
          : t(`categories.${view.category}` as MessageKey)
      }
      round={view.roundNumber}
      gameEnd={view.settings.gameEnd}
      worth={view.wordValue}
      worthIcons={
        <ValueIcons
          icons={valueIconsOf(view)}
          size="stage"
          onClick={onCardClick}
        />
      }
    />
  );
}

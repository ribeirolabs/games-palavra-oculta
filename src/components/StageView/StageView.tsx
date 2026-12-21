import { slideOf } from "../../animations/turn-slide.timing";
import type { MessageKey, PlayerId, PublicView } from "../../engine/types";
import { activePlayer } from "../../engine/view";
import { t } from "../../i18n";
import { PlayerPanel, PlayerRow } from "../PlayerPanel/PlayerPanel";
import { RoundInfo } from "../RoundInfo/RoundInfo";
import type { HandPlace } from "../StageFooter/wells";
import { StreakTray } from "../StreakTray/StreakTray";
import { valueIconsOf } from "../ValueIcons/icons";
import { ValueIcons } from "../ValueIcons/ValueIcons";

/** The stage's row of panels, for the TV, the single screen and anim-letter's copy. */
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
  const current = activePlayer(view);
  const slide = slideOf(view);
  return (
    <PlayerRow>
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

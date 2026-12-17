import { useMemo, useState, type ReactNode } from "react";

import { Animations } from "../../animations";
import {
  PlayerPanel,
  PlayerRow,
} from "../../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../../components/RoundInfo/RoundInfo";
import { Stage } from "../../components/Stage/Stage";
import { StageFooter } from "../../components/StageFooter/StageFooter";
import { StreakTray } from "../../components/StreakTray/StreakTray";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import type {
  GameState,
  HostView,
  Letter,
  MessageKey,
  PlayerId,
} from "../../engine/types";
import { singleView } from "../../engine/view";
import { useNow, useTicker } from "../../hooks/useTicker";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import type { Moment, Panel } from "../moment";

export interface SingleScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

const moments = Object.entries(
  import.meta.glob<Moment>(["./moments/*.tsx", "!./moments/*.stories.tsx"], {
    eager: true,
    import: "default",
  }),
);

/** The whole game on one notebook: the stage with one line of controls under it. */
export function SingleScreen({ state, dispatch }: SingleScreenProps) {
  const view = useMemo(() => singleView(state), [state]);
  useTicker(view, dispatch);
  const [panel, setPanel] = useState<Panel>(null);
  const onCardClick = (owner: PlayerId, index: number) =>
    dispatch({
      type: "openCardDetails",
      details: { kind: "hand", owner, index },
    });

  return (
    <main className="relative h-dvh w-full" data-phase={view.phase.kind}>
      {moments.map(([path, M]) => (
        <M
          key={path}
          view={view}
          dispatch={dispatch}
          panel={panel}
          setPanel={setPanel}
          onCardClick={onCardClick}
        />
      ))}
      {/* Above the fallbacks (z-10 to z-30), clear of the 90 px control line. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-40">
        <Animations view={view} />
      </div>
    </main>
  );
}

export interface SingleStageProps {
  view: HostView;
  onCardClick?: (owner: PlayerId, index: number) => void;
  /** Replaces the word, e.g. the guess input. */
  word?: ReactNode;
  /** Unused letters become buttons. */
  onLetter?: (letter: Letter) => void;
  dimFooter?: boolean;
  overlay?: ReactNode;
  controls: ReactNode;
  /** While a fallback covers it: no focus, no clicks. */
  inert?: boolean;
}

/**
 * The TV stage as the single screen draws it, in every moment. A function
 * declaration, so the moments' import back into this file is safe in the
 * eager glob's cycle.
 */
export function SingleStage({
  view,
  onCardClick,
  word,
  onLetter,
  dimFooter,
  overlay,
  controls,
  inert,
}: SingleStageProps) {
  const now = useNow();
  const { settings } = view;
  const current = view.turn?.player;
  const hand = view.players.find((p) => p.id === current)?.hand ?? [];

  return (
    <div className="absolute inset-0" inert={inert}>
      <Stage
        players={
          <PlayerRow>
            {view.players.map((player) => {
              const isCurrent = player.id === current;
              return (
                <PlayerPanel
                  key={player.id}
                  player={player}
                  layout="tv"
                  role={
                    isCurrent
                      ? "current"
                      : player.id === view.nextPlayer
                        ? "next"
                        : undefined
                  }
                  maxWrongLetters={settings.maxWrongLetters}
                  turnTimer={isCurrent ? view.turnTimer : undefined}
                  now={isCurrent ? now : undefined}
                  streak={
                    isCurrent &&
                    player.streak !== null && (
                      <StreakTray
                        streak={player.streak}
                        length={settings.streakLength}
                      />
                    )
                  }
                  onCardClick={
                    onCardClick && ((index) => onCardClick(player.id, index))
                  }
                />
              );
            })}
          </PlayerRow>
        }
        word={
          word ?? (
            <WordBoard
              look="stage"
              tiles={view.tiles}
              prizePosition={view.prizePosition}
            />
          )
        }
        info={
          <RoundInfo
            hint={
              view.category === null
                ? null
                : t(`categories.${view.category}` as MessageKey)
            }
            round={view.roundNumber}
            gameEnd={settings.gameEnd}
            worth={view.wordValue}
          />
        }
        footer={
          <StageFooter
            letters={view.letters}
            hand={hand}
            onLetter={onLetter}
            onCardClick={
              onCardClick && current !== undefined
                ? (index) => onCardClick(current, index)
                : undefined
            }
            dimmed={dimFooter}
          />
        }
        overlay={overlay}
        controls={controls}
      />
    </div>
  );
}

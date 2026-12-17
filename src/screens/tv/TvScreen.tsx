import { useMemo } from "react";

import { Animations } from "../../animations";
import { StartupIntro } from "../../animations/anim-startup";
import {
  PlayerPanel,
  PlayerRow,
} from "../../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../../components/RoundInfo/RoundInfo";
import { Stage } from "../../components/Stage/Stage";
import { StageFooter } from "../../components/StageFooter/StageFooter";
import { StreakTray } from "../../components/StreakTray/StreakTray";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import type { GameState, MessageKey, PublicView } from "../../engine/types";
import { publicView } from "../../engine/view";
import { useNow } from "../../hooks/useTicker";
import { t } from "../../i18n";
import { useTvHeartbeat } from "../../tv/presence";
import type { Moment } from "../moment";

export interface TvScreenProps {
  state: GameState | null;
}

// Each moment is an absolutely placed 1920×1080 block over the stage. When two
// show at once: phase blocks with no z, the full-hand choice z-10, card details z-20.
const moments = Object.values(
  import.meta.glob<Moment<PublicView>>(
    ["./moments/*.tsx", "!./moments/*.stories.tsx"],
    { eager: true, import: "default" },
  ),
);

const noop = () => {};

/** The room's view. Read-only: it gets no dispatch and draws only the public view. */
export function TvScreen({ state }: TvScreenProps) {
  useTvHeartbeat();

  if (state === null || state.phase.kind === "lobby") {
    return (
      <main className="h-dvh w-full">
        <StartupIntro mode="tv" />
      </main>
    );
  }
  return <TvStage state={state} />;
}

function TvStage({ state }: { state: GameState }) {
  const view = useMemo(() => publicView(state), [state]);
  const now = useNow();
  const current = view.turn?.player ?? null;
  const hand = view.players.find((p) => p.id === current)?.hand ?? [];

  return (
    <main className="relative h-dvh w-full">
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
                  maxWrongLetters={view.settings.maxWrongLetters}
                  turnTimer={isCurrent ? view.turnTimer : undefined}
                  now={isCurrent ? now : undefined}
                  streak={
                    isCurrent &&
                    player.streak !== null && (
                      <StreakTray
                        streak={player.streak}
                        length={view.settings.streakLength}
                      />
                    )
                  }
                />
              );
            })}
          </PlayerRow>
        }
        word={
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
          />
        }
        info={
          <RoundInfo
            hint={
              view.category === null
                ? null
                : t(`categories.${view.category}` as MessageKey)
            }
            round={view.roundNumber}
            gameEnd={view.settings.gameEnd}
            worth={view.wordValue}
          />
        }
        footer={<StageFooter letters={view.letters} hand={hand} />}
        overlay={
          moments.length > 0 &&
          moments.map((Moment, i) => (
            <Moment
              key={i}
              view={view}
              dispatch={noop}
              panel={null}
              setPanel={noop}
            />
          ))
        }
      />
      <Animations view={view} />
    </main>
  );
}

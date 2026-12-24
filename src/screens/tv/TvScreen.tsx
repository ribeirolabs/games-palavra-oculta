import { useMemo, useState } from "react";

import { Animations } from "../../animations";
import { StartupIntro } from "../../animations/anim-startup";
import { drawnCurrent, slideOf } from "../../animations/turn-slide.timing";
import { useTurnSlide } from "../../components/idle";
import {
  LeavingContext,
  leavingOf,
  useMarkExits,
} from "../../components/marks";
import { Stage } from "../../components/Stage/Stage";
import { StageFooter } from "../../components/StageFooter/StageFooter";
import { waitingOf } from "../../components/StageFooter/wells";
import { StageInfo, StagePlayers } from "../../components/StageView/StageView";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import { closedTilePoints } from "../../engine/letterWorth";
import type {
  GameState,
  PublicGameEvent,
  PublicView,
} from "../../engine/types";
import { activePlayer, publicView } from "../../engine/view";
import { useDefenseReveal } from "../../hooks/useDefenseReveal";
import { useHeldRoundEnd } from "../../hooks/useHeldRoundEnd";
import { useOpeningFinish } from "../../hooks/useOpeningFinish";
import { useNow } from "../../hooks/useTicker";
import { useTvHeartbeat } from "../../tv/presence";
import { useTypedGuess } from "../../tv/typedGuess";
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
  const { view: live, finishing } = useOpeningFinish(
    useDefenseReveal(useMemo(() => publicView(state), [state])),
  );
  const [idle, setIdle] = useState<PublicGameEvent[] | null>(null);
  const view = useMarkExits(useTurnSlide(useHeldRoundEnd(live), idle), true);
  const now = useNow();
  // The admin's typed word guess, letter by letter.
  const guess = useTypedGuess(live);
  const slide = slideOf(view);
  const current = drawnCurrent(activePlayer(view), slide);
  const player = view.players.find((p) => p.id === current);
  const old = view.players.find((p) => p.id === slide?.from);

  return (
    <main
      className="relative h-dvh w-full"
      data-paused={view.pauseReasons.length > 0 || undefined}
      data-sliding={view.sliding || undefined}
    >
      <Stage
        players={<StagePlayers view={view} now={now} />}
        word={
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
            points={guess === undefined ? closedTilePoints(view) : undefined}
            guess={guess}
          />
        }
        info={<StageInfo view={view} />}
        footer={
          <StageFooter
            letters={view.letters}
            hand={player?.hand ?? []}
            waiting={waitingOf(player)}
            slide={slide}
            was={old && { hand: old.hand, waiting: waitingOf(old) }}
          />
        }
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
      <LeavingContext value={leavingOf(view)}>
        <Animations
          view={live}
          finishing={finishing}
          typed={live.lastActionType === "guessWord"}
          onIdle={setIdle}
        />
      </LeavingContext>
    </main>
  );
}

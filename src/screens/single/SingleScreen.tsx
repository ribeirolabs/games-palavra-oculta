import { useMemo, useState, type ReactNode } from "react";

import { Animations } from "../../animations";
import { drawnCurrent, slideOf } from "../../animations/turn-slide.timing";
import { useTurnSlide } from "../../components/idle";
import {
  LeavingContext,
  leavingOf,
  useMarkExits,
} from "../../components/marks";
import { Stage } from "../../components/Stage/Stage";
import { StageFooter } from "../../components/StageFooter/StageFooter";
import { waitingOf, type HandPlace } from "../../components/StageFooter/wells";
import { StageInfo, StagePlayers } from "../../components/StageView/StageView";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import { closedTilePoints } from "../../engine/letterWorth";
import type {
  GameState,
  HostView,
  Letter,
  PlayerId,
  PublicGameEvent,
} from "../../engine/types";
import { activePlayer, singleView } from "../../engine/view";
import { useBeforeLetter } from "../../hooks/useBeforeLetter";
import { useDefenseReveal } from "../../hooks/useDefenseReveal";
import { useHeldRoundEnd } from "../../hooks/useHeldRoundEnd";
import { useOpeningFinish } from "../../hooks/useOpeningFinish";
import { useSounds } from "../../hooks/useSounds";
import { useNow, useTicker } from "../../hooks/useTicker";
import { useTicks } from "../../hooks/useTicks";
import type { Dispatch } from "../../storage/useGame";
import { handDetails, type Moment, type Panel } from "../moment";
import { RoundResults } from "../RoundResults";
import { TurnControls } from "./TurnControls";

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
  const live = useDefenseReveal(useMemo(() => singleView(state), [state]));
  useTicker(live, dispatch);
  useTicks(live);
  const before = useBeforeLetter(live);
  const { view, finishing } = useOpeningFinish(live);
  const [idle, setIdle] = useState<PublicGameEvent[] | null>(null);
  const drawn = useMarkExits(useTurnSlide(useHeldRoundEnd(view), idle), true);
  useSounds(view);
  const [panel, setPanel] = useState<Panel>(null);
  const onCardClick = (owner: PlayerId, place: HandPlace) =>
    dispatch({ type: "openCardDetails", details: handDetails(owner, place) });

  return (
    <main
      className="relative h-dvh w-full"
      data-phase={view.phase.kind}
      data-paused={view.pauseReasons.length > 0 || undefined}
      data-sliding={drawn.sliding || undefined}
    >
      {moments.map(([path, M]) => (
        <M
          key={path}
          view={drawn}
          dispatch={dispatch}
          panel={panel}
          setPanel={setPanel}
          onCardClick={onCardClick}
        />
      ))}
      {/* Above the fallbacks (z-10 to z-30), clear of the 90 px control line. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-40">
        <LeavingContext value={leavingOf(drawn)}>
          <Animations
            view={view}
            finishing={finishing}
            typed={view.lastActionType === "guessWord"}
            onIdle={setIdle}
          />
        </LeavingContext>
      </div>
      {before?.phase.kind === "turn" && <HeldControls view={before} />}
    </main>
  );
}

const noop = () => {};

/**
 * The line as it was, over the real one, whose buttons already tell the
 * letter's result. The outer box takes the clicks, so none reach it.
 */
function HeldControls({ view }: { view: HostView }) {
  const now = useNow();
  return (
    <div
      aria-hidden="true"
      data-part="held-controls"
      className="absolute inset-x-0 bottom-0 z-40"
    >
      <div inert>
        <TurnControls
          view={view}
          now={now}
          dispatch={noop}
          onGuess={noop}
          onCards={noop}
        />
      </div>
    </div>
  );
}

export interface SingleStageProps {
  view: HostView;
  onCardClick?: (owner: PlayerId, place: HandPlace) => void;
  /** Replaces the word, e.g. the guess input. */
  word?: ReactNode;
  /** Unused letters become buttons. */
  onLetter?: (letter: Letter) => void;
  /** The player on turn can't call letters now: the uncalled ones are grey. */
  lettersOff?: boolean;
  dimFooter?: boolean;
  /** Over the stage and, once the round has ended, over its results. */
  overlay?: ReactNode;
  controls: ReactNode;
  /** While a fallback covers it: no focus, no clicks. */
  inert?: boolean;
}

/**
 * The TV stage as the single screen draws it, in every moment, with the
 * results over it once the round has ended. A function declaration, so the
 * moments' import back into this file is safe in the eager glob's cycle.
 */
export function SingleStage({
  view,
  onCardClick,
  word,
  onLetter,
  lettersOff,
  dimFooter,
  overlay,
  controls,
  inert,
}: SingleStageProps) {
  const now = useNow();
  const slide = slideOf(view);
  // While the plate waits to set off, the old player's hand.
  const current = drawnCurrent(activePlayer(view), slide) ?? undefined;
  const player = view.players.find((p) => p.id === current);
  const old = view.players.find((p) => p.id === slide?.from);
  const onPlaceClick =
    onCardClick && current !== undefined
      ? (place: HandPlace) => onCardClick(current, place)
      : undefined;

  return (
    <div className="absolute inset-0" inert={inert}>
      <Stage
        players={
          <StagePlayers view={view} now={now} onCardClick={onCardClick} />
        }
        word={
          word ?? (
            <WordBoard
              look="stage"
              tiles={view.tiles}
              prizePosition={view.prizePosition}
              points={closedTilePoints(view)}
            />
          )
        }
        info={
          // As the footer's cards: none while a guess is typed.
          <StageInfo
            view={view}
            onCardClick={dimFooter ? undefined : onPlaceClick}
          />
        }
        footer={
          <StageFooter
            letters={view.letters}
            hand={player?.hand ?? []}
            waiting={waitingOf(player)}
            onLetter={onLetter}
            lettersOff={lettersOff}
            onCardClick={onPlaceClick}
            dimmed={dimFooter}
            slide={slide}
            was={old && { hand: old.hand, waiting: waitingOf(old) }}
          />
        }
        overlay={
          view.phase.kind === "roundEnd" ? (
            <>
              <RoundResults view={view} />
              {overlay && (
                <div data-part="over-results" className="absolute inset-0">
                  {overlay}
                </div>
              )}
            </>
          ) : (
            overlay
          )
        }
        controls={controls}
      />
    </div>
  );
}

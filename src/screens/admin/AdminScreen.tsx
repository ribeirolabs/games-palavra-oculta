import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { AdminHeader } from "../../components/AdminHeader/AdminHeader";
import { PlayerPanel } from "../../components/PlayerPanel/PlayerPanel";
import { StreakTray } from "../../components/StreakTray/StreakTray";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import { heldByHost } from "../../engine/reduce";
import type { GameState, MessageKey } from "../../engine/types";
import { hostView } from "../../engine/view";
import { useFit } from "../../hooks/useFit";
import { useTicker } from "../../hooks/useTicker";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { openTvWindow, useTvConnected } from "../../tv/presence";
import type { Moment, Panel } from "../moment";
import { rowNote } from "./rowNote";
import { useAdminShortcuts } from "./shortcuts";

export interface AdminScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

const WIDTH = 1440;
const HEIGHT = 900;
/** Tried in order until the word fits; the last one is used anyway. */
// The box under the category is 130 px, 10 px of it above the word for a
// pickable tile's lift: one row of 112 px tiles at 1, two rows (236 px) at 0.5
// or below. Below 0.45 the area clips.
const WORD_ZOOMS = [1, 0.8, 0.66, 0.5, 0.45];

const moments = Object.values(
  import.meta.glob<Moment>(["./moments/*.tsx", "!./moments/*.stories.tsx"], {
    eager: true,
    import: "default",
  }),
);

/** The space under the word for every center moment, as in `host-panel`. */
export function AdminCenter({ children }: { children: ReactNode }) {
  return (
    <div className="absolute top-[264px] bottom-0 left-[calc(50%-312px)] w-[1000px] overflow-y-auto">
      {children}
    </div>
  );
}

/** Until `wire-game-menu`. */
const noop = () => {};

/** The host's panel in split mode: a 1440×900 board zoomed to fit the window, growing to its shape. */
export function AdminScreen({ state, dispatch }: AdminScreenProps) {
  const view = useMemo(() => hostView(state), [state]);
  useTicker(view, dispatch);
  useAdminShortcuts(view, dispatch);
  const tvConnected = useTvConnected();
  const [panel, setPanel] = useState<Panel>(null);

  const areaRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  useFit(areaRef, canvasRef, WIDTH, HEIGHT, "both");

  // A long phrase wraps but a single word doesn't; shrink either until it fits
  // the word box, in width and height. Again once the fonts load and whenever the word's size changes.
  const wordAreaRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const area = wordAreaRef.current;
    const word = wordRef.current;
    if (!area || !word) return;
    let live = true;
    const fit = () => {
      if (!live) return;
      for (const zoom of WORD_ZOOMS) {
        word.style.zoom = String(zoom);
        const fits =
          word.scrollWidth <= word.clientWidth &&
          word.getBoundingClientRect().height <=
            area.getBoundingClientRect().height;
        if (fits) break;
      }
    };
    fit();
    void document.fonts.ready.then(fit);
    const observer = new ResizeObserver(fit);
    observer.observe(word);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [view.word]);

  const { phase } = view;
  const answering =
    phase.kind === "reaction" || phase.kind === "choosingRedirectTarget"
      ? phase.attack.target
      : null;
  const picking = phase.kind === "choosingPosition";
  const held = view.pauseReasons.some((r) => heldByHost.includes(r));
  const { maxWrongLetters, streakLength } = view.settings;

  return (
    <main
      ref={areaRef}
      data-phase={phase.kind}
      className="flex h-dvh w-full items-center justify-center overflow-hidden bg-stone"
    >
      <div
        ref={canvasRef}
        className="relative h-[900px] w-[1440px] shrink-0 overflow-hidden bg-stone font-ui text-cream-145"
      >
        <div className="absolute inset-x-0 top-0">
          <AdminHeader
            roundNumber={view.roundNumber}
            gameEnd={view.settings.gameEnd}
            tvConnected={tvConnected}
            onOpenTv={openTvWindow}
            onOpenMenu={noop}
          />
        </div>

        <div className="absolute top-14 bottom-0 left-0 flex w-[372px] flex-col border-r-2 border-iron-750 bg-iron-910 py-5 pl-5">
          {/* The list takes the column's right padding, so a scrollbar fits beside the 332 px rows.
              The 4 px around them keep the current row's lift and focus ring unclipped. */}
          <div className="-my-1 -ml-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto py-1 pl-1">
            {view.players.map((player) => (
              <div key={player.id} className="w-[332px] flex-none">
                <PlayerPanel
                  player={player}
                  layout="admin"
                  role={
                    player.id === view.turn?.player
                      ? "current"
                      : player.id === view.nextPlayer
                        ? "next"
                        : undefined
                  }
                  maxWrongLetters={maxWrongLetters}
                  streak={
                    player.streak !== null && (
                      <StreakTray
                        streak={player.streak}
                        length={streakLength}
                        size="compact"
                      />
                    )
                  }
                  answering={player.id === answering}
                  note={rowNote(view, player.id)}
                  // Decision 111: no card details during the X-Ray pick.
                  onCardClick={
                    picking
                      ? undefined
                      : (index) =>
                          dispatch({
                            type: "openCardDetails",
                            details: { kind: "hand", owner: player.id, index },
                          })
                  }
                />
              </div>
            ))}
          </div>
          {/* Room for Desfazer (wire-undo). */}
          <div className="h-16 flex-none" />
        </div>

        <div className="absolute top-[76px] left-[calc(50%-312px)] flex h-[170px] w-[1000px] flex-col gap-3.5">
          <div className="flex items-center gap-5">
            {view.category !== null && (
              <div className="font-title text-[30px]/9 font-medium whitespace-nowrap text-cream-130">
                {/* The category is a plain string in the state; t() falls back to the key. */}
                {t(`categories.${view.category}` as MessageKey)}
              </div>
            )}
            <div className="flex items-center gap-2 text-lg/[22px] whitespace-nowrap text-brass-305">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5 flex-none"
              >
                <path
                  d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM4 21L20 3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.4}
                />
              </svg>
              {t("screen-admin.onlyYou")}
            </div>
          </div>
          <div
            ref={wordAreaRef}
            className="-mt-2.5 min-h-0 flex-1 overflow-hidden pt-2.5"
          >
            <div ref={wordRef}>
              <WordBoard
                look="host"
                word={view.word}
                tiles={view.tiles}
                prizePosition={view.prizePosition}
                onPick={
                  picking && !held
                    ? (position) =>
                        dispatch({ type: "choosePosition", position })
                    : undefined
                }
                dimmed={picking && held}
              />
            </div>
          </div>
        </div>
        <div className="absolute top-[262px] left-[calc(50%-312px)] h-0.5 w-[1000px] bg-brass-470" />

        {moments.map((Moment, i) => (
          <Moment
            key={i}
            view={view}
            dispatch={dispatch}
            panel={panel}
            setPanel={setPanel}
          />
        ))}
      </div>
    </main>
  );
}

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { tv } from "tailwind-variants";

import { reducedMotion, ease } from "../../animations/motion";
import { counterOf, selfPlay, VD } from "../../animations/self-play";
import { guessWait, SLIDE } from "../../animations/turn-slide.timing";
import { useUndone } from "../../animations/undone-play";
import { AdminHeader } from "../../components/AdminHeader/AdminHeader";
import { measure, thinScrollbar } from "../../components/AdminMoment/variants";
import { useMarkExits } from "../../components/marks";
import { PlayerPanel } from "../../components/PlayerPanel/PlayerPanel";
import { StreakTray } from "../../components/StreakTray/StreakTray";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import { closedTilePoints } from "../../engine/letterWorth";
import { heldByHost } from "../../engine/reduce";
import type {
  GameState,
  MessageKey,
  PlayerId,
  PublicView,
} from "../../engine/types";
import { activePlayer, hostView } from "../../engine/view";
import { useDefenseReveal } from "../../hooks/useDefenseReveal";
import { useRevealing } from "../../hooks/useRevealing";
import { useSounds } from "../../hooks/useSounds";
import { useTicker } from "../../hooks/useTicker";
import { useTicks } from "../../hooks/useTicks";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { openTvWindow, useTvConnected } from "../../tv/presence";
import { guessKey, usePublishGuess } from "../../tv/typedGuess";
import { undoInInput, useGuessTyping } from "../guessTyping";
import { handDetails, type Moment, type Panel } from "../moment";
import Undo from "./moments/undo";
import { isCovered } from "../single/covered";
import { rowNote } from "./rowNote";
import { useAdminShortcuts } from "./shortcuts";

export interface AdminScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

const moments = Object.values(
  import.meta.glob<Moment>(
    // Desfazer sits under the players, not in the center.
    ["./moments/*.tsx", "!./moments/*.stories.tsx", "!./moments/undo.tsx"],
    { eager: true, import: "default" },
  ),
);

// From host-panel-responsive. The word and a moment's head stay while its body
// scrolls; a window too short for that scrolls the whole center, with its
// scrollbar always there, so the word's width never depends on it.
const page = tv({
  slots: {
    base: "flex h-dvh flex-col overflow-hidden texture-stone font-ui text-cream-145",
    // Relative: the menu's drawer is placed in it.
    columns: "relative mx-auto flex min-h-0 w-full max-w-[1440px] flex-1",
    // --side is the column without its left border, which only a wider window has.
    players:
      "flex w-(--side) flex-none flex-col gap-2.5 border-r-2 border-iron-750 bg-iron-895 p-3 [--side:clamp(264px,21vw,300px)] min-[1441px]:w-[calc(var(--side)+2px)] min-[1441px]:border-l-2",
    // Over the column's right padding, so a scrollbar fits beside the rows.
    list: [
      thinScrollbar,
      // Relative: the wood is placed in it.
      "relative -mr-3 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto",
    ],
    row: "w-[calc(var(--side)-26px)] flex-none",
    // The current row's wood, under the rows' content (z-2).
    wood: "pointer-events-none absolute z-1 rounded-lg border-l-4 border-gold-260 texture-wood [--wood-stop:85%] [--wood-to:var(--color-price-text)]",
    center: [
      thinScrollbar,
      "flex min-w-0 flex-1 flex-col [@media(max-height:480px),(max-height:700px)_and_(max-width:860px)]:overflow-y-scroll",
    ],
    word: [measure, "flex-none pt-3.5 [@media(max-height:700px)]:pt-2"],
    // The 8 px above the word are for a small tile's star and a pickable tile's lift.
    category: "mb-2 flex flex-wrap items-center gap-x-3.5",
    onlyYou:
      "flex cursor-pointer items-center gap-1.5 rounded text-[15px]/5 text-brass-305 hover:text-cream-130 focus-visible:outline-2 focus-visible:outline-brass-305",
    line: "mt-3 h-0.5 bg-brass-470 [@media(max-height:700px)]:mt-2",
    // Moments share the first row, one over the other; the Cut In and Pressure offers take the second.
    moments:
      "grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] [@media(max-height:480px),(max-height:700px)_and_(max-width:860px)]:flex-none",
  },
  variants: {
    // At the round's end the TV shows the word too. The note keeps its space.
    onTv: { true: { onlyYou: "invisible" } },
    // Seven players or more.
    dense: { true: { list: "[@media(max-height:860px)]:gap-[5px]" } },
  },
})();

/**
 * Sets the word's tile width: 75 px, or 56 in a short window. It shrinks, down
 * to 34, only when a word is wider than the center or the phrase needs a third
 * row. Past that a word breaks in two rows, so it is never cut.
 */
function fitWord(box: HTMLElement) {
  // Not the first child: typing a guess wraps the board.
  const words = [...box.querySelector('[role="group"]')!.children];
  const rowsOf = (parts: Element[]) =>
    new Set(
      parts
        .flatMap((part) => [...part.children])
        .map((tile) => (tile as HTMLElement).offsetTop),
    ).size;
  for (let width = window.innerHeight <= 700 ? 56 : 75; width >= 34; width--) {
    box.style.setProperty("--t", `${width}px`);
    if (rowsOf(words) <= 2 && words.every((word) => rowsOf([word]) <= 1))
      return;
  }
}

/** The host's panel in split mode: a page of 1440 px at most, centered. */
export function AdminScreen({ state, dispatch }: AdminScreenProps) {
  const view = useDefenseReveal(useMemo(() => hostView(state), [state]));
  useTicker(view, dispatch);
  useTicks(view);
  useSounds(view);
  const tvConnected = useTvConnected();
  // The list draws the marks leaving, at once.
  const { players } = useMarkExits(view, false);
  const [panel, setPanel] = useState<Panel>(null);

  // The page's size never depends on the tiles, so fitting them can't loop.
  const pageRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const word = wordRef.current;
    if (!pageRef.current || !word) return;
    let live = true;
    const fit = () => {
      if (live) fitWord(word);
    };
    fit();
    void document.fonts.ready.then(fit);
    const observer = new ResizeObserver(fit);
    observer.observe(pageRef.current);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [view.word]);

  // Hidden until the host asks, and again on each new word, so someone
  // walking by doesn't see it.
  const [shownWord, setShownWord] = useState<string | null>(null);
  const showWord = shownWord === view.word;

  // A guess is open only for the key it started with, so a checked one closes
  // as its result arrives. Dropped, not just hidden: an undo brings the key back.
  const key = guessKey(view);
  const [typed, setTyped] = useState<{ key: string; guess: string } | null>(
    null,
  );
  if (typed && typed.key !== key) setTyped(null);
  const guess = typed && typed.key === key ? typed.guess : null;
  const setGuess = (next: string) => key && setTyped({ key, guess: next });
  const closeGuess = () => setTyped(null);
  usePublishGuess(key, guess);
  useAdminShortcuts(view, dispatch, guess !== null);
  const line = useGuessTyping({
    view,
    dispatch,
    guess,
    setGuess,
    board: { look: "host", word: showWord ? view.word : "" },
    stopped: isCovered(view) || view.pauseReasons.includes("manual"),
    onCheck: (filled) =>
      dispatch({
        type: "guessWord",
        guess: filled,
        by:
          view.phase.kind === "cutInGuess"
            ? view.phase.player
            : view.turn?.player,
      }),
    onCancel: closeGuess,
  });

  // The last player stays current while the TV reveals the word, not after:
  // host-panel-round-end has none.
  const revealing =
    useRevealing(view) && view.events.some((e) => e.kind === "roundEnded");
  const currentPlayer = revealing ? activePlayer(view) : view.turn?.player;
  const currentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest" });
  }, [currentPlayer]);

  // Extra Life: the number in its player's row swells, only as it is played.
  const { scene: played } = useUndone(view, selfPlay);
  useLayoutEffect(() => {
    if (played?.card !== "extra-life" || reducedMotion()) return;
    const { after, player } = played;
    const number = counterOf(
      pageRef.current?.querySelector(`[data-row="${CSS.escape(player)}"]`),
      after,
      player,
    )?.querySelector("span");
    const [size, up, back] = VD.pop;
    const swell = number?.animate(
      [
        { scale: 1, easing: ease.out },
        { scale: size, offset: up / (up + back), easing: ease.io },
        { scale: 1 },
      ],
      (up + back) * 1000,
    );
    return () => swell?.cancel();
  }, [played]);

  const { phase } = view;
  const answering =
    phase.kind === "reaction" || phase.kind === "choosingRedirectTarget"
      ? phase.attack.target
      : null;
  const guesser = phase.kind === "cutInGuess" ? phase.player : null;
  const picking = phase.kind === "choosingPosition";
  const dense = view.players.length >= 7;
  const held = view.pauseReasons.some((r) => heldByHost.includes(r));
  const { maxWrongLetters, streakLength } = view.settings;

  const typing = {
    start: () => setGuess(""),
    cancel: closeGuess,
    open: line.typing,
  };
  const moment = { view, dispatch, panel, setPanel, typing };

  return (
    <main ref={pageRef} data-phase={phase.kind} className={page.base()}>
      <AdminHeader
        roundNumber={view.roundNumber}
        gameEnd={view.settings.gameEnd}
        tvConnected={tvConnected}
        onOpenTv={openTvWindow}
        onOpenMenu={() =>
          dispatch({
            type: "setPause",
            reason: "menu",
            paused: !view.pauseReasons.includes("menu"),
          })
        }
      />
      <div className={page.columns()}>
        <div className={page.players()}>
          <div className={page.list({ dense })}>
            {players.map((player) => (
              <div
                key={player.id}
                ref={player.id === currentPlayer ? currentRef : undefined}
                data-row={player.id}
                className={page.row()}
              >
                <PlayerPanel
                  player={player}
                  layout="admin"
                  role={
                    player.id === currentPlayer
                      ? "current"
                      : player.id === view.nextPlayer
                        ? "next"
                        : undefined
                  }
                  maxWrongLetters={maxWrongLetters}
                  plated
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
                  guessing={player.id === guesser}
                  dense={dense}
                  note={rowNote(view, player.id)}
                  // Decision 111: no card details during the X-Ray pick.
                  onCardClick={
                    picking
                      ? undefined
                      : (place) =>
                          dispatch({
                            type: "openCardDetails",
                            details: handDetails(player.id, place),
                          })
                  }
                />
              </div>
            ))}
            <ListWood view={view} current={currentPlayer} />
          </div>
          <Undo {...moment} />
        </div>

        <div className={page.center()}>
          <div className={page.word()}>
            <div className={page.category()}>
              {view.category !== null && (
                <div className="font-title text-[22px]/[26px] font-medium text-cream-130">
                  {/* The category is a plain string in the state; t() falls back to the key. */}
                  {t(`categories.${view.category}` as MessageKey)}
                </div>
              )}
              <button
                type="button"
                onClick={() => setShownWord(showWord ? null : view.word)}
                className={page.onlyYou({ onTv: phase.kind === "roundEnd" })}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-4 flex-none"
                >
                  <path
                    d={
                      showWord
                        ? "M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM4 21L20 3"
                        : "M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z"
                    }
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.4}
                  />
                </svg>
                {t(
                  showWord ? "screen-admin.hideWord" : "screen-admin.showWord",
                )}
              </button>
            </div>
            <div
              ref={wordRef}
              onKeyDownCapture={
                phase.kind === "cutInGuess"
                  ? undoInInput(view, dispatch)
                  : undefined
              }
            >
              {line.word ?? (
                <WordBoard
                  look="host"
                  word={showWord ? view.word : ""}
                  tiles={view.tiles}
                  prizePosition={view.prizePosition}
                  points={closedTilePoints(view)}
                  onPick={
                    picking && !held
                      ? (position) =>
                          dispatch({ type: "choosePosition", position })
                      : undefined
                  }
                  dimmed={picking && held}
                />
              )}
            </div>
            <div className={page.line()} />
          </div>
          <div className={page.moments()}>
            {moments.map((Moment, i) => (
              <Moment key={i} {...moment} />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

/**
 * The current row's wood, with its gold edge, drawn by the list under the
 * rows' content. When the turn passes it slides to the new row; it appears in
 * place when nobody had the turn, and under reduced motion. After a wrong word
 * guess it waits for the sound's hits.
 */
function ListWood({
  view,
  current,
}: {
  view: PublicView;
  current: PlayerId | undefined;
}) {
  const wood = useRef<HTMLDivElement>(null);
  const before = useRef(view);
  // Where it is, and whose row that was.
  const last = useRef<{ id: PlayerId; box: Keyframe } | null>(null);
  /** Puts the wood on the current row's box, which other rows can move. */
  const place = () => {
    const el = wood.current;
    const row = el?.parentElement?.querySelector<HTMLElement>(
      `:scope > [data-row="${current}"]`,
    );
    if (!el || !row || current === undefined) {
      last.current = null;
      return;
    }
    const box = {
      top: `${row.offsetTop}px`,
      left: `${row.offsetLeft}px`,
      width: `${row.offsetWidth}px`,
      height: `${row.offsetHeight}px`,
    };
    Object.assign(el.style, box);
    last.current = { id: current, box };
  };
  // It glides only when the turn passes.
  useLayoutEffect(() => {
    const el = wood.current;
    const was = last.current;
    place();
    if (!el || !last.current) return;
    const glide =
      was && was.id !== current && !reducedMotion()
        ? el.animate([was.box, last.current.box], {
            duration: SLIDE.admin * 1000,
            delay: guessWait(before.current, view) * 1000,
            fill: "backwards",
            easing: ease.io,
          })
        : null;
    // A row above that grows or shrinks moves the current one.
    const observer = new ResizeObserver(place);
    for (const row of el.parentElement!.querySelectorAll(":scope > [data-row]"))
      observer.observe(row);
    return () => {
      observer.disconnect();
      if (glide && glide.playState !== "finished" && last.current) {
        // A turn passing again mid-slide goes on from where it is.
        const { top, left, width, height } = getComputedStyle(el);
        last.current = { ...last.current, box: { top, left, width, height } };
      }
      glide?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `place` reads `current`, and the delay the view that changed it; it glides once per change of it
  }, [current]);
  // After the one above, which needs the view before.
  useLayoutEffect(() => {
    before.current = view;
  }, [view]);
  // Again on every render: a player above who leaves or comes back moves the row.
  useLayoutEffect(place);
  return current === undefined ? null : (
    <div ref={wood} aria-hidden="true" className={page.wood()} />
  );
}

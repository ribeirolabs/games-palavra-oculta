import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { CutInTabs } from "../../../components/CutInTab/CutInTab";
import { afterTurn } from "../../../components/CutInTab/order";
import { HostControls } from "../../../components/HostControls/HostControls";
import { WordBoard } from "../../../components/WordBoard/WordBoard";
import { fillGuess } from "../../../components/WordGuessInput/fillGuess";
import { WordGuessInput } from "../../../components/WordGuessInput/WordGuessInput";
import { heldByHost } from "../../../engine/reduce";
import type { HostView, Letter, PlayerId } from "../../../engine/types";
import { useFit } from "../../../hooks/useFit";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import type { Moment, MomentProps } from "../../moment";
import { canUndo, undoAria, undoDetail, undoKeys } from "../../undo";
import { isCovered } from "../covered";
import { PausedLine } from "../PausedLine";
import { SingleStage } from "../SingleScreen";
import { togglePause } from "../turnState";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];
/** Q10: 4 to 9 in turn order; 1 to 3 are the hand cards. A seventh holder is click-only. */
const keys = ["4", "5", "6", "7", "8", "9"];

/** Over the stage, laid out like SingleScreen's Animations layer and fitted like Stage. Only the tabs take clicks. */
function TabLayer({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  useFit(box, canvas, 1920, 1080, "both");
  return (
    <div
      ref={box}
      // anim-letter hides it until a wrong letter passes the turn.
      data-part="cut-in"
      className="pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-10 flex items-center justify-center overflow-hidden"
    >
      <div ref={canvas} className="relative h-[1080px] w-[1920px] shrink-0">
        {children}
      </div>
    </div>
  );
}

/** single-screen "Começo da vez, com Fura-fila": a tab under each holder, greyed while paused (Q5). The turn draws it. */
export function CutInOffer({
  view,
  dispatch,
}: {
  view: HostView;
  dispatch: Dispatch;
}) {
  const covered = isCovered(view);
  const paused = view.pauseReasons.some((r) => heldByHost.includes(r));
  const holders =
    view.phase.kind === "turn" && view.turn && !covered
      ? afterTurn(view.players, view.turn.player, view.cutIn)
      : [];
  const cutIn = (player: PlayerId) =>
    dispatch({ type: "playCard", player, card: "cut-in" });

  const shortcuts: Shortcuts = {};
  if (!paused)
    holders.forEach((player, i) => {
      if (keys[i]) shortcuts[keys[i]] = () => cutIn(player);
    });
  useShortcuts(shortcuts);

  if (holders.length === 0) return null;
  return (
    <TabLayer>
      <CutInTabs
        players={view.players}
        current={view.turn?.player ?? null}
        tabs={holders.map((player, i) => ({ player, key: keys[i] }))}
        look={paused ? "paused" : "offer"}
        onCutIn={cutIn}
      />
    </TabLayer>
  );
}

/** single-screen-cut-in-typing: the Cut In player types the word. No cancel step: Desfazer takes the card back (Q3). */
const CutIn: Moment = (props) => {
  const { phase } = props.view;
  if (phase.kind !== "cutInGuess") return null;
  // Keyed, so typed letters never carry over.
  return <Guess key={phase.player} player={phase.player} {...props} />;
};

export default CutIn;

// ponytail: repeats about 40 lines of turn.tsx's guess branch and its Desfazer
// action. Extract a shared guess line once one task owns both files.
function Guess({
  view,
  dispatch,
  onCardClick,
  player,
}: MomentProps & { player: PlayerId }) {
  const [guess, setGuess] = useState("");
  const name = view.players.find((p) => p.id === player)?.name ?? "";
  const covered = isCovered(view);
  // The host's pause keeps the typed letters, but stops the typing.
  const paused = view.pauseReasons.includes("manual");
  const hidden = view.tiles.filter((tile) => tile === null).length;
  const left = hidden - guess.length;

  const submit = () => {
    if (guess.length !== hidden) return;
    dispatch({
      type: "guessWord",
      guess: fillGuess(view.tiles, guess),
      by: player,
    });
  };
  const guessBox = useRef<HTMLDivElement>(null);
  // Back to the input, so Enter checks the guess instead of pressing the clicked button.
  const focusInput = () => guessBox.current?.querySelector("input")?.focus();
  const addLetter = (letter: Letter) => {
    setGuess((g) => (g.length < hidden ? g + letter : g));
    focusInput();
  };
  const erase = () => {
    setGuess((g) => g.slice(0, -1));
    focusInput();
  };
  const undo = () => {
    dispatch({ type: "undo" });
    // A focused Desfazer would take the next Enter as another undo.
    if (document.activeElement instanceof HTMLButtonElement)
      document.activeElement.blur();
  };
  // The undo moment skips keys typed in an input, so the guess input's Ctrl Z
  // is caught here. Off the input, the undo moment takes it.
  const undoInInput = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    const combo =
      (e.ctrlKey ? "Ctrl+" : "") +
      (e.metaKey ? "Meta+" : "") +
      e.key.toUpperCase();
    if (
      e.altKey ||
      e.shiftKey ||
      e.repeat ||
      !(undoKeys as readonly string[]).includes(combo) ||
      !canUndo(view)
    )
      return;
    e.preventDefault();
    dispatch({ type: "undo" });
  };

  const shortcuts: Shortcuts = {};
  if (!covered && paused) {
    shortcuts.Space = () => togglePause(view, dispatch);
  } else if (!covered) {
    // For when a click elsewhere took the focus from the guess input.
    for (const letter of alphabet) shortcuts[letter] = () => addLetter(letter);
    shortcuts.Backspace = erase;
    shortcuts.Enter = submit;
  }
  useShortcuts(shortcuts);

  const what = undoDetail(view);
  const controls = paused ? (
    <PausedLine view={view} dispatch={dispatch} />
  ) : (
    <HostControls
      tone="gold"
      status={{
        text: t("wire-cut-in.isGuessing", { name }),
        detail:
          left === 0
            ? t("ui-host-controls.ready")
            : left === 1
              ? t("ui-host-controls.oneLetterLeft")
              : t("ui-host-controls.lettersLeft", { n: left }),
        detailTone: left === 0 ? "gold" : "plain",
      }}
      actions={[
        {
          label: t("ui-host-controls.check"),
          keys: [t("ui-host-controls.keyEnter")],
          shortcut: "Enter",
          tone: left === 0 ? "gold" : "outline",
          disabled: left !== 0,
          onClick: submit,
        },
        {
          label: t("ui-host-controls.erase"),
          keys: [t("ui-host-controls.keyErase")],
          shortcut: "Backspace",
          onClick: erase,
        },
        {
          label: what ? t("wire-undo.undoWhat", { what }) : t("wire-undo.undo"),
          shortLabel: what ? t("wire-undo.undo") : undefined,
          keys: [t("ui-host-controls.keyUndo")],
          shortcut: undoAria,
          icon: (
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
              <path
                d="M9 3L3 9l6 6M4 9h10a6 6 0 0 1 0 12H8"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
            </svg>
          ),
          disabled: !canUndo(view),
          onClick: undo,
        },
      ]}
      onMenu={() =>
        dispatch({ type: "setPause", reason: "menu", paused: true })
      }
    />
  );

  return (
    <>
      <SingleStage
        view={view}
        onCardClick={onCardClick}
        inert={covered}
        word={
          <div ref={guessBox} onKeyDownCapture={undoInInput}>
            {paused ? (
              <WordBoard
                look="stage"
                tiles={view.tiles}
                prizePosition={view.prizePosition}
                guess={guess}
              />
            ) : (
              <WordGuessInput
                tiles={view.tiles}
                prizePosition={view.prizePosition}
                value={guess}
                onChange={setGuess}
                onSubmit={submit}
                onCancel={() => {}}
              />
            )}
          </div>
        }
        dimFooter
        onLetter={paused ? undefined : addLetter}
        controls={controls}
      />
      <TabLayer>
        <CutInTabs
          look="guessing"
          players={view.players}
          current={view.turn?.player ?? null}
          tabs={[{ player }]}
        />
      </TabLayer>
    </>
  );
}

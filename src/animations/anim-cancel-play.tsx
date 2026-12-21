import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { inStep } from "../components/idle";
import { LetterPick } from "../components/LetterPick/LetterPick";
import { waitingOf } from "../components/StageFooter/wells";
import { StealPicker } from "../components/StealPicker/StealPicker";
import { TargetPicker } from "../components/TargetPicker/TargetPicker";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { StagePick } from "../components/XRayPick/XRayPick";
import type { HostView, PlayerId, PublicView } from "../engine/types";
import { t } from "../i18n";
import { pickCancel } from "../screens/pickCancel";
import { stealChoice } from "../screens/steal";
import {
  BACKDROP,
  BAND,
  BAND_AT,
  CARD,
  FADE,
  HALVES,
  HAND,
  HAND_AT,
  WORD,
} from "./anim-cancel-play.timing";
import { BACKDROP_IN, HAND_SLIDE } from "./anim-card-play.timing";
import {
  APART,
  boardParts,
  closeBoard,
  overStage,
  partsNow,
  wordIn,
  type BoardParts,
} from "./attack-board";
import {
  cardFlight,
  cardInWell,
  curve,
  ease,
  flightBox,
  GLIDE,
  handWell,
  home,
  moveHand,
  partsRoot,
  place,
  placesChange,
  reducedMotion,
  sizeName,
  timeline,
  toLayer,
  type Box,
} from "./motion";

const { io, inn } = ease;

interface Scene {
  before: PublicView;
  after: PublicView;
  /** Where the card is back in the turn player's hand. */
  index: number;
}

/** The pick of a played card that is open. */
const pickOf = ({ phase }: PublicView) =>
  phase.kind === "choosingPosition" ||
  phase.kind === "choosingLetter" ||
  phase.kind === "choosingTarget" ||
  phase.kind === "choosingSteal"
    ? phase
    : null;

const handOf = (view: PublicView, id: PlayerId | undefined) =>
  view.players.find((p) => p.id === id)?.hand ?? [];

/** What opens over the stage sits under the scene's layer. */
const covered = (view: PublicView) =>
  view.cardDetails !== null ||
  view.pauseReasons.some((reason) => reason === "menu" || reason === "peek");

/**
 * The scene, if this change was a Cancelar. An undo has no event, so it is
 * told by what it did: the pick closed, and its card is back with the turn
 * player.
 */
function sceneOf(before: PublicView, after: PublicView): Scene | null {
  const play = pickOf(before)?.play;
  if (!play || pickOf(after) || after.events.length > 0) return null;
  if (play.player !== after.turn?.player) return null;
  // A target who leaves during a Card Steal pick also sends the card back.
  if (
    before.players.length !== after.players.length ||
    before.players.some((p, i) => p.id !== after.players[i]!.id)
  )
    return null;
  const indexIn = (view: PublicView) =>
    handOf(view, play.player).findIndex(
      (c) => !c.faceDown && c.card === play.card,
    );
  const index = indexIn(after);
  return index >= 0 &&
    indexIn(before) < 0 &&
    !covered(after) &&
    !reducedMotion()
    ? { before, after, index }
    : null;
}

/** What the scene stands on: it stops when any of this changes. */
const ground = (view: PublicView) =>
  JSON.stringify([
    view.events,
    view.phase,
    view.turn?.player,
    handOf(view, view.turn?.player),
    view.tiles,
    covered(view),
  ]);

/**
 * Cancelar: the card flies from its pick back to its place in the hand, while
 * the pick fades or its attack board opens onto the stage. Not an event's scene: it compares
 * each view with the one before, while rendering, so a scene that has to stop
 * is gone before another one measures the stage.
 */
export function CancelPlay({ view }: { view: PublicView }) {
  const [{ last, scene, plays }, setState] = useState<{
    last: PublicView;
    scene: Scene | null;
    /** Scenes so far: each one mounts anew. */
    plays: number;
  }>({ last: view, scene: null, plays: 0 });
  if (last !== view) {
    const started = sceneOf(last, view);
    setState({
      last: view,
      scene:
        started ??
        (scene && ground(scene.after) === ground(view) ? scene : null),
      plays: started ? plays + 1 : plays,
    });
  }
  const onDone = useCallback(
    () => setState((state) => ({ ...state, scene: null })),
    [],
  );
  return scene && <CancelScene key={plays} {...scene} onDone={onDone} />;
}

function CancelScene({
  before,
  after,
  index,
  onDone,
}: Scene & { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const player = after.players.find((p) => p.id === after.turn?.player);

  // Read while rendering: the flight up's cleanup clears it in this commit.
  const [flight] = useState(cardFlight);
  const onBoard =
    before.phase.kind === "choosingTarget" ||
    before.phase.kind === "choosingSteal";

  useLayoutEffect(() => {
    const layer = root.current;
    const flying = card.current;
    const main = partsRoot(layer);
    const picked = layer?.querySelector<HTMLElement>(
      '[data-part="picker-card"], [data-part="pick-card"]',
    );
    const hand = {
      index,
      change: "in",
      held: player?.hand.length ?? 0,
      waiting: waitingOf(player),
    } as const;
    const landing = main && handWell(main, index, hand.waiting);
    const held = landing?.firstElementChild;
    if (!layer || !flying || !main || !picked || !landing || !held) {
      onDone();
      return;
    }
    const { play, after: later, stop } = timeline();
    const length = onBoard ? WORD : CARD;
    const hide = (el: Element | null) =>
      play(el, [{ opacity: 0 }, { opacity: 0 }], 0, length);

    // How far a move of the flight up, `seconds` long, had got
    const reached = (seconds: number) =>
      flight ? curve.io(Math.min(flight.elapsed / seconds, 1)) : 1;
    const backdrop = [{ opacity: reached(BACKDROP_IN) }, { opacity: 0 }];

    // The copy's board, taken to where its opening had got to
    const well = cardInWell(landing, layer);
    const stageWord = wordIn(main);
    const board = onBoard ? boardParts(picked) : null;
    const opening = timeline();
    if (board && flight && stageWord) {
      closeBoard(opening.play, board, layer, {
        card: well,
        word: toLayer(stageWord, layer),
      });
      for (const move of board.board.getAnimations({ subtree: true }))
        // The idle loops keep their own time.
        if (!(move instanceof CSSAnimation))
          move.currentTime = flight.elapsed * 1000;
    }
    const values = board && partsNow(board);
    const rest = home(picked, layer);
    opening.stop();

    // The card, from the pick's size and tilt to the hand's
    const box = home(flying, layer);
    const { scale, rotate } = values?.get(picked) ?? {};
    const from = board
      ? scaled(rest, Number(scale) || 1)
      : flight
        ? flightBox(well, rest, flight.elapsed)
        : rest;
    const to = toLayer(held, layer);
    play(
      flying,
      [
        place(
          box,
          from.x,
          from.y,
          from.w / 186,
          // Degrees, or none
          parseFloat(String(rotate)) || 0,
        ),
        place(box, to.x, to.y, to.w / 186),
      ],
      0,
      CARD,
      io,
    );
    play(
      flying.querySelector('[data-part="card-ring"]'),
      backdrop,
      0,
      onBoard ? FADE : BACKDROP,
      onBoard ? inn : io,
    );
    hide(picked);
    // Opacity, not visibility, here and for the word: both can still be used.
    hide(held);

    // The others wait where they were, or where their move there had got to,
    // then make room. A new place is open as the card lands.
    const opens = placesChange(hand);
    sizeName(play, flying, hand, 0, CARD, io);
    moveHand(
      play,
      main,
      layer,
      hand,
      opens ? CARD - GLIDE : HAND_AT,
      opens ? GLIDE : HAND,
      reached(HAND_SLIDE),
    );

    if (board && values && stageWord)
      openBoard(play, hide, stageWord, layer, board, values);
    // As one group over the same word and alphabet, so they never dip
    else play(copy.current, backdrop, 0, BACKDROP, io);

    later(length, onDone);
    return stop;
  }, [player, index, onBoard, flight, onDone]);

  return (
    <div
      ref={root}
      data-part="cancel-play"
      data-playing
      className="absolute inset-0"
    >
      <div
        ref={copy}
        inert
        className={
          onBoard ? undefined : "absolute -inset-x-(--bleed) inset-y-0"
        }
      >
        <PickCopy view={before} />
      </div>
      <div ref={card} data-part="flying-card" className="absolute top-0 left-0">
        {/* It turns as its pick's does, whole or only its face, inside what flies and is measured. */}
        <div
          ref={onBoard ? undefined : inStep}
          className={
            onBoard ? "relative" : "idle-shown relative [--idle-depth:840px]"
          }
        >
          <div
            data-part="card-ring"
            className={`absolute inset-0 ${onBoard ? "rounded-[44px] shadow-glow-attack" : "rounded-[24px] ring-4 ring-gold-260"}`}
          />
          {player && (
            <Card
              card={player.hand[index]!}
              idle={onBoard ? "shown" : undefined}
              className={onBoard ? "[zoom:2]" : "[zoom:1.05]"}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** `box` at `s` times its size, around its centre. */
const scaled = ({ x, y, w, h }: Box, s: number): Box => ({
  x: x + (w - w * s) / 2,
  y: y + (h - h * s) / 2,
  w: w * s,
  h: h * s,
});

/**
 * The board opens, as a duel ends in anim-attack-defend, and the band's word
 * becomes the stage's. Every part starts from its value in `values`.
 */
function openBoard(
  play: ReturnType<typeof timeline>["play"],
  hide: (el: Element | null) => void,
  stageWord: HTMLElement,
  layer: HTMLElement,
  parts: BoardParts,
  values: ReturnType<typeof partsNow>,
) {
  const bandWord = wordIn(parts.bandWord);
  if (!bandWord) return;
  parts.board.style.background = "none";
  const go = (
    el: Element | undefined,
    to: Keyframe,
    at: number,
    duration: number,
    easing: string,
  ) => {
    const from = el && values.get(el);
    play(el, [{ ...from }, { ...from, ...to }], at, duration, easing);
  };
  // Measured before the first move
  const risen = overStage(toLayer(bandWord, layer), toLayer(stageWord, layer));
  for (const part of ["attackHalf", "playersHalf", "diagonal"] as const)
    go(parts[part], APART[part], 0, HALVES, io);
  for (const part of [
    parts.headline,
    parts.who,
    parts.caption,
    ...parts.rows,
    ...parts.extras,
  ])
    go(part, { opacity: 0 }, 0, FADE, inn);
  go(parts.band, { opacity: 0 }, BAND_AT, BAND, io);
  // The stage's word waits for the band's
  go(parts.bandWord, risen, 0, WORD, io);
  // Its slot, so a word guess opened at once waits too
  hide(stageWord.parentElement);
}

const noop = () => {};

/** The pick as its screen drew it, with its turn time stopped. */
function PickCopy({ view }: { view: PublicView }) {
  const [now] = useState(Date.now);
  // Only the single screen's view has them.
  const targets = "targets" in view ? (view as HostView).targets : undefined;
  const acts =
    targets && !view.pauseReasons.includes("manual") ? noop : undefined;
  const { window } = pickCancel(view, now);
  const onCancel = targets && window ? noop : acts;
  const cancel = { window, onCancel };
  const shared = {
    players: view.players,
    tiles: view.tiles,
    prizePosition: view.prizePosition,
    turnTimer: targets && view.turnTimer,
    now,
    onPick: acts,
    onCancel,
    cancelWindow: window,
  };
  const pick = pickOf(view);
  const steal = stealChoice(view);
  if (steal)
    return (
      <StealPicker
        {...shared}
        thief={steal.thief}
        target={steal.target}
        pickable={targets && steal.pickable}
      />
    );
  if (pick?.kind === "choosingTarget")
    return (
      <TargetPicker
        {...shared}
        card={pick.play.card}
        chooser={pick.play.player}
        nextPlayer={view.nextPlayer}
        pickable={targets}
      />
    );
  const dimmed = targets && !acts;
  if (pick?.kind === "choosingPosition")
    return (
      <StagePick
        card={pick.play.card}
        question={t("ui-x-ray-pick.question")}
        playerName={
          view.players.find((p) => p.id === pick.play.player)?.name ?? ""
        }
        turnTimer={view.turnTimer}
        now={now}
        cancel={cancel}
        word={
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
            onPick={acts}
            dimmed={dimmed}
          />
        }
      />
    );
  return (
    <LetterPick
      view={view}
      now={now}
      cancel={cancel}
      pick={targets && (acts ? "open" : "paused")}
      onLetter={acts}
      dimmed={dimmed}
    />
  );
}

/** Only for the registry's eager import: no event plays it. */
export default function NoEvent() {
  return null;
}

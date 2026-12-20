import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { StealPicker } from "../components/StealPicker/StealPicker";
import { wellOf } from "../components/StageFooter/wells";
import { TargetPicker } from "../components/TargetPicker/TargetPicker";
import type { HostView, PlayerId, PublicView } from "../engine/types";
import { t } from "../i18n";
import { stealChoice } from "../screens/steal";
import {
  BAND,
  BAND_AT,
  CARD,
  FADE,
  HALVES,
  HAND,
  HAND_AT,
  WORD,
} from "./anim-cancel-play.timing";
import {
  ease,
  home,
  partsRoot,
  place,
  reducedMotion,
  timeline,
  toLayer,
} from "./motion";

const { io, inn } = ease;

interface Scene {
  before: PublicView;
  after: PublicView;
  /** Where the card is back in the turn player's hand. */
  index: number;
}

/** The attack pick that is open. */
const pickOf = ({ phase }: PublicView) =>
  phase.kind === "choosingTarget" || phase.kind === "choosingSteal"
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
 * Cancelar: the card flies from its pick back to its place in the hand, and
 * the attack board opens onto the stage. Not an event's scene: it compares
 * each view with the one before, while rendering, so a scene that has to stop
 * is gone before another one measures the stage.
 */
export function CancelPlay({ view }: { view: PublicView }) {
  const [{ last, scene }, setState] = useState<{
    last: PublicView;
    scene: Scene | null;
  }>({ last: view, scene: null });
  if (last !== view)
    setState({
      last: view,
      scene:
        sceneOf(last, view) ??
        (scene && ground(scene.after) === ground(view) ? scene : null),
    });
  const onDone = useCallback(
    () => setState((state) => ({ ...state, scene: null })),
    [],
  );
  return scene && <CancelScene {...scene} onDone={onDone} />;
}

function CancelScene({
  before,
  after,
  index,
  onDone,
}: Scene & { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const player = after.players.find((p) => p.id === after.turn?.player);

  useLayoutEffect(() => {
    const layer = root.current;
    const flying = card.current;
    const main = partsRoot(layer);
    // The stage comes first in the document, before this scene's copy.
    const group = (parent: Element | null | undefined, label: string) =>
      parent?.querySelector<HTMLElement>(
        `[role="group"][aria-label="${label}"]`,
      );
    const region = layer?.querySelector<HTMLElement>('[role="region"]');
    const picked = region?.querySelector<HTMLElement>(
      '[data-part="picker-card"]',
    );
    const bandBoard = group(region, t("ui-word.board"));
    const board = group(main, t("ui-word.board"));
    const wells = group(main, t("ui-stage-footer.hand"))?.children;
    const wellAt = (i: number) =>
      wells?.[wellOf(i, player?.waitingDouble ?? null)];
    const cardIn = (well: Element | undefined) =>
      well?.firstElementChild as HTMLElement | null | undefined;
    const held = cardIn(wellAt(index));
    if (
      !layer ||
      !flying ||
      !region ||
      !picked ||
      !bandBoard ||
      !board ||
      !held
    ) {
      onDone();
      return;
    }
    const { play, after: later, stop } = timeline();
    const hide = (el: Element | null) =>
      play(el, [{ opacity: 0 }, { opacity: 0 }], 0, WORD);

    // The card, from the pick's size and tilt to the hand's
    const box = home(flying, layer);
    const from = home(picked, layer);
    const to = toLayer(held, layer);
    play(
      flying,
      [
        place(box, from.x, from.y, from.w / 186, -4),
        place(box, to.x, to.y, to.w / 186),
      ],
      0,
      CARD,
      io,
    );
    play(
      flying.firstElementChild,
      [{ opacity: 1 }, { opacity: 0 }],
      0,
      FADE,
      inn,
    );
    hide(picked);
    // Opacity, not visibility, here and for the word: both can still be used.
    hide(held);

    // The cards to its right wait in their old wells, then make room
    for (let i = index + 1; i < (player?.hand.length ?? 0); i++) {
      const well = wellAt(i);
      const old = wellAt(i - 1);
      const moved = cardIn(well);
      if (!well || !old || !moved) continue;
      const k = toLayer(moved, layer).w / moved.offsetWidth;
      const dx = (toLayer(old, layer).x - toLayer(well, layer).x) / k;
      play(
        moved,
        [{ translate: `${dx}px 0px` }, { translate: "0px 0px" }],
        HAND_AT,
        HAND,
        io,
      );
    }

    // The board opens, as a duel ends in anim-attack-defend. A lone keyframe
    // starts from the part's own value.
    region.style.background = "none";
    const [attackHalf, playersHalf, diagonal, ...parts] = region.children;
    const bandWord = parts.find((el) => el.contains(bandBoard));
    const band = bandWord?.previousElementSibling;
    play(
      attackHalf,
      [{ clipPath: "polygon(0px 0px, -260px 0px, -420px 784px, 0px 784px)" }],
      0,
      HALVES,
      io,
    );
    play(
      playersHalf,
      [
        {
          clipPath:
            "polygon(2180px 0px, 1920px 0px, 1920px 784px, 2020px 784px)",
        },
      ],
      0,
      HALVES,
      io,
    );
    play(diagonal, [{ translate: "-1300px 0px" }], 0, HALVES, io);
    for (const part of parts)
      if (part !== band && part !== bandWord && part !== picked)
        play(part, [{ opacity: 0 }], 0, FADE, inn);
    play(band, [{ opacity: 0 }], BAND_AT, BAND, io);

    // The band's word becomes the stage's, which waits for it
    const small = toLayer(bandBoard, layer);
    const big = toLayer(board, layer);
    play(
      bandWord,
      [
        {
          translate: `${big.x + big.w / 2 - small.x - small.w / 2}px ${big.y + big.h / 2 - small.y - small.h / 2}px`,
          scale: String(big.w / small.w),
          opacity: 1,
        },
      ],
      0,
      WORD,
      io,
    );
    // Its slot, so a word guess opened at once waits too
    hide(board.parentElement);

    later(WORD, onDone);
    return stop;
  }, [player, index, onDone]);

  return (
    <div ref={root} data-part="cancel-play" className="absolute inset-0">
      <div inert>
        <PickCopy view={before} />
      </div>
      <div ref={card} data-part="flying-card" className="absolute top-0 left-0">
        <div className="absolute inset-0 rounded-[44px] shadow-glow-attack" />
        {player && <Card card={player.hand[index]!} className="[zoom:2]" />}
      </div>
    </div>
  );
}

const noop = () => {};

/** The pick as its screen drew it, with its turn time stopped. */
function PickCopy({ view }: { view: PublicView }) {
  const [now] = useState(Date.now);
  // Only the single screen's view has them.
  const targets = "targets" in view ? (view as HostView).targets : undefined;
  const acts =
    targets && !view.pauseReasons.includes("manual") ? noop : undefined;
  const shared = {
    players: view.players,
    tiles: view.tiles,
    prizePosition: view.prizePosition,
    turnTimer: targets && view.turnTimer,
    now,
    onPick: acts,
    onCancel: acts,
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
  return (
    pick?.kind === "choosingTarget" && (
      <TargetPicker
        {...shared}
        card={pick.play.card}
        chooser={pick.play.player}
        nextPlayer={view.nextPlayer}
        pickable={targets}
      />
    )
  );
}

/** Only for the registry's eager import: no event plays it. */
export default function NoEvent() {
  return null;
}

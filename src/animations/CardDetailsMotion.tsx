import { useLayoutEffect, useRef, useState } from "react";

import { Card } from "../components/Card/Card";
import { CardDetails } from "../components/CardDetails/CardDetails";
import { cardName } from "../components/CardDetails/cardName";
import { cardDetails } from "../components/CardDetails/variants";
import { waitingOf } from "../components/StageFooter/wells";
import type { PublicCardDetails, PublicView } from "../engine/types";
import { t } from "../i18n";
import { CLOSE, FACE, OPEN } from "./card-details.timing";
import {
  ease,
  handWell,
  home,
  partsRoot,
  reducedMotion,
  timeline,
  toLayer,
  type Box,
} from "./motion";
import { ground } from "./undone-play";

const styles = cardDetails({ layout: "stage" });

/** The band and its shadow, off the bottom of the stage. */
const BAND_AWAY = 430;

interface Scene {
  kind: "open" | "close";
  details: PublicCardDetails;
  /** The view it starts with. */
  view: PublicView;
}

/** What the details look like at one moment. */
interface Pose {
  /** The backdrop's opacity, beside its own. */
  veil: number;
  /** How far down the band is. */
  band: number;
  card: Box;
  tilt: number;
  /** How much of the small card's face covers the big one. */
  face: number;
}

type Eased = readonly [seconds: number, easing: "out" | "io" | "inn"];

interface Move {
  from: Pose;
  to: Pose;
  veil: Eased;
  band: Eased;
  card: Eased;
  faceAt: number;
}

/** The pose with each part this far, from 0 to 1, between the move's two. */
function between(
  { from, to }: Move,
  { veil, band, card, face }: Record<"veil" | "band" | "card" | "face", number>,
): Pose {
  const mix = (a: number, b: number, p: number) => a + (b - a) * p;
  return {
    veil: mix(from.veil, to.veil, veil),
    band: mix(from.band, to.band, band),
    card: {
      x: mix(from.card.x, to.card.x, card),
      y: mix(from.card.y, to.card.y, card),
      w: mix(from.card.w, to.card.w, card),
      h: mix(from.card.h, to.card.h, card),
    },
    tilt: mix(from.tilt, to.tilt, card),
    face: mix(from.face, to.face, face),
  };
}

/** How far an animation is, eased. One that is stopped or missing is at its end. */
const reached = (animation: Animation | undefined) =>
  animation?.effect?.getComputedTiming().progress ?? 1;

/** Puts the big card, at rest in `rest`, over the pose's box. The two cards' shapes differ, so width and height scale apart. */
const over = (rest: Box, { card, tilt }: Pose): Keyframe => ({
  translate: `${card.x + card.w / 2 - rest.x - rest.w / 2}px ${card.y + card.h / 2 - rest.y - rest.h / 2}px`,
  scale: `${card.w / rest.w} ${card.h / rest.h}`,
  rotate: `${tilt}deg`,
});

/** A card's place on the stage. */
interface Place {
  /** The card with all that belongs to it: its glow, badge or red mark. */
  whole: HTMLElement;
  card: HTMLElement;
}

/** Where the open card is on the stage, if it shows there and is still the same card. */
function placeOf(
  main: HTMLElement,
  view: PublicView,
  { at, owner, card }: PublicCardDetails,
): Place | undefined {
  const { phase, lastPlaceCards } = view;
  const current = view.turn?.player;
  const part = (name: string, i = 0) =>
    main.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)[i];
  // The other phases cover the stage.
  const onStage = phase.kind === "turn" || phase.kind === "cutInGuess";

  const find = (): Element | null | undefined => {
    if (lastPlaceCards) {
      const i = lastPlaceCards.findIndex(
        (held) => JSON.stringify(held.at) === JSON.stringify(at),
      );
      // Its name and text stay.
      return part("held-card", i)?.querySelector(
        ":scope > :is(button, [role=group])",
      );
    }
    if (at.kind === "attack") return part("picker-card") ?? part("attack-card");
    const choice = view.pendingCards[0];
    if (at.kind === "pending")
      return choice?.id === at.id ? part("new-card") : null;
    if (at.kind === "waiting")
      return onStage && owner === current
        ? part(at.card ? "waiting-bet" : "waiting-double")
        : null;
    if (choice)
      return choice.player === owner ? part("hand-card", at.index) : null;
    if (phase.kind === "reaction")
      return owner === phase.attack.target
        ? main.querySelector(
            `[data-part="defense-card"][data-index="${at.index}"]`,
          )
        : null;
    if (phase.kind === "afterMiss")
      return owner === phase.player ? part("after-miss-card") : null;
    if (!onStage) return null;
    if (owner !== current)
      return main.querySelector(`[data-hand="${CSS.escape(owner)}"]`)?.children[
        at.index
      ];
    const player = view.players.find((p) => p.id === owner);
    return handWell(main, at.index, waitingOf(player))?.firstElementChild;
  };

  const whole = find();
  const face = whole?.matches("button, [role=group]")
    ? whole
    : whole?.querySelector(":scope > :is(button, [role=group])");
  const label = card.faceDown ? t("i18n-cards.faceDown.label") : cardName(card);
  return whole instanceof HTMLElement &&
    face instanceof HTMLElement &&
    face.getAttribute("aria-label") === label
    ? { whole, card: face }
    : undefined;
}

/** Hides a card on the stage until the result is called. */
function emptied(place: Place | undefined) {
  if (!place) return;
  const { style } = place.whole;
  style.opacity = "0";
  return () => {
    style.opacity = "";
  };
}

/** The scene that starts between a view and the one before, if any. */
function sceneOf(before: PublicView, after: PublicView): Scene | null {
  const [was, now] = [before.cardDetails, after.cardDetails];
  if (now) return was ? null : { kind: "open", details: now, view: after };
  const happened = after.events.some(
    ({ id }) => !before.events.some((event) => event.id === id),
  );
  return was && !happened ? { kind: "close", details: was, view: after } : null;
}

interface State {
  last: PublicView;
  scene: Scene | null;
  /** Another card opened during the opening: it shows at rest. */
  swapped: boolean;
  /** Scenes so far. */
  plays: number;
}

function next(state: State, view: PublicView): State {
  const { last, scene, plays } = state;
  const still =
    reducedMotion() ||
    view.pauseReasons.some((reason) => reason === "menu" || reason === "peek");
  if (still) return { ...state, last: view, scene: null };
  const started = sceneOf(last, view);
  if (started)
    return { last: view, scene: started, swapped: false, plays: plays + 1 };
  if (scene?.kind === "open" && view.cardDetails)
    return {
      ...state,
      last: view,
      swapped:
        state.swapped ||
        JSON.stringify(view.cardDetails) !== JSON.stringify(scene.details),
    };
  const stands =
    scene?.kind === "close" &&
    !view.cardDetails &&
    ground(scene.view) === ground(view);
  return { ...state, last: view, scene: stands ? scene : null };
}

/**
 * The card details open and close: the card flies from its place on the stage to
 * the big card's place and back, and its place stays empty meanwhile. The
 * closing draws a copy, so the real details are gone at once and the game goes on.
 */
export function CardDetailsMotion({ view }: { view: PublicView }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>({
    last: view,
    scene: null,
    swapped: false,
    plays: 0,
  });
  // Compared while rendering, so the new view never shows first.
  if (state.last !== view) setState(next(state, view));
  const { scene, swapped, plays } = state;

  /** Where a scene that is cut stops, for the next one to start there. At rest when null. */
  const cutAt = useRef<Pose>(null);
  const flight = useRef<ReturnType<typeof timeline>>(null);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const flying = layer?.querySelector<HTMLElement>(
      '[data-part="flying-details"]',
    );
    if (!scene) cutAt.current = null;
    if (!scene || !layer || !main || !flying) return;
    const parts = (name: string) =>
      main.querySelectorAll(`[data-part="details-${name}"]`);

    // Measured before the first move
    const box = toLayer(flying, layer);
    const place = placeOf(main, scene.view, scene.details);
    const rest: Pose = { veil: 1, band: 0, card: box, tilt: 0, face: 0 };
    const away: Pose = {
      veil: 0,
      band: BAND_AWAY,
      ...(place
        ? {
            card: home(place.card, layer),
            tilt: parseFloat(getComputedStyle(place.whole).rotate) || 0,
            face: 1,
          }
        : {
            card: { ...box, y: layer.offsetHeight + 50 },
            tilt: 0,
            face: 0,
          }),
    };
    const move: Move =
      scene.kind === "open"
        ? { ...OPEN, card: place ? OPEN.card : OPEN.rise, from: away, to: rest }
        : {
            ...CLOSE,
            card: place ? CLOSE.card : CLOSE.drop,
            from: cutAt.current ?? rest,
            to: away,
          };

    // A copy of the small card, so a face-down one stays masked.
    const holder = flying.querySelector('[data-part="small-face"]')!;
    if (place) {
      const face = place.card.cloneNode(true) as HTMLElement;
      const { offsetWidth: w, offsetHeight: h } = place.card;
      Object.assign(face.style, {
        position: "absolute",
        inset: "0 auto auto 0",
        zoom: "1",
        width: `${w}px`,
        transformOrigin: "0 0",
        scale: `${box.w / w} ${box.h / h}`,
      });
      holder.replaceChildren(face);
    }

    const { from, to, veil, band, card, faceAt } = move;
    const eased = ([seconds, easing]: Eased) =>
      [0, seconds, ease[easing]] as const;
    const around = timeline();
    const fade = [{ opacity: from.veil }, { opacity: to.veil }];
    around.play(parts("close")[0], fade, ...eased(veil));
    const veilMove = around.play(parts("veil")[0], fade, ...eased(veil));
    const bandMove = around.play(
      parts("band")[0],
      [{ translate: `0 ${from.band}px` }, { translate: `0 ${to.band}px` }],
      ...eased(band),
    );
    const cardMoves = timeline();
    flight.current = cardMoves;
    cardMoves.play(parts("card")[0], [{ opacity: 0 }, { opacity: 0 }], 0, 0);
    const cardMove = cardMoves.play(
      flying,
      [over(box, from), over(box, to)],
      ...eased(card),
    );
    const faceMove = cardMoves.play(
      holder,
      [{ opacity: from.face }, { opacity: to.face }],
      faceAt,
      FACE,
    );
    around.after(Math.max(veil[0], band[0], card[0]), () =>
      setState((state) => ({ ...state, scene: null })),
    );
    return () => {
      cutAt.current = between(move, {
        veil: reached(veilMove),
        band: reached(bandMove),
        card: reached(cardMove),
        face: reached(faceMove),
      });
      around.stop();
      cardMoves.stop();
      holder.replaceChildren();
    };
  }, [scene]);

  // The other card is at rest, while the band and the backdrop carry on.
  useLayoutEffect(() => {
    if (swapped) flight.current?.stop();
  }, [swapped]);

  // The card's place is empty until it is back. After every commit, and after
  // the effect above has copied the card.
  const gone =
    view.cardDetails ?? (scene?.kind === "close" ? scene.details : null);
  useLayoutEffect(() => {
    const main = partsRoot(root.current);
    if (main && gone) return emptied(placeOf(main, view, gone));
  });

  const { owner, card } = scene?.details ?? {};
  return (
    <div ref={root} className="absolute inset-0">
      {scene && card && (
        <div key={plays} data-part="details-motion" inert>
          {scene.kind !== "open" && (
            <div className="absolute -inset-x-(--bleed) inset-y-0">
              <CardDetails
                card={card}
                owner={
                  scene.view.players.find((p) => p.id === owner)?.name ?? owner!
                }
                // Drawn only: the single screen's X fades too.
                onClose={
                  view.settings.screenMode === "single" ? noop : undefined
                }
              />
            </div>
          )}
          {!swapped && (
            <div
              data-part="flying-details"
              className={`${styles.cardSlot()} z-1`}
            >
              <Card
                card={card.faceDown ? card : { ...card, roundsLeft: null }}
                size="detail"
                className={styles.card()}
              />
              <div data-part="small-face" className="absolute inset-0" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const noop = () => {};

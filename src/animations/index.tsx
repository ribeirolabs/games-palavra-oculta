import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type RefObject,
} from "react";
import type { GameEvent, PublicGameEvent, PublicView } from "../engine/types";
import { activePlayer } from "../engine/view";
import { useFit } from "../hooks/useFit";
import { t } from "../i18n";
import { CancelPlay } from "./anim-cancel-play";
import { ShopNoticeExit } from "./anim-shop-skip";
import { viewBefore } from "./anim-shop-skip.timing";
import { CardDetailsMotion } from "./CardDetailsMotion";
import { partsRoot } from "./motion";
import { StolenCardKept } from "./StolenCardKept";
import { SelfPlay } from "./SelfPlay";
import { UndoPlay } from "./UndoPlay";
import { WordValue } from "./WordValue";

/** Each `anim-*.tsx` default-exports one component with these props. */
export interface AnimationProps {
  event: PublicGameEvent;
  view: PublicView;
  /** The view before the action, for what must not change until the scene shows it. */
  before?: PublicView | null;
  /** Called when the animation finishes, to play the next event. */
  onDone: () => void;
  /** The attack board's opening takes its parts to their places at once, without `onDone`: the next view replaces it. */
  finishing?: boolean;
  /** The action was a guess typed on the word, which had already hidden the points on its tiles. */
  typed?: boolean;
}

type AnimationFiles = Partial<Record<string, ComponentType<AnimationProps>>>;

/** The file that plays each event kind. */
const fileFor: Record<GameEvent["kind"] | "cardStolen", string> = {
  letterRevealed: "anim-letter",
  letterMissed: "anim-letter",
  cardEarned: "anim-earn-card",
  /** `cardEarned` from a Card Steal. */
  cardStolen: "anim-steal",
  attackHit: "anim-attack-defend",
  attackDefended: "anim-attack-defend",
  attackRedirected: "anim-attack-redirect",
  defensesRevealed: "anim-defense-reveal",
  roundEnded: "anim-round-end",
  podium: "anim-podium",
  cardPlayed: "anim-card-play",
  letterBanned: "anim-ban-letter",
  lettersRemoved: "anim-remove-letters",
  doublePlayed: "anim-played-card",
  doubleEnded: "anim-played-card",
  allOrNothingPlayed: "anim-played-card",
  allOrNothingEnded: "anim-played-card",
  shopBought: "anim-shop",
  shopSkipped: "anim-shop-skip",
  shopContinued: "anim-shop-skip",
  lastPlaceShown: "anim-last-place",
  lastPlaceClosed: "anim-last-place",
  incomingCardResolved: "anim-discard",
};

/**
 * The state already holds cards whose reveal is still to come, so the hands
 * would give them away. Hides them, leaving their places empty: in the footer
 * until their own animation starts and takes over, in a player's panel until it
 * ends, since it only flies to the name. Bought cards are left to anim-shop.
 */
function useHiddenCards(
  marker: RefObject<HTMLElement | null>,
  view: PublicView,
  playing: number | undefined,
) {
  useLayoutEffect(() => {
    const parts = partsRoot(marker.current);
    if (playing === undefined || !parts) return;
    const hidden: HTMLElement[] = [];
    // Earned cards are appended, so the waiting ones are the last in the hand.
    const hide = (cards: (Element | null)[], waiting: number) => {
      if (waiting === 0) return;
      for (const card of cards.slice(-waiting))
        if (card instanceof HTMLElement) hidden.push(card);
    };
    const waiting = (player: string | undefined, from: number) =>
      view.events.filter(
        (event) =>
          event.kind === "cardEarned" &&
          event.id >= from &&
          event.player === player &&
          event.source !== "shop" &&
          !event.waits,
      ).length;

    for (const hand of parts.querySelectorAll<HTMLElement>("[data-hand]"))
      hide(
        [...hand.querySelectorAll(":scope > :not([aria-hidden])")],
        waiting(hand.dataset.hand, playing),
      );
    const footer = [...parts.querySelectorAll('[role="group"]')].find(
      (el) => el.getAttribute("aria-label") === t("ui-stage-footer.hand"),
    );
    hide(
      [...(footer?.children ?? [])]
        .map((well) => well.firstElementChild)
        // A waiting card isn't in the hand, and its well may be the last.
        .filter(
          (el) =>
            el &&
            !el.matches(
              '[data-part="waiting-double"], [data-part="waiting-bet"]',
            ),
        ),
      waiting(activePlayer(view), playing + 1),
    );

    for (const card of hidden) card.style.visibility = "hidden";
    return () => {
      for (const card of hidden) card.style.visibility = "";
    };
  }, [marker, view, playing]);
}

/** The round's results are already up: hides them until their own scene starts. */
function useHiddenResults(
  marker: RefObject<HTMLElement | null>,
  view: PublicView,
  playing: number | undefined,
) {
  useLayoutEffect(() => {
    if (
      playing === undefined ||
      !view.events.some((e) => e.kind === "roundEnded" && e.id > playing)
    )
      return;
    const results = partsRoot(marker.current)?.querySelector<HTMLElement>(
      '[data-part="round-end"]',
    );
    if (!results) return;
    results.style.visibility = "hidden";
    return () => {
      results.style.visibility = "";
    };
  }, [marker, view, playing]);
}

/**
 * Plays the events of the last action, one at a time, in order. Events seen
 * on mount don't play, and an empty list (after an undo) resets the ids seen,
 * because ids restart from the restored `nextId`.
 */
export function AnimationQueue({
  view,
  files,
  finishing,
  typed,
  onIdle,
}: Pick<AnimationProps, "view" | "finishing" | "typed"> & {
  files: AnimationFiles;
  /** Called with `view.events` whenever nothing is left to play. */
  onIdle?: (events: PublicView["events"]) => void;
}) {
  const [lastId, setLastId] = useState(() =>
    Math.max(0, ...view.events.map((event) => event.id)),
  );
  if (view.events.length === 0 && lastId !== 0) setLastId(0);

  const [views, setViews] = useState<{
    view: PublicView;
    before: PublicView | null;
  }>({ view, before: null });
  if (views.view !== view)
    setViews({ view, before: viewBefore(views.view, views.before, view) });

  const event = view.events.find(
    (event) =>
      event.id > lastId &&
      files[
        fileFor[
          event.kind === "cardEarned" && event.source === "steal"
            ? "cardStolen"
            : event.kind
        ]
      ],
  );
  const id = event?.id;
  // Stable per event, so an animation's effects don't restart on re-render
  const onDone = useCallback(() => {
    if (id !== undefined) setLastId(id);
  }, [id]);
  const marker = useRef<HTMLSpanElement>(null);
  useHiddenCards(marker, view, id);
  useHiddenResults(marker, view, id);
  const idle = !event;
  useLayoutEffect(() => {
    if (idle) onIdle?.(view.events);
  }, [idle, view.events, onIdle]);
  if (!event) return null;
  const Animation =
    files[
      fileFor[
        event.kind === "cardEarned" && event.source === "steal"
          ? "cardStolen"
          : event.kind
      ]
    ]!;
  return (
    <>
      <span ref={marker} data-playing hidden />
      <StolenCardKept playing={event.id} view={view} before={views.before} />
      <Animation
        key={event.id}
        event={event}
        view={view}
        before={views.before}
        onDone={onDone}
        finishing={finishing}
        typed={typed}
      />
    </>
  );
}

const modules = import.meta.glob<ComponentType<AnimationProps>>(
  ["./anim-*.tsx", "!./*.stories.tsx"],
  { eager: true, import: "default" },
);

// './anim-letter.tsx' becomes 'anim-letter'
const files: AnimationFiles = Object.fromEntries(
  Object.entries(modules).map(([path, file]) => [
    path.slice("./".length, -".tsx".length),
    file,
  ]),
);

/**
 * A click-through box holding a 1920-wide canvas, zoomed, centred and as
 * tall as `Stage`'s, so animations line up with the stage under them. Copies
 * reach a wider stage's sides with `-inset-x-(--bleed)`. Above the TV's card
 * details (z-20).
 */
export function AnimationLayer({ children }: { children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);

  useFit(box, canvas, 1920, 1080, "height");
  // Scenes measure the layer in their first layout effect, which runs before
  // this one's fit: mount them once the layer has its height and `--bleed`.
  const [fitted, setFitted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- measure-then-render, as in React's useLayoutEffect tooltip example: one extra render before the first paint
  useLayoutEffect(() => setFitted(true), []);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden"
    >
      <div ref={canvas} className="relative h-[1080px] w-[1920px] shrink-0">
        {fitted && children}
      </div>
    </div>
  );
}

export function Animations({
  view,
  finishing,
  typed,
  onIdle,
}: Pick<AnimationProps, "view" | "typed"> & {
  /** From `useOpeningFinish`. */
  finishing?: boolean;
  /** Called with `view.events` whenever no scene is left to play: `useTurnSlide`'s `idle`. */
  onIdle?: (events: PublicView["events"]) => void;
}) {
  return (
    <AnimationLayer>
      {/* First of all: it says where a card played from its details starts. */}
      <CardDetailsMotion view={view} finishing={finishing} />
      {/* Before the scenes: they measure the line with the number it puts back. */}
      <WordValue view={view} />
      <AnimationQueue
        view={view}
        files={files}
        finishing={finishing}
        typed={typed}
        onIdle={onIdle}
      />
      <CancelPlay view={view} />
      <UndoPlay view={view} />
      <SelfPlay view={view} />
      <ShopNoticeExit view={view} />
    </AnimationLayer>
  );
}

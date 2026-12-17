import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type { GameEvent, PublicGameEvent, PublicView } from "../engine/types";

/** Each `anim-*.tsx` default-exports one component with these props. */
export interface AnimationProps {
  event: PublicGameEvent;
  view: PublicView;
  /** Called when the animation finishes, to play the next event. */
  onDone: () => void;
}

type AnimationFiles = Partial<Record<string, ComponentType<AnimationProps>>>;

/** The file that plays each event kind. */
const fileFor: Record<GameEvent["kind"], string> = {
  letterRevealed: "anim-letter",
  letterMissed: "anim-letter",
  cardEarned: "anim-earn-card",
  attackHit: "anim-attack-defend",
  attackDefended: "anim-attack-defend",
  attackRedirected: "anim-attack-redirect",
  roundEnded: "anim-round-end",
  podium: "anim-podium",
  shopBought: "anim-shop",
  shopSkipped: "anim-shop",
};

/**
 * Plays the events of the last action, one at a time, in order. Events seen
 * on mount don't play, and an empty list (after an undo) resets the ids seen,
 * because ids restart from the restored `nextId`.
 */
export function AnimationQueue({
  view,
  files,
}: {
  view: PublicView;
  files: AnimationFiles;
}) {
  const [lastId, setLastId] = useState(() =>
    Math.max(0, ...view.events.map((event) => event.id)),
  );
  if (view.events.length === 0 && lastId !== 0) setLastId(0);

  const event = view.events.find(
    (event) => event.id > lastId && files[fileFor[event.kind]],
  );
  const id = event?.id;
  // Stable per event, so an animation's effects don't restart on re-render
  const onDone = useCallback(() => {
    if (id !== undefined) setLastId(id);
  }, [id]);
  if (!event) return null;
  const Animation = files[fileFor[event.kind]]!;
  return <Animation key={event.id} event={event} view={view} onDone={onDone} />;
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
 * A click-through box holding a 1920×1080 canvas, zoomed and centred like
 * `Stage`'s, so animations line up with the stage under them.
 */
export function AnimationLayer({ children }: { children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);

  // ponytail: copies the fit in components/Stage/Stage.tsx, guarded by the
  // Layer stories' play; share a hook once a task owns both files.
  useLayoutEffect(() => {
    const area = box.current;
    const el = canvas.current;
    if (!area || !el) return;
    const fit = () => {
      el.style.zoom = String(
        Math.min(area.clientWidth / 1920, area.clientHeight / 1080),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
    >
      <div ref={canvas} className="relative h-[1080px] w-[1920px] shrink-0">
        {children}
      </div>
    </div>
  );
}

export function Animations({ view }: { view: PublicView }) {
  return (
    <AnimationLayer>
      <AnimationQueue view={view} files={files} />
    </AnimationLayer>
  );
}

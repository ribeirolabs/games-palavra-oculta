import { reduce } from "../engine/reduce";
import { releaseTurnTimer, startTimer } from "../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
  PlayerId,
  ScreenMode,
} from "../engine/types";
import { makePlayer, makeRound, makeState, sampleSettings } from ".";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** How the pick opened. */
export type StealPath =
  | "take"
  | "letThrough"
  | "reversed"
  | "deflected"
  | "playerLeft"
  /** A face-down Shield in the place of Davi's Curse. Built by hand: an attack reveals every defense. */
  | "faceDown";

const attack = (target: PlayerId): ActionInput[] => [
  { type: "playCard", player: "nina", card: "card-steal" },
  { type: "chooseTarget", target },
];

/** The actions that reach the pick by each path. */
const steps: Record<StealPath, ActionInput[]> = {
  take: attack("davi"),
  letThrough: [...attack("bia"), { type: "letAttackThrough" }],
  reversed: [...attack("rui"), { type: "playDefense", card: "reverse" }],
  deflected: [
    ...attack("leo"),
    { type: "playDefense", card: "deflect" },
    { type: "chooseRedirectTarget", target: "davi" },
  ],
  playerLeft: [...attack("davi"), { type: "playerLeaves", player: "rui" }],
  faceDown: attack("davi"),
};

export interface StealSetup {
  path: StealPath;
  /** Pauses added once the pick is open. */
  pause?: PauseReason;
  longNames?: boolean;
  /** Applied last. */
  after?: Partial<GameState>;
}

/**
 * A Card Steal pick with 38 s left, played through `reduce`. In turn order:
 * Nina (to play), Davi, Bia, Leo, Rui.
 */
export function stealing(
  { path, pause, longNames = false, after }: StealSetup,
  screenMode: ScreenMode,
  now: number,
): GameState {
  const name = (short: string) =>
    longNames ? "Maria Eduarda Albuquerque" : short;
  const start = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode },
      players: [
        makePlayer("nina", {
          name: name("Nina"),
          score: 8,
          hand: [
            up("card-steal"),
            up("x-ray"),
            ...(path === "letThrough" ? [down("shield")] : []),
            // With one card to take, the steal opens no pick.
            ...(path === "reversed" ? [up("double")] : []),
          ],
        }),
        makePlayer("davi", {
          name: name("Davi"),
          score: 4,
          hand: [up("block"), up("x-ray"), up("curse")],
        }),
        makePlayer("bia", {
          name: "Bia",
          score: 6,
          hand: [up("double"), down("shield")],
        }),
        makePlayer("leo", {
          name: "Leo",
          score: 2,
          hand: [up("extra-life"), down("deflect")],
        }),
        makePlayer("rui", {
          name: "Rui",
          score: 3,
          hand: [up("curse"), down("reverse")],
        }),
      ],
      round: makeRound({
        revealed: [0, 1, 2, 4, 5, 9, 12],
        called: ["P", "A", "O", "D", "E"],
        startingPlayer: "nina",
      }),
      turn: { player: "nina" },
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 22_000,
  );
  const played = steps[path].reduce<GameState>(
    (state, action) => reduce(state, { ...action, now, seed: 1 }),
    start,
  );
  // As if the attack's scene had ended: the turn timer no longer waits for it.
  const open = releaseTurnTimer(played, now);
  const shown =
    path === "faceDown"
      ? {
          ...open,
          players: open.players.map((p) =>
            p.id === "davi"
              ? { ...p, hand: [...p.hand.slice(0, 2), down("shield")] }
              : p,
          ),
        }
      : open;
  const paused = pause
    ? {
        ...reduce(shown, {
          type: "setPause",
          reason: pause,
          paused: true,
          now,
          seed: 1,
        }),
        // As useGame keeps it.
        lastAction: shown.lastAction,
      }
    : shown;
  return { ...paused, ...after };
}

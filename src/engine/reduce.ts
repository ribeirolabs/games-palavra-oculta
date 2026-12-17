import type { Action, ActionHandlers, GameState, PauseReason } from "./types";

/** rules.md, Turns: what the host's pause, the menu and the peek refuse. */
const playerActions: ReadonlySet<Action["type"]> = new Set([
  "callLetter",
  "guessWord",
  "judgeGuess",
  "playCard",
  "chooseTarget",
  "choosePosition",
  "chooseLetter",
  "chooseSteal",
  "chooseRedirectTarget",
  "playDefense",
  "letAttackThrough",
  "declineAfterMiss",
  "resolveIncomingCard",
  "shopChoose",
  "shopBuy",
  "shopSkip",
] satisfies Action["type"][]);

/** Exported so screens lock player controls under the same reasons (ui-admin-turn-controls). */
export const heldByHost: readonly PauseReason[] = ["manual", "menu", "peek"];

type HandlerModules = Record<string, { default: ActionHandlers }>;

/** Merges the files' maps. Two files handling one action type is a bug. */
export function mergeHandlers(modules: HandlerModules): ActionHandlers {
  const merged: ActionHandlers = {};
  const owners: Record<string, string> = {};
  for (const [file, module] of Object.entries(modules)) {
    if (!module.default) throw new Error(`${file} has no default export`);
    for (const type of Object.keys(module.default)) {
      if (Object.hasOwn(owners, type)) {
        throw new Error(
          `Action "${type}" is handled by both ${owners[type]} and ${file}`,
        );
      }
      owners[type] = file;
    }
    Object.assign(merged, module.default);
  }
  return merged;
}

/**
 * Runs the handler for `action`. A handler refuses an action by returning
 * the state it was given; only an accepted action sets `lastAction`. The
 * handler starts from empty `events` and only adds this action's events.
 */
export function reduceWith(
  handlers: ActionHandlers,
  state: GameState,
  action: Action,
): GameState {
  // useGame handles undo before it gets here
  if (action.type === "undo") return state;
  if (
    playerActions.has(action.type) &&
    state.pauseReasons.some((r) => heldByHost.includes(r))
  ) {
    return state;
  }
  // TypeScript can't link the key to the handler's `Extract`
  const handler = handlers[action.type] as
    ((state: GameState, action: Action) => GameState) | undefined;
  if (!handler) return state;
  const given = { ...state, events: [] };
  const next = handler(given, action);
  if (next === given) return state;
  return { ...next, lastAction: action };
}

// Namespaces, not `import: 'default'`: an action file importing `reduce`
// (timerExpired) is a cycle, and reading `default` during loading would throw.
const modules = import.meta.glob<{ default: ActionHandlers }>(
  ["./actions/*.ts", "!./actions/*.test.ts"],
  { eager: true },
);
let cached: ActionHandlers | undefined;

function handlers(): ActionHandlers {
  cached ??= mergeHandlers(modules);
  return cached;
}

export function reduce(state: GameState, action: Action): GameState {
  return reduceWith(handlers(), state, action);
}

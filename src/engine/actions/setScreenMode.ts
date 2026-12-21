import type { ActionHandlers } from "../types";

// screens.md: the host can switch modes mid-game; nothing but the mode changes.
// Not on the words page: it has no switch, and starting on the single screen
// would drop the checked words.
const handlers: ActionHandlers = {
  setScreenMode: (state, { mode }) =>
    mode === state.settings.screenMode ||
    (state.phase.kind === "lobby" && state.phase.checking)
      ? state
      : { ...state, settings: { ...state.settings, screenMode: mode } },
};

export default handlers;

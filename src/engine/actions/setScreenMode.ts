import type { ActionHandlers } from "../types";

// screens.md: the host can switch modes mid-game; nothing but the mode changes.
const handlers: ActionHandlers = {
  setScreenMode: (state, { mode }) =>
    mode === state.settings.screenMode
      ? state
      : { ...state, settings: { ...state.settings, screenMode: mode } },
};

export default handlers;

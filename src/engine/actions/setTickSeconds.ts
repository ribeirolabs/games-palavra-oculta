import { config, tickSeconds } from "../config";
import type { ActionHandlers } from "../types";

// screens.md: the host can change it mid-game; nothing else changes.
const handlers: ActionHandlers = {
  setTickSeconds: (state, { seconds }) =>
    seconds === tickSeconds(state.settings) ||
    !config.tickSeconds.choices.includes(seconds)
      ? state
      : { ...state, settings: { ...state.settings, tickSeconds: seconds } },
};

export default handlers;

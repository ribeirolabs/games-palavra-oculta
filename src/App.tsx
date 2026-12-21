import { AdminScreen } from "./screens/admin/AdminScreen";
import { LobbyScreen } from "./screens/lobby/LobbyScreen";
import { SingleScreen } from "./screens/single/SingleScreen";
import { StartupScreen } from "./screens/startup/StartupScreen";
import { TvScreen } from "./screens/tv/TvScreen";
import { WordsScreen } from "./screens/words/WordsScreen";
import { useGame } from "./storage/useGame";

const isTv = new URLSearchParams(location.search).get("view") === "tv";

// No later task edits this file: these props are the contract for each screen.
export function App() {
  const { state, dispatch } = useGame();

  // The TV gets no dispatch, so it can't write the record.
  if (isTv) return <TvScreen state={state ?? null} />;
  if (state === undefined) return null;
  if (state === null) return <StartupScreen dispatch={dispatch} />;
  // Before the lobby, which would catch it.
  if (state.phase.kind === "lobby" && state.phase.checking)
    return <WordsScreen state={state} dispatch={dispatch} />;
  if (state.phase.kind === "lobby")
    return <LobbyScreen state={state} dispatch={dispatch} />;
  if (state.settings.screenMode === "single")
    return <SingleScreen state={state} dispatch={dispatch} />;
  return <AdminScreen state={state} dispatch={dispatch} />;
}

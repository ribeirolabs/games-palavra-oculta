import type { HostView } from "../../engine/types";
import type { Dispatch } from "../../storage/useGame";

/** No-op until `wire-admin-shortcuts`. Typed as a const so the unused parameters stay out of the lint. */
export const useAdminShortcuts: (
  view: HostView,
  dispatch: Dispatch,
) => void = () => {};

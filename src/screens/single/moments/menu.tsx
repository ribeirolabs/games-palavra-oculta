import { GameMenu } from "../../../components/GameMenu/GameMenu";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import { gameMenuProps } from "../../gameMenu";
import type { Moment, MomentProps } from "../../moment";

/** Plain fallback until `wire-game-menu`: no mode switch and no peek. */
function Menu({ view, dispatch }: MomentProps) {
  const menu = gameMenuProps(view, dispatch);
  useShortcuts({ Escape: menu.onClose }, { capture: true });

  return (
    // Stops above the 90 px control line, as in single-screen.html.
    <div className="fixed top-0 right-0 bottom-22.5 z-30">
      <GameMenu
        {...menu}
        // Decision 28: switching to split needs its warning first.
        switchBlocked={t("single-fallbacks.switchLater")}
      />
    </div>
  );
}

const MenuMoment: Moment = (props) =>
  props.view.pauseReasons.includes("menu") ? <Menu {...props} /> : null;

export default MenuMoment;

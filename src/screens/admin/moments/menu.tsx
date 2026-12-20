import { GameMenu } from "../../../components/GameMenu/GameMenu";
import { gameMenuProps } from "../../gameMenu";
import type { Moment } from "../../moment";

/** The Partida drawer, under the header at the panel's right edge. No key closes it, so no Esc chip. */
const Menu: Moment = ({ view, dispatch }) =>
  view.pauseReasons.includes("menu") ? (
    // Placed in AdminScreen's columns, the nearest positioned box.
    <div className="absolute inset-y-0 right-0 z-30 max-w-full">
      <GameMenu
        {...gameMenuProps(view, dispatch)}
        showEsc={false}
        // No warning: the single screen hides the word.
        onSwitchMode={() => dispatch({ type: "setScreenMode", mode: "single" })}
      />
    </div>
  ) : null;

export default Menu;

import { useEffect, useRef, useState } from "react";

import { GameMenu } from "../../../components/GameMenu/GameMenu";
import { HostControls } from "../../../components/HostControls/HostControls";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import { useTvConnected } from "../../../tv/presence";
import { gameMenuProps } from "../../gameMenu";
import { SplitWarning } from "../../lobby/LobbyScreen";
import type { Moment, MomentProps } from "../../moment";

/** The Partida drawer over the dimmed stage. Fechar, Esc and ≡ close it. */
function Menu({ view, dispatch }: MomentProps) {
  const [warning, setWarning] = useState(false);
  const tvOpen = useTvConnected();
  const menu = gameMenuProps(view, dispatch);
  // Only the layers above this one: `isCovered` also counts this one.
  const covered = warning || view.pauseReasons.includes("peek");
  useShortcuts(covered ? {} : { Escape: menu.onClose }, { capture: true });
  // Back from the peek or the warning: focus was lost with them.
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (covered) return;
    layer.current?.querySelector<HTMLElement>("[role=dialog]")?.focus();
  }, [covered]);

  return (
    <>
      <div
        ref={layer}
        className="fixed inset-0 z-30 flex flex-col"
        inert={covered}
      >
        <div className="flex min-h-0 flex-1 justify-end bg-iron-975/55">
          <GameMenu
            {...menu}
            canPeek={!["roundEnd", "shop", "podium"].includes(view.phase.kind)}
            // `menu` stays set, so closing the peek comes back here.
            onPeek={() =>
              dispatch({ type: "setPause", reason: "peek", paused: true })
            }
            onSwitchMode={() => setWarning(true)}
          />
        </div>
        <HostControls
          status={
            view.turnTimer || view.countdown
              ? { text: t("ui-host-controls.paused"), tone: "quiet" }
              : undefined
          }
          actions={[
            {
              label: t("ui-game-menu.close"),
              keys: [t("ui-host-controls.keyEsc")],
              shortcut: "Escape",
              onClick: menu.onClose,
            },
          ]}
          onMenu={menu.onClose}
        />
      </div>
      {warning && (
        <SplitWarning
          startLabel={t(
            tvOpen ? "wire-game-menu.switch" : "wire-game-menu.switchAnyway",
          )}
          tvOpen={tvOpen}
          onStart={() => dispatch({ type: "setScreenMode", mode: "split" })}
          onClose={() => setWarning(false)}
        />
      )}
    </>
  );
}

const MenuMoment: Moment = (props) =>
  props.view.pauseReasons.includes("menu") ? <Menu {...props} /> : null;

export default MenuMoment;

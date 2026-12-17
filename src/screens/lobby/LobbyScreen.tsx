import { useLayoutEffect, useRef, useState } from "react";
import { tv } from "tailwind-variants";

import { LobbyMoreOptions } from "../../components/LobbyMoreOptions/LobbyMoreOptions";
import { LobbyPlayers } from "../../components/LobbyPlayers/LobbyPlayers";
import { LobbySettings } from "../../components/LobbySettings/LobbySettings";
import { peekWord } from "../../components/PeekWord/variants";
import { canStartGame } from "../../engine/actions/lobby";
import { config } from "../../engine/config";
import { nameIsFree, nameKey } from "../../engine/names";
import type { GameState, Settings } from "../../engine/types";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { openTvWindow, useTvConnected } from "../../tv/presence";

export interface LobbyScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

// The lobby board in lobby.html.
const WIDTH = 1440;
const HEIGHT = 900;

// The bar under the panels in lobby.html.
const bar = tv({
  slots: {
    base: "absolute inset-x-0 bottom-0 flex h-[124px] items-center justify-between gap-[30px] border-t-6 border-iron-620 bg-linear-to-b from-iron-805 to-iron-895 px-[60px]",
    starts: "text-[22px] text-brass-305",
    right: "flex items-center gap-[26px]",
    need: "text-[22px] font-bold whitespace-nowrap text-gold-260",
    start:
      "flex h-[76px] flex-none cursor-pointer items-center gap-4 rounded-[14px] border border-ink bg-linear-to-b from-gold-260 to-gold-510 px-[52px] text-[32px] font-bold text-wood-900 shadow-button-gold outline-none focus-visible:ring-2 focus-visible:ring-gold-145 disabled:cursor-not-allowed disabled:bg-iron-855 disabled:bg-none disabled:text-iron-440 disabled:shadow-button-disabled",
  },
});

/** "Jogador {n}" with the first number no player has taken. */
function defaultName(players: GameState["players"]): string {
  for (let n = players.length + 1; ; n++) {
    const name = t("screen-lobby.defaultName", { n });
    if (nameIsFree(players, name)) return name;
  }
}

export function LobbyScreen({ state, dispatch }: LobbyScreenProps) {
  const { players, settings } = state;
  const tvConnected = useTvConnected();
  const [warning, setWarning] = useState(false);
  // The warning is only for a missing TV: once the TV tab is alive, it goes.
  if (warning && tvConnected) setWarning(false);
  const areaRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  // ponytail: third copy of Stage's and Startup's fit; a shared hook is a later cleanup.
  useLayoutEffect(() => {
    const area = areaRef.current;
    const frame = frameRef.current;
    if (!area || !frame) return;
    const fit = () => {
      frame.style.zoom = String(
        Math.min(area.clientWidth / WIDTH, area.clientHeight / HEIGHT),
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  const invalid = players
    .filter((p) => !nameIsFree(players, p.name, p.id))
    .map((p) => ({
      player: p.id,
      reason: nameKey(p.name) === "" ? ("blank" as const) : ("taken" as const),
    }));

  const first = players[0]?.name.trim() ?? "";
  const b = bar();

  const start = () => dispatch({ type: "createGame" });

  const changeSettings = (changes: Partial<Settings>) =>
    dispatch({ type: "updateSettings", settings: changes });

  return (
    <main
      ref={areaRef}
      className="flex h-dvh w-full items-center justify-center overflow-hidden texture-stone"
    >
      <div
        ref={frameRef}
        className="relative h-[900px] w-[1440px] shrink-0 text-cream-145"
      >
        <div className="absolute top-10 left-[60px] h-[700px] w-[500px]">
          <LobbyPlayers
            players={players}
            invalid={invalid}
            onAdd={() =>
              dispatch({ type: "addPlayer", name: defaultName(players) })
            }
            onRemove={(player) => dispatch({ type: "removePlayer", player })}
            onMove={(player, toIndex) =>
              dispatch({ type: "movePlayer", player, toIndex })
            }
            onRename={(player, name) =>
              dispatch({ type: "renamePlayer", player, name })
            }
          />
        </div>
        {/* The panel fills its 700px and grows past it when More options is
            open. The padding keeps its outer shadow inside the scroll box. */}
        <div className="absolute top-10 right-9 left-[562px] h-[736px] overflow-y-auto px-[22px] pb-9 *:min-h-full">
          <LobbySettings
            settings={settings}
            tvConnected={tvConnected}
            onChange={changeSettings}
            onOpenTv={openTvWindow}
          >
            <LobbyMoreOptions settings={settings} onChange={changeSettings} />
          </LobbySettings>
        </div>
        <div className={b.base()}>
          <div className={b.starts()}>
            {players.length >= config.minPlayers &&
              first !== "" &&
              t("screen-lobby.starts", { name: first })}
          </div>
          <div className={b.right()}>
            {players.length < config.minPlayers && (
              <div className={b.need()}>
                {t("screen-lobby.needPlayers", { n: config.minPlayers })}
              </div>
            )}
            <button
              type="button"
              className={b.start()}
              disabled={!canStartGame(state)}
              onClick={() =>
                settings.screenMode === "split" && !tvConnected
                  ? setWarning(true)
                  : start()
              }
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7">
                <path
                  fill="currentColor"
                  d="M6 4.5a1.5 1.5 0 0 1 2.3-1.25l11 7.2a1.8 1.8 0 0 1 0 3.1l-11 7.2A1.5 1.5 0 0 1 6 19.5z"
                />
              </svg>
              {t("screen-lobby.start")}
            </button>
          </div>
        </div>
        {warning && (
          <SplitWarning onStart={start} onClose={() => setWarning(false)} />
        )}
      </div>
    </main>
  );
}

/**
 * Before a split game with no TV tab: the notebook will show the word
 * (screens.md, Mode switch). Drawn with PeekWord's warning look.
 */
function SplitWarning({
  onStart,
  onClose,
}: {
  onStart: () => void;
  onClose: () => void;
}) {
  const s = peekWord();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("screen-lobby.splitTitle")}
      tabIndex={-1}
      // Inside the zoomed lobby frame, so it covers the frame at its scale.
      className={s.root({ class: "absolute" })}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div aria-hidden="true" className={s.scrim()} />
      <div className={s.column()}>
        <h2 className={s.title()}>{t("screen-lobby.splitTitle")}</h2>
        <p className={s.subtitle()}>{t("screen-lobby.splitBody")}</p>
        <div className="h-9" />
        {/* Focused, so Enter presses it. */}
        <button
          type="button"
          autoFocus
          className={peekWord({ showing: false }).button()}
          onClick={onStart}
        >
          <span>{t("screen-lobby.startAnyway")}</span>
          <span className={s.key()}>{t("ui-peek-word.enter")}</span>
        </button>
        <button
          type="button"
          className={peekWord({ showing: true }).button()}
          onClick={openTvWindow}
        >
          {t("screen-lobby.openTv")}
        </button>
      </div>
      <div className={s.footer()}>
        <button type="button" className={s.close()} onClick={onClose}>
          <span>{t("screen-lobby.back")}</span>
          <span className={s.key()}>{t("ui-peek-word.esc")}</span>
        </button>
      </div>
    </div>
  );
}

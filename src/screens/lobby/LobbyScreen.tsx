import { useState } from "react";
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
import { playClick } from "../../sounds/click";
import type { Dispatch } from "../../storage/useGame";
import { openTvWindow, useTvConnected } from "../../tv/presence";

export interface LobbyScreenProps {
  state: GameState;
  dispatch: Dispatch;
}

/** The panels and the bar share one measure: 1440px at most, centered. */
const measure = "mx-auto w-full max-w-[1440px] px-[clamp(20px,4.17vw,60px)]";

// The page in lobby-responsive.html: a scroll area, and the bar under it.
const page = tv({
  slots: {
    base: "flex h-dvh flex-col texture-stone [--pad:clamp(20px,4.4vh,40px)]",
    // A size container without padding, so 100cqh is the room above the bar.
    // scroll-py leaves room for the focus ring of a control scrolled to.
    scroll: "[container-type:size] min-h-0 flex-1 scroll-py-2 overflow-y-auto",
    // min-h, not h: content taller than the room grows down, so its top is never cut.
    center: [measure, "flex min-h-[100cqh] flex-col justify-center py-(--pad)"],
    // Side by side, down to the bar up to 780px; stacked in a narrow window.
    panels:
      "grid grid-cols-1 gap-[clamp(16px,1.7vw,24px)] min-[960px]:min-h-[min(780px,100cqh-2*var(--pad))] min-[960px]:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]",
  },
});

// Shorter in a short window, to give the room to the panels.
const bar = tv({
  slots: {
    base: "flex-none border-t-6 border-iron-620 bg-linear-to-b from-iron-805 to-iron-895 [@media(max-height:800px)]:border-t-4",
    content: [
      measure,
      "flex min-h-[118px] items-center gap-6 [@media(max-height:800px)]:min-h-20",
    ],
    message: "min-w-0 flex-1 text-[22px]/7",
    // Only the name is cut, never the words around it, so two lines are enough.
    name: "inline-block max-w-full truncate align-bottom",
    start:
      "flex min-h-19 flex-none cursor-pointer items-center gap-4 rounded-[14px] border border-ink bg-linear-to-b from-gold-260 to-gold-510 px-9 text-[32px] font-bold text-wood-900 shadow-button-gold outline-none focus-visible:ring-2 focus-visible:ring-gold-145 disabled:cursor-not-allowed disabled:bg-iron-855 disabled:bg-none disabled:text-iron-440 disabled:shadow-button-disabled min-[960px]:px-13 [@media(max-height:800px)]:min-h-14 [@media(max-height:800px)]:px-9 [@media(max-height:800px)]:text-[26px]",
    icon: "size-7 [@media(max-height:800px)]:size-5.5",
  },
  variants: {
    need: {
      true: { message: "text-right font-bold text-gold-260" },
      false: { message: "text-brass-305" },
    },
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

  const invalid = players
    .filter((p) => !nameIsFree(players, p.name, p.id))
    .map((p) => ({
      player: p.id,
      reason: nameKey(p.name) === "" ? ("blank" as const) : ("taken" as const),
    }));

  const first = players[0]?.name.trim() ?? "";
  const needPlayers = players.length < config.minPlayers;
  const [before, after] = t("screen-lobby.starts").split("{name}");
  const layout = page();
  const b = bar({ need: needPlayers });

  // Split mode checks the words first; the single screen starts at once.
  const start = () =>
    dispatch({
      type: settings.screenMode === "split" ? "openWords" : "createGame",
    });

  const changeSettings = (changes: Partial<Settings>) =>
    dispatch({ type: "updateSettings", settings: changes });

  return (
    <main className={layout.base()}>
      <div className={layout.scroll()}>
        <div className={layout.center()}>
          <div className={layout.panels()}>
            <LobbyPlayers
              players={players}
              invalid={invalid}
              onAdd={() =>
                dispatch({ type: "addPlayer", name: defaultName(players) })
              }
              onRemove={(player) => dispatch({ type: "removePlayer", player })}
              onMove={(player, toIndex) => {
                playClick();
                dispatch({ type: "movePlayer", player, toIndex });
              }}
              onRename={(player, name) =>
                dispatch({ type: "renamePlayer", player, name })
              }
            />
            <LobbySettings
              settings={settings}
              tvConnected={tvConnected}
              onChange={changeSettings}
              onOpenTv={openTvWindow}
            >
              <LobbyMoreOptions settings={settings} onChange={changeSettings} />
            </LobbySettings>
          </div>
        </div>
      </div>
      <div className={b.base()}>
        <div className={b.content()}>
          <div className={b.message()}>
            {needPlayers
              ? t("screen-lobby.needPlayers", { n: config.minPlayers })
              : first !== "" && (
                  <>
                    {before}
                    <span className={b.name()}>{first}</span>
                    {after}
                  </>
                )}
          </div>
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
            <svg aria-hidden="true" viewBox="0 0 24 24" className={b.icon()}>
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
    </main>
  );
}

// PeekWord's look in lobby-split-warning.html's layout: the text scrolls above
// the footer, and m-auto centers it without cutting its top.
const warningLayout = {
  root: "flex flex-col",
  text: "relative flex min-h-0 flex-1 scroll-py-2 overflow-y-auto px-5 py-6",
  column: "static m-auto px-0 text-center text-balance",
  title: "text-[clamp(40px,6.4vw,64px)]/[1.2]",
  subtitle: "mb-[clamp(16px,4vh,36px)] text-[clamp(22px,2.8vw,28px)]/[1.25]",
  button:
    "h-auto min-h-[78px] w-[min(430px,100%)] [@media(max-height:700px)]:min-h-15 [@media(max-height:700px)]:text-2xl",
  footer:
    "relative h-auto min-h-[90px] flex-none p-0 [@media(max-height:700px)]:min-h-16",
};

/**
 * Before a split game with no TV tab, and before any switch to split during a
 * game: the notebook will show the word (screens.md, Mode switch). Drawn with
 * PeekWord's warning look.
 */
export function SplitWarning({
  startLabel = t("screen-lobby.startAnyway"),
  tvOpen = false,
  onStart,
  onClose,
}: {
  startLabel?: string;
  /** Nothing to open, and no word about a closed TV. */
  tvOpen?: boolean;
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
      className={s.root({ class: warningLayout.root })}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        playClick();
        onClose();
      }}
    >
      <div aria-hidden="true" className={s.scrim()} />
      <div className={warningLayout.text}>
        <div className={s.column({ class: warningLayout.column })}>
          <h2 className={s.title({ class: warningLayout.title })}>
            {t("screen-lobby.splitTitle")}
          </h2>
          <p className={s.subtitle({ class: warningLayout.subtitle })}>
            {t(
              tvOpen
                ? "wire-game-menu.splitBodyTvOpen"
                : "screen-lobby.splitBody",
            )}
          </p>
          {/* Focused, so Enter presses it. The key focuses it again when "Abrir TV" goes. */}
          <button
            key={String(tvOpen)}
            type="button"
            autoFocus
            className={peekWord({ showing: false }).button({
              class: warningLayout.button,
            })}
            onClick={onStart}
          >
            <span>{startLabel}</span>
            <span className={s.key()}>{t("ui-peek-word.enter")}</span>
          </button>
          {!tvOpen && (
            <button
              type="button"
              className={peekWord({ showing: true }).button({
                class: [warningLayout.button, "from-iron-720 shadow-drop-3"],
              })}
              onClick={openTvWindow}
            >
              {t("screen-lobby.openTv")}
            </button>
          )}
        </div>
      </div>
      <div className={s.footer({ class: warningLayout.footer })}>
        <div className={measure}>
          <button type="button" className={s.close()} onClick={onClose}>
            <span>{t("screen-lobby.back")}</span>
            <span className={s.key()}>{t("ui-peek-word.esc")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

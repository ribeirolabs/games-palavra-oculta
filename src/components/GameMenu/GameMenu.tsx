import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { config } from "../../engine/config";
import type { Player, PlayerId, ScreenMode } from "../../engine/types";
import { t } from "../../i18n";
import { AwayIcon } from "../PlayerPanel/icons";
import { TickSeconds } from "../Segmented/TickSeconds";
import {
  checkbox,
  keyChip,
  menuButton,
  nameField,
  panel,
  row,
} from "./variants";

export interface MenuPlayer extends Pick<Player, "id" | "name"> {
  away: boolean;
  /** False when removing them would leave fewer than 2 present. */
  canRemove: boolean;
  /** Why they can't be marked away or back; undefined when they can. */
  awayBlocked?: "podium" | "cutIn" | "twoLeft" | "card";
}

export interface GameMenuProps {
  players: MenuPlayer[];
  currentPlayer: PlayerId | null;
  /** Why adding is off; undefined when it is allowed. */
  addBlocked?: "midRound" | "shop" | "card" | "full" | "podium";
  /** `nameIsFree` from the engine, bound to the current players. */
  isNameFree: (name: string) => boolean;
  screenMode: ScreenMode;
  /** The host's own pause, which stays after the menu closes. */
  paused: boolean;
  /** Without it the button is drawn disabled: there is nothing to pause. */
  onTogglePause?: () => void;
  /** Single screen only. Without it there is no "Ver a palavra". */
  onPeek?: () => void;
  /** False while no word is in play: "Ver a palavra" stays, greyed out. */
  canPeek?: boolean;
  /** Without it "Pular palavra" is drawn disabled: the engine refuses it. */
  onSkipWord?: () => void;
  /** Whose waiting card holds the skip, for the note under it. */
  skipWaitsFor?: string;
  /** For how many last seconds the clock ticks; 0 is off. */
  tickSeconds: number;
  onTickSeconds: (seconds: number) => void;
  onRemove: (player: PlayerId) => void;
  onAway: (player: PlayerId) => void;
  onBack: (player: PlayerId) => void;
  onAddPlayer: (name: string) => void;
  onSwitchMode: () => void;
  /** Without it "Encerrar" is drawn disabled: the game is over. */
  onEndGame?: () => void;
  onClose: () => void;
  /** The Esc chip on Fechar, only where the screen binds the key. */
  showEsc?: boolean;
}

/** Which confirm or field is open; one at a time. */
type Open =
  { kind: "remove"; player: PlayerId } | { kind: "add" | "end" | "skip" };

const blockedNote = {
  midRound: () => t("ui-game-menu.addMidRound"),
  shop: () => t("ui-game-menu.addShop"),
  card: () => t("ui-game-menu.addCard"),
  full: () => t("ui-game-menu.addFull", { max: config.maxPlayers }),
  podium: () => t("wire-game-menu.gameOver"),
};

/** "{nome} tem carta esperando", with a long name cut. */
function CardWaits({ name }: { name: string }) {
  return (
    <span className="flex gap-1 whitespace-nowrap">
      <span className="min-w-0 truncate">{name}</span>
      <span className="flex-none">{t("sit-out-menu.card")}</span>
    </span>
  );
}

/** The note under the list: one reason at a time. */
function awayNote(players: MenuPlayer[]): ReactNode {
  const player = players.find((p) => p.awayBlocked);
  switch (player?.awayBlocked) {
    case undefined:
      return null;
    case "podium":
      return t("wire-game-menu.gameOver");
    case "card":
      return <CardWaits name={player.name} />;
    case "cutIn":
    case "twoLeft":
      return t(`sit-out-menu.${player.awayBlocked}`);
  }
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      className="block flex-none"
    >
      {children}
    </svg>
  );
}

export function GameMenu({
  players,
  currentPlayer,
  addBlocked,
  isNameFree,
  screenMode,
  paused,
  onTogglePause,
  onPeek,
  canPeek = true,
  onSkipWord,
  skipWaitsFor,
  tickSeconds,
  onTickSeconds,
  onRemove,
  onAway,
  onBack,
  onAddPlayer,
  onSwitchMode,
  onEndGame,
  onClose,
  showEsc = true,
}: GameMenuProps) {
  const titleId = useId();
  const [open, setOpen] = useState<Open | null>(null);
  const [name, setName] = useState("");
  const s = panel();
  const r = row({ compact: players.length > 7 });
  const root = useRef<HTMLDivElement>(null);
  // The panel itself, not a button: Space and Enter press nothing, and Tab reaches Fechar first.
  useEffect(() => root.current?.focus(), []);
  // Voltar unmounts itself; focus goes back to the button that opened the row.
  const back = () => {
    if (!open) return;
    const opener = open.kind === "remove" ? `remove:${open.player}` : open.kind;
    flushSync(() => setOpen(null));
    root.current
      ?.querySelector<HTMLElement>(`[data-opener="${CSS.escape(opener)}"]`)
      ?.focus();
  };
  const nameOk = isNameFree(name);
  const blockedAway = awayNote(players);

  const addName = () => {
    if (!nameOk) return;
    onAddPlayer(name.trim());
    setName("");
    setOpen(null);
  };

  const backButton = (
    <button
      type="button"
      className={menuButton({ size: "sm", tone: "outline" })}
      onClick={back}
    >
      {t("ui-game-menu.back")}
    </button>
  );

  return (
    <div
      ref={root}
      role="dialog"
      tabIndex={-1}
      aria-labelledby={titleId}
      className={s.root()}
    >
      <div className={s.head()}>
        <div className={s.header()}>
          <h2 id={titleId} className={s.title()}>
            {t("ui-game-menu.title")}
          </h2>
          <button
            type="button"
            className={menuButton({
              size: "sm",
              tone: "outline",
              className: "ml-auto",
            })}
            onClick={onClose}
          >
            <span>{t("ui-game-menu.close")}</span>
            {showEsc && (
              <span className={keyChip()}>{t("ui-game-menu.keyEsc")}</span>
            )}
          </button>
        </div>
        <div aria-hidden="true" className={s.divider()} />
      </div>

      <div className={s.scroll()}>
        <div className={s.body()}>
          <button
            type="button"
            disabled={!onTogglePause}
            className={menuButton({ tone: paused ? "gold" : "plain" })}
            onClick={(event) => {
              onTogglePause?.();
              // After a mouse click, Space must not flip it again. A key press has detail 0.
              if (event.detail > 0) root.current?.focus();
            }}
          >
            <Icon>
              <path
                d={paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z"}
                fill="currentColor"
              />
            </Icon>
            <span>
              {t(paused ? "ui-host-controls.resume" : "ui-host-controls.pause")}
            </span>
          </button>
          {onTogglePause && (
            <div className={s.note()}>
              {t(
                paused
                  ? "wire-game-menu.pausedAfter"
                  : "wire-game-menu.runsAfter",
              )}
            </div>
          )}
          {onPeek && (
            <button
              type="button"
              disabled={!canPeek}
              className={menuButton()}
              onClick={onPeek}
            >
              <Icon>
                <path
                  d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                />
                <circle cx="12" cy="12" r="3" fill="currentColor" />
              </Icon>
              <span>{t("ui-game-menu.peek")}</span>
            </button>
          )}
          {open?.kind === "skip" && onSkipWord ? (
            <div className={r.base({ className: "h-12.5" })}>
              <span className={r.ask()}>{t("skip-word-menu.ask")}</span>
              <span className={r.actions()}>
                <button
                  type="button"
                  autoFocus
                  className={menuButton({ size: "sm", tone: "danger" })}
                  onClick={() => {
                    setOpen(null);
                    onSkipWord();
                  }}
                >
                  {t("skip-word-menu.confirm")}
                </button>
                {backButton}
              </span>
            </div>
          ) : (
            <button
              type="button"
              disabled={!onSkipWord}
              data-opener="skip"
              className={menuButton()}
              onClick={() => setOpen({ kind: "skip" })}
            >
              <Icon>
                <path d="M4 5l11 7-11 7zM16 5h4v14h-4z" fill="currentColor" />
              </Icon>
              <span>{t("skip-word-menu.skip")}</span>
            </button>
          )}
          {skipWaitsFor !== undefined && (
            <div className={s.note()}>
              <CardWaits name={skipWaitsFor} />
            </div>
          )}
          <div className={s.label()}>{t("sound-timer.label")}</div>
          <TickSeconds
            value={tickSeconds}
            size="fill"
            onChange={onTickSeconds}
          />
          <div aria-hidden="true" className={s.divider()} />

          <div className={s.label()}>{t("ui-game-menu.players")}</div>
          <ul className={s.list()}>
            {players.map((player) =>
              open?.kind === "remove" && open.player === player.id ? (
                <li key={player.id} className={r.base()}>
                  <span className={r.ask()}>
                    {t("ui-game-menu.removeAsk", { name: player.name })}
                  </span>
                  <span className={r.actions()}>
                    <button
                      type="button"
                      autoFocus
                      // It can turn false while the question is open.
                      disabled={!player.canRemove}
                      className={menuButton({ size: "sm", tone: "danger" })}
                      onClick={() => {
                        setOpen(null);
                        onRemove(player.id);
                      }}
                    >
                      {t("ui-game-menu.remove")}
                    </button>
                    {backButton}
                  </span>
                </li>
              ) : (
                <li key={player.id} className={r.base()}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!player.away}
                    aria-label={t("sit-out-menu.present", {
                      name: player.name,
                    })}
                    disabled={player.awayBlocked !== undefined}
                    className={checkbox({ checked: !player.away })}
                    onClick={(event) => {
                      (player.away ? onBack : onAway)(player.id);
                      // As for the pause: Space must not flip it again.
                      if (event.detail > 0) root.current?.focus();
                    }}
                  >
                    {!player.away && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-5"
                      >
                        <path
                          d="M5 12l5 5 9-10"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.4"
                        />
                      </svg>
                    )}
                  </button>
                  <span
                    className={r.name({
                      className: player.away && "text-iron-480",
                    })}
                  >
                    {player.name}
                  </span>
                  {player.away && (
                    <span className={r.away()}>
                      <AwayIcon className="size-4" />
                      {t("sit-out-look.away")}
                    </span>
                  )}
                  {player.id === currentPlayer && (
                    <span className={r.tag()}>{t("ui-game-menu.current")}</span>
                  )}
                  <button
                    type="button"
                    disabled={!player.canRemove}
                    data-opener={`remove:${player.id}`}
                    aria-label={t("ui-game-menu.removeLabel", {
                      name: player.name,
                    })}
                    className={menuButton({
                      size: "sm",
                      tone: "outline",
                      className: "ml-auto",
                    })}
                    onClick={() =>
                      setOpen({ kind: "remove", player: player.id })
                    }
                  >
                    {t("ui-game-menu.remove")}
                  </button>
                </li>
              ),
            )}
          </ul>
          {blockedAway && <div className={s.note()}>{blockedAway}</div>}

          {open?.kind === "add" && !addBlocked ? (
            <form
              className="contents"
              onSubmit={(event) => {
                event.preventDefault();
                addName();
              }}
            >
              <input
                autoFocus
                aria-label={t("ui-game-menu.namePlaceholder")}
                placeholder={t("ui-game-menu.namePlaceholder")}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={nameField()}
              />
              <div className={r.base({ className: "h-10" })}>
                <span
                  role="status"
                  className={r.ask({ className: "font-normal text-wrong-245" })}
                >
                  {name.trim() !== "" && !nameOk
                    ? t("ui-game-menu.nameTaken")
                    : ""}
                </span>
                <span className={r.actions()}>
                  <button
                    type="submit"
                    disabled={!nameOk}
                    className={menuButton({ size: "sm", tone: "plain" })}
                  >
                    {t("ui-game-menu.addConfirm")}
                  </button>
                  {backButton}
                </span>
              </div>
            </form>
          ) : (
            <>
              <button
                type="button"
                disabled={addBlocked !== undefined}
                data-opener="add"
                className={menuButton()}
                onClick={() => {
                  setName("");
                  setOpen({ kind: "add" });
                }}
              >
                <Icon>
                  <path
                    d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"
                    fill="currentColor"
                  />
                </Icon>
                <span>{t("ui-game-menu.add")}</span>
              </button>
              <div className={s.note()}>
                {addBlocked
                  ? blockedNote[addBlocked]()
                  : t("ui-game-menu.addNote")}
              </div>
            </>
          )}
          <div aria-hidden="true" className={s.divider()} />

          <button type="button" className={menuButton()} onClick={onSwitchMode}>
            <Icon>
              <path
                d="M3 4h18v13H3zM8 21h8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
              />
            </Icon>
            <span>
              {screenMode === "single"
                ? t("ui-game-menu.toSplit")
                : t("ui-game-menu.toSingle")}
            </span>
          </button>
        </div>

        <div className={s.foot()}>
          {open?.kind === "end" && onEndGame ? (
            <div className={r.base()}>
              <span className={r.ask()}>{t("ui-game-menu.endAsk")}</span>
              <span className={r.actions()}>
                <button
                  type="button"
                  autoFocus
                  className={menuButton({ size: "sm", tone: "danger" })}
                  onClick={() => {
                    setOpen(null);
                    onEndGame();
                  }}
                >
                  {t("ui-game-menu.endConfirm")}
                </button>
                {backButton}
              </span>
            </div>
          ) : (
            <button
              type="button"
              disabled={!onEndGame}
              data-opener="end"
              className={menuButton({ tone: "danger" })}
              onClick={() => setOpen({ kind: "end" })}
            >
              <Icon>
                <path d="M5 22V3h14l-3 5 3 5H7v9z" fill="currentColor" />
              </Icon>
              <span>{t("ui-game-menu.end")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

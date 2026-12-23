import { useEffect, useId, useRef, useState } from "react";

import { config } from "../../engine/config";
import type { Player, PlayerId } from "../../engine/types";
import { t } from "../../i18n";
import { addButton, nameField, panel, row } from "./variants";

export interface LobbyPlayersProps {
  players: Pick<Player, "id" | "name">[];
  /** Ids whose name is blank or taken, from `nameIsFree`. */
  invalid: { player: PlayerId; reason: "blank" | "taken" }[];
  onAdd: () => void;
  onRemove: (player: PlayerId) => void;
  onMove: (player: PlayerId, toIndex: number) => void;
  onRename: (player: PlayerId, name: string) => void;
}

const keyMoves: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };

export function LobbyPlayers({
  players,
  invalid,
  onAdd,
  onRemove,
  onMove,
  onRename,
}: LobbyPlayersProps) {
  const titleId = useId();
  const list = useRef<HTMLOListElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const shownCount = useRef(players.length);
  const movedByKey = useRef<PlayerId | null>(null);
  // The row is draggable only while the pointer is down on its handle.
  const [armed, setArmed] = useState<PlayerId | null>(null);
  const [dragging, setDragging] = useState<PlayerId | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const dragIndex = players.findIndex((p) => p.id === dragging);
  const compact = players.length >= config.maxPlayers;
  const slots = panel();

  useEffect(() => {
    const grew = players.length > shownCount.current;
    shownCount.current = players.length;
    if (grew) {
      const inputs = list.current?.querySelectorAll("input");
      inputs?.[inputs.length - 1]?.select();
    }
    if (movedByKey.current !== null) {
      const handle = list.current?.querySelector<HTMLButtonElement>(
        `[data-handle="${CSS.escape(movedByKey.current)}"]`,
      );
      handle?.focus();
      // Safari doesn't scroll to a handle that already had the focus.
      handle?.scrollIntoView({ block: "nearest" });
      movedByKey.current = null;
    }
  }, [players]);

  function endDrag() {
    setArmed(null);
    setDragging(null);
    setDropIndex(null);
  }

  return (
    <section className={slots.base()} aria-labelledby={titleId}>
      <div className={slots.inner()}>
        <header className={slots.header()}>
          <h2 id={titleId} className={slots.title()}>
            {t("ui-lobby-players.title")}
          </h2>
          <span className={slots.count()}>
            {t("ui-lobby-players.count", {
              n: players.length,
              max: config.maxPlayers,
            })}
          </span>
        </header>

        <ol ref={list} className={slots.list()}>
          {players.map(({ id, name }, index) => {
            const n = index + 1;
            const label = name.trim() || t("ui-lobby-players.name", { n });
            const reason = invalid.find((i) => i.player === id)?.reason;
            const parts = row({
              compact,
              dragging: dragging === id,
              dropTarget:
                dropIndex !== index || dragIndex === index
                  ? "none"
                  : dropIndex < dragIndex
                    ? "above"
                    : "below",
            });
            return (
              <li
                key={id}
                className={parts.base()}
                draggable={armed === id}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", id);
                  setDragging(id);
                }}
                onDragOver={(e) => {
                  if (dragging === null) return;
                  e.preventDefault();
                  setDropIndex(index);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging !== null && dragging !== id) {
                    onMove(dragging, index);
                  }
                  endDrag();
                }}
                onDragEnd={endDrag}
              >
                <button
                  type="button"
                  data-handle={id}
                  aria-label={t("ui-lobby-players.drag", { name: label })}
                  className={parts.handle()}
                  onPointerDown={() => setArmed(id)}
                  onPointerUp={() => setArmed(null)}
                  onPointerLeave={() => setArmed(null)}
                  onLostPointerCapture={() => setArmed(null)}
                  onKeyDown={(e) => {
                    const to = index + (keyMoves[e.key] ?? 0);
                    if (to === index || to < 0 || to >= players.length) return;
                    e.preventDefault();
                    movedByKey.current = id;
                    onMove(id, to);
                  }}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-6.5"
                  >
                    <path
                      fill="currentColor"
                      d="M7 4h4v4H7zM13 4h4v4h-4zM7 10h4v4H7zM13 10h4v4h-4zM7 16h4v4H7zM13 16h4v4h-4z"
                    />
                  </svg>
                </button>
                <span className={parts.number()}>{n}</span>
                <input
                  defaultValue={name}
                  aria-label={t("ui-lobby-players.name", { n })}
                  aria-invalid={reason !== undefined}
                  title={reason && t(`ui-lobby-players.${reason}`)}
                  className={nameField({
                    compact,
                    invalid: reason !== undefined,
                  })}
                  onChange={(e) => onRename(id, e.target.value)}
                  onKeyDown={(e) => {
                    // Shift+Tab keeps the browser's order, so the keyboard
                    // still reaches every handle and remove button.
                    if (e.key === "Tab" && !e.shiftKey) {
                      const next = list.current?.querySelectorAll("input")[n];
                      if (!next && !add.current) return;
                      e.preventDefault();
                      if (next) next.select();
                      else add.current?.focus();
                    }
                    // Not a held key, nor the Enter that ends an accent.
                    if (
                      e.key === "Enter" &&
                      n === players.length &&
                      !e.repeat &&
                      !e.nativeEvent.isComposing
                    )
                      add.current?.click();
                  }}
                />
                <button
                  type="button"
                  aria-label={t("ui-lobby-players.remove", { name: label })}
                  className={parts.remove()}
                  onClick={() => onRemove(id)}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5.5"
                  >
                    <path
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.6}
                      strokeLinecap="round"
                      d="M6 6L18 18M18 6L6 18"
                    />
                  </svg>
                </button>
              </li>
            );
          })}
        </ol>

        {players.length < config.maxPlayers && (
          <button
            ref={add}
            type="button"
            className={addButton()}
            onClick={onAdd}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6 text-gold-260"
            >
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth={2.6}
                strokeLinecap="round"
                d="M5 12H19M12 5V19"
              />
            </svg>
            {t("ui-lobby-players.add")}
          </button>
        )}
      </div>
    </section>
  );
}

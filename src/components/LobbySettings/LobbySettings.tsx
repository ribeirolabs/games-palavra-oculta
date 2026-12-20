import { useId, type ReactNode } from "react";

import type { GameEndMode, ScreenMode, Settings } from "../../engine/types";
import { t } from "../../i18n";
import {
  ironButton,
  panel,
  row,
  segment,
  segmentGroup,
  stepper,
  toggle,
  tvStatus,
} from "./variants";

export interface LobbySettingsProps {
  settings: Settings;
  tvConnected: boolean;
  onChange: (settings: Partial<Settings>) => void;
  onOpenTv: () => void;
  /** More options, drawn at the bottom of the panel. */
  children?: ReactNode;
}

// The scope leaves these to the lobby (engine-lobby plan, Not included).
const choices = {
  turnSeconds: [30, 45, 60, 90],
  rounds: { start: 10, min: 1, step: 1 },
  points: { start: 50, min: 10, step: 10 },
  wrongGuesses: { min: 1, max: 5 },
  wrongLetters: { min: 1, max: 10 }, // above max is "Sem limite" (null)
} as const;

const gameEndStart: Record<GameEndMode["kind"], GameEndMode> = {
  rounds: { kind: "rounds", rounds: choices.rounds.start },
  points: { kind: "points", target: choices.points.start },
  endless: { kind: "endless" },
};

const screenModes: ScreenMode[] = ["single", "split"];

export function LobbySettings({
  settings,
  tvConnected,
  onChange,
  onOpenTv,
  children,
}: LobbySettingsProps) {
  const p = panel();
  const titleId = useId();
  const { gameEnd, maxWrongGuesses, maxWrongLetters } = settings;
  const letters = choices.wrongLetters;

  return (
    <section className={p.base()} aria-labelledby={titleId}>
      <div className={p.inner()}>
        <div className={p.header()}>
          <h2 id={titleId} className={p.title()}>
            {t("ui-lobby-settings.title")}
          </h2>
        </div>

        <Row label={t("ui-lobby-settings.gameEnd")}>
          {gameEnd.kind === "rounds" && (
            <Stepper
              label={t("ui-lobby-settings.roundsLabel")}
              value={gameEnd.rounds}
              onDecrease={
                gameEnd.rounds > choices.rounds.min
                  ? () =>
                      onChange({
                        gameEnd: {
                          kind: "rounds",
                          rounds: gameEnd.rounds - choices.rounds.step,
                        },
                      })
                  : undefined
              }
              onIncrease={() =>
                onChange({
                  gameEnd: {
                    kind: "rounds",
                    rounds: gameEnd.rounds + choices.rounds.step,
                  },
                })
              }
            />
          )}
          {gameEnd.kind === "points" && (
            <Stepper
              label={t("ui-lobby-settings.pointsLabel")}
              value={gameEnd.target}
              onDecrease={
                gameEnd.target > choices.points.min
                  ? () =>
                      onChange({
                        gameEnd: {
                          kind: "points",
                          target: gameEnd.target - choices.points.step,
                        },
                      })
                  : undefined
              }
              onIncrease={() =>
                onChange({
                  gameEnd: {
                    kind: "points",
                    target: gameEnd.target + choices.points.step,
                  },
                })
              }
            />
          )}
          <Segmented
            label={t("ui-lobby-settings.gameEnd")}
            size="md"
            options={(["rounds", "points", "endless"] as const).map((kind) => ({
              label: t(`ui-lobby-settings.${kind}`),
              selected: gameEnd.kind === kind,
              onSelect: () => onChange({ gameEnd: gameEndStart[kind] }),
            }))}
          />
        </Row>

        <Row label={t("ui-lobby-settings.turnTime")}>
          <Segmented
            label={t("ui-lobby-settings.turnTime")}
            size="lg"
            options={choices.turnSeconds.map((n) => ({
              label: t("ui-lobby-settings.seconds", { n }),
              selected: settings.turnSeconds === n,
              onSelect: () => onChange({ turnSeconds: n }),
            }))}
          />
        </Row>

        <Row label={t("ui-lobby-settings.screen")}>
          {settings.screenMode === "split" && (
            <div className={row().detail()}>
              <TvStatus connected={tvConnected} />
              <button
                type="button"
                className={ironButton({ shape: "wide" })}
                onClick={onOpenTv}
              >
                <ScreenIcon />
                {t("ui-lobby-settings.openTv")}
              </button>
            </div>
          )}
          <Segmented
            label={t("ui-lobby-settings.screen")}
            size="sm"
            options={screenModes.map((mode) => ({
              label: t(`ui-lobby-settings.${mode}`),
              selected: settings.screenMode === mode,
              onSelect: () => onChange({ screenMode: mode }),
            }))}
          />
        </Row>

        <Row label={t("ui-lobby-settings.wrongGuesses")}>
          <Stepper
            wide
            label={t("ui-lobby-settings.wrongGuesses")}
            value={maxWrongGuesses}
            onDecrease={
              maxWrongGuesses > choices.wrongGuesses.min
                ? () => onChange({ maxWrongGuesses: maxWrongGuesses - 1 })
                : undefined
            }
            onIncrease={
              maxWrongGuesses < choices.wrongGuesses.max
                ? () => onChange({ maxWrongGuesses: maxWrongGuesses + 1 })
                : undefined
            }
          />
        </Row>

        <Row label={t("ui-lobby-settings.wrongLetters")}>
          <Stepper
            wide
            label={t("ui-lobby-settings.wrongLetters")}
            value={maxWrongLetters ?? t("ui-lobby-settings.noLimit")}
            onDecrease={
              maxWrongLetters === null
                ? () => onChange({ maxWrongLetters: letters.max })
                : maxWrongLetters > letters.min
                  ? () => onChange({ maxWrongLetters: maxWrongLetters - 1 })
                  : undefined
            }
            onIncrease={
              maxWrongLetters === null
                ? undefined
                : () =>
                    onChange({
                      maxWrongLetters:
                        maxWrongLetters >= letters.max
                          ? null
                          : maxWrongLetters + 1,
                    })
            }
          />
        </Row>

        <Row label={t("ui-lobby-settings.hints")}>
          <Toggle
            label={t("ui-lobby-settings.hints")}
            on={settings.hints}
            onToggle={() => onChange({ hints: !settings.hints })}
          />
        </Row>

        <Row label={t("ui-lobby-settings.shop")}>
          <Toggle
            label={t("ui-lobby-settings.shop")}
            on={settings.shop}
            onToggle={() => onChange({ shop: !settings.shop })}
          />
        </Row>

        {children && <div className={p.more()}>{children}</div>}
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  const r = row();
  return (
    <div className={r.base()}>
      <div className={r.label()}>{label}</div>
      <div className={r.controls()}>{children}</div>
    </div>
  );
}

/** A missing `onDecrease` or `onIncrease` renders that button disabled. */
function Stepper({
  label,
  value,
  onDecrease,
  onIncrease,
  wide = false,
}: {
  label: string;
  value: number | string;
  onDecrease?: () => void;
  onIncrease?: () => void;
  wide?: boolean;
}) {
  const s = stepper({ wide, text: typeof value === "string" });
  return (
    <div role="group" aria-label={label} className={s.base()}>
      <button
        type="button"
        aria-label={t("ui-lobby-settings.decrease")}
        className={ironButton()}
        disabled={!onDecrease}
        onClick={onDecrease}
      >
        <StrokeIcon d="M5 12H19" />
      </button>
      <div className={s.value()} aria-live="polite">
        {value}
      </div>
      <button
        type="button"
        aria-label={t("ui-lobby-settings.increase")}
        className={ironButton()}
        disabled={!onIncrease}
        onClick={onIncrease}
      >
        <StrokeIcon d="M5 12H19M12 5V19" />
      </button>
    </div>
  );
}

function Segmented({
  label,
  options,
  size,
}: {
  label: string;
  options: { label: string; selected: boolean; onSelect: () => void }[];
  size: "sm" | "md" | "lg";
}) {
  return (
    <div role="group" aria-label={label} className={segmentGroup()}>
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          aria-pressed={o.selected}
          className={segment({ selected: o.selected, size })}
          onClick={o.onSelect}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) {
  const s = toggle({ on });
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={s.base()}
      onClick={onToggle}
    >
      <span className={s.track()}>
        <span className={s.knob()} />
      </span>
      <span className={s.label()}>
        {t(on ? "ui-lobby-settings.on" : "ui-lobby-settings.off")}
      </span>
    </button>
  );
}

function TvStatus({ connected }: { connected: boolean }) {
  const s = tvStatus({ connected });
  return (
    <div className={s.base()}>
      <span className={s.dot()} />
      {t(
        connected
          ? "ui-lobby-settings.tvConnected"
          : "ui-lobby-settings.tvNotConnected",
      )}
    </div>
  );
}

function StrokeIcon({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      className="block flex-none stroke-cream-145"
    >
      <path
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d={d}
      />
    </svg>
  );
}

function ScreenIcon() {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      className="block flex-none fill-gold-260"
    >
      <path
        fillRule="evenodd"
        d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 7v8h14V7zM8 19.5h8V22H8z"
      />
    </svg>
  );
}

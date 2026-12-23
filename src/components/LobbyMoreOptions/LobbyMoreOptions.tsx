import { config, startingCards, tickSeconds } from "../../engine/config";
import type { Settings, ShopOption } from "../../engine/types";
import { t } from "../../i18n";
import { TickSeconds } from "../Segmented/TickSeconds";
import {
  chevron,
  priceLabel,
  prices,
  row,
  stepButton,
  stepper,
  summary,
} from "./variants";

// getting-cards.md: a streak is 3 to 5 correct letters. lobby.ts keeps its 3
// private, and config.streakLength.default is 3 only by coincidence.
const minStreakLength = 3;

// Assumed bounds (plan, confirmed by product-manager): 0 would make cards free.
const minPrice = 1;
const maxPrice = 20;

const shopOptions: ShopOption[] = ["defense", "common", "uncommon", "rare"];

export interface LobbyMoreOptionsProps {
  settings: Settings;
  onChange: (settings: Partial<Settings>) => void;
  /** Stories only; the lobby starts closed. */
  defaultOpen?: boolean;
}

/** The lobby's closed "Mais opções" section: how long the clock ticks, the starting cards, then shop prices, or the streak length without the shop. */
export function LobbyMoreOptions({
  settings,
  onChange,
  defaultOpen = false,
}: LobbyMoreOptionsProps) {
  const plain = row({ kind: "plain" });
  const r = row({ kind: settings.shop ? "prices" : "plain" });
  return (
    <details
      className="group"
      open={defaultOpen}
      onToggle={(event) => {
        const details = event.currentTarget;
        if (details.open)
          details.lastElementChild?.scrollIntoView({ block: "nearest" });
      }}
    >
      <summary className={summary()}>
        {t("ui-lobby-more-options.title")}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-6 flex-none"
        >
          <path
            className={chevron()}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 9l6 6 6-6"
          />
        </svg>
      </summary>
      {/* --pad is the page's padding, set by the lobby: opening scrolls to it. */}
      <div className="scroll-mb-(--pad)">
        <div className={plain.base()}>
          <div className={plain.label()}>{t("sound-timer.label")}</div>
          <div className={plain.controls()}>
            <TickSeconds
              value={tickSeconds(settings)}
              size="md"
              onChange={(seconds) => onChange({ tickSeconds: seconds })}
            />
          </div>
        </div>
        <div className={plain.base()}>
          <div className={plain.label()}>
            {t("ui-lobby-more-options.startingCards")}
          </div>
          <div className={plain.controls()}>
            <Stepper
              label={t("ui-lobby-more-options.startingCards")}
              value={startingCards(settings)}
              min={0}
              max={config.handSize}
              size="count"
              onChange={(cards) => onChange({ startingCards: cards })}
            />
          </div>
        </div>
        {settings.shop ? (
          <div className={r.base()}>
            <div className={r.label()}>{t("ui-lobby-more-options.prices")}</div>
            <div className={r.controls()}>
              <div className={prices()}>
                {shopOptions.map((option) => {
                  const name = t(`ui-lobby-more-options.${option}`);
                  return (
                    <div key={option}>
                      <div className={priceLabel()}>{name}</div>
                      <Stepper
                        label={t("ui-lobby-more-options.priceLabel", {
                          option: name,
                        })}
                        value={settings.shopPrices[option]}
                        min={minPrice}
                        max={maxPrice}
                        size="price"
                        onChange={(value) =>
                          onChange({
                            shopPrices: {
                              ...settings.shopPrices,
                              [option]: value,
                            },
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className={r.base()}>
            <div className={r.label()}>{t("ui-lobby-more-options.streak")}</div>
            <div className={r.controls()}>
              <Stepper
                label={t("ui-lobby-more-options.streak")}
                value={settings.streakLength}
                min={minStreakLength}
                max={config.streakLength.max}
                size="count"
                onChange={(streakLength) => onChange({ streakLength })}
              />
            </div>
          </div>
        )}
      </div>
    </details>
  );
}

// ponytail: ui-lobby-settings has its own stepper; merge them once both land.
function Stepper({
  label,
  value,
  min,
  max,
  size,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  size: "price" | "count";
  onChange: (value: number) => void;
}) {
  const s = stepper({ size });
  return (
    <div role="group" aria-label={label} className={s.base()}>
      <button
        type="button"
        aria-label={t("ui-lobby-more-options.decrease")}
        className={stepButton()}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <StepIcon d="M5 12H19" />
      </button>
      <div className={s.value()}>{value}</div>
      <button
        type="button"
        aria-label={t("ui-lobby-more-options.increase")}
        className={stepButton()}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <StepIcon d="M5 12H19M12 5V19" />
      </button>
    </div>
  );
}

function StepIcon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5.5 flex-none">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        d={d}
      />
    </svg>
  );
}

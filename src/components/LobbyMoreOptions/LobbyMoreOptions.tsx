import { config } from "../../engine/config";
import type { Settings, ShopOption } from "../../engine/types";
import { t } from "../../i18n";
import {
  chevron,
  priceLabel,
  row,
  stepButton,
  stepValue,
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

/** The lobby's closed "Mais opções" section: shop prices, or the streak length without the shop. */
export function LobbyMoreOptions({
  settings,
  onChange,
  defaultOpen = false,
}: LobbyMoreOptionsProps) {
  return (
    <details className="group" open={defaultOpen}>
      <summary className={summary()}>
        {t("ui-lobby-more-options.title")}
        <svg aria-hidden="true" viewBox="0 0 24 24" className={chevron()}>
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 9l6 6 6-6"
          />
        </svg>
      </summary>
      {settings.shop ? (
        <div className={row({ kind: "prices" })}>
          <div className="leading-11">{t("ui-lobby-more-options.prices")}</div>
          {shopOptions.map((option) => {
            const name = t(`ui-lobby-more-options.${option}`);
            return (
              <div key={option} className="flex flex-col items-center gap-1">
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
                      shopPrices: { ...settings.shopPrices, [option]: value },
                    })
                  }
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className={row({ kind: "streak" })}>
          <div>{t("ui-lobby-more-options.streak")}</div>
          <Stepper
            label={t("ui-lobby-more-options.streak")}
            value={settings.streakLength}
            min={minStreakLength}
            max={config.streakLength.max}
            size="streak"
            onChange={(streakLength) => onChange({ streakLength })}
          />
        </div>
      )}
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
  size: "price" | "streak";
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <button
        type="button"
        aria-label={t("ui-lobby-more-options.decrease")}
        className={stepButton()}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <StepIcon d="M5 12H19" />
      </button>
      <div className={stepValue({ size })}>{value}</div>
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

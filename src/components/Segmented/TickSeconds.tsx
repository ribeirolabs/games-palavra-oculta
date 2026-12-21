import { config } from "../../engine/config";
import { t } from "../../i18n";
import { Segmented, type SegmentedProps } from "./Segmented";

/** For how many last seconds the clock ticks, in the lobby and the game menu. */
export function TickSeconds({
  value,
  size,
  onChange,
}: {
  value: number;
  size: SegmentedProps["size"];
  onChange: (seconds: number) => void;
}) {
  return (
    <Segmented
      label={t("sound-timer.label")}
      size={size}
      options={config.tickSeconds.choices.map((n) => ({
        label: n === 0 ? t("sound-timer.off") : t("sound-timer.seconds", { n }),
        selected: value === n,
        onSelect: () => onChange(n),
      }))}
    />
  );
}

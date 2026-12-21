import type { VariantProps } from "tailwind-variants";

import { segment, segmentGroup } from "./variants";

export interface SegmentedProps {
  label: string;
  options: { label: string; selected: boolean; onSelect: () => void }[];
  size: NonNullable<VariantProps<typeof segment>["size"]>;
}

/** A few options side by side, with one chosen. */
export function Segmented({ label, options, size }: SegmentedProps) {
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

import type { ReactNode } from "react";

import type { PublicTimer } from "../../engine/types";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { adminMoment } from "./variants";

export interface AdminMomentProps {
  /** No ring when null. */
  timer: PublicTimer | null;
  now: number;
  /** The ring turns red at this many seconds or fewer. */
  warnSeconds?: number;
  title: ReactNode;
  /** No line when null. */
  subtitle: ReactNode;
  /** The subtitle warns, in red. */
  late?: boolean;
  /** The subtitle is grey. */
  paused?: boolean;
  /** The buttons at the right of the head. */
  actions?: ReactNode;
  /** Above the head, as the shop's round title. */
  banner?: ReactNode;
  /** Makes the moment a region with this name. */
  label?: string;
  /** Hides whatever is behind it. */
  opaque?: boolean;
  className?: string;
  /** It scrolls under the head. */
  children: ReactNode;
}

const s = adminMoment();

/**
 * A moment in the admin's center: a head that stays and a body that scrolls.
 * The body can use container queries on the center's width.
 */
export function AdminMoment({
  timer,
  now,
  warnSeconds,
  title,
  subtitle,
  late = false,
  paused = false,
  actions,
  banner,
  label,
  opaque = false,
  className,
  children,
}: AdminMomentProps) {
  const Root = label === undefined ? "div" : "section";
  const tone = late ? "late" : paused ? "paused" : "normal";
  return (
    <Root aria-label={label} className={s.root({ opaque, className })}>
      {banner && <div className={s.banner()}>{banner}</div>}
      <div className={s.head()}>
        {timer && (
          <CountdownRing
            timer={timer}
            now={now}
            size="xs"
            warnSeconds={warnSeconds}
            className={s.ring()}
          />
        )}
        <div className={s.text()}>
          <h2 className={s.title()}>{title}</h2>
          {subtitle !== null && (
            <p className={s.subtitle({ tone })}>{subtitle}</p>
          )}
        </div>
        {actions && <div className={s.actions()}>{actions}</div>}
      </div>
      <div className={s.scroll()}>
        <div className={s.body()}>{children}</div>
      </div>
    </Root>
  );
}

/**
 * A message with `{name}` in it: a long name is cut, never the words around it.
 * The name can take a line of its own, unless `oneLine`.
 */
export function NamedText({
  text,
  name,
  oneLine = false,
}: {
  text: string;
  name: string;
  oneLine?: boolean;
}) {
  const [before, after] = text.split("{name}");
  return (
    <span className={s.sentence({ oneLine })}>
      {before}
      <span data-cut title={name} className={s.name()}>
        {name}
      </span>
      {after}
    </span>
  );
}

import { ShopNotice } from "../../../animations/anim-shop-skip";
import { Shop } from "../../../components/Shop/Shop";
import { shop as shopStyles } from "../../../components/Shop/variants";
import { config } from "../../../engine/config";
import type { Phase, PublicView } from "../../../engine/types";
import { useRevealing } from "../../../hooks/useRevealing";
import { useNow } from "../../../hooks/useTicker";
import type { Moment } from "../../moment";

type ShopPhase = Extract<Phase, { kind: "shop" }>;

/** The shopping round, for the room to read: the host buys in the admin. */
const ShopMoment: Moment<PublicView> = ({ view }) => {
  // Before the return: it must be mounted when the notice arrives.
  const revealing = useRevealing(view);
  if (view.phase.kind !== "shop") return null;
  if (view.phase.nobodyCanBuy) return revealing ? null : <RestingNotice />;
  return <TvShop view={view} phase={view.phase} />;
};

export default ShopMoment;

function TvShop({ view, phase }: { view: PublicView; phase: ShopPhase }) {
  const now = useNow();
  const player = view.players.find((p) => p.id === phase.order[phase.index]);
  if (!player) return null;
  const full = player.hand.length >= config.handSize;
  return (
    <div className="absolute inset-0">
      <Shop
        player={player}
        prices={view.settings.shopPrices}
        option={full ? phase.option : null}
        bought={phase.bought}
        timer={view.countdown}
        now={now}
      />
    </div>
  );
}

/**
 * The "nobody can buy" notice at rest, the last frame of anim-shop-skip's
 * arrival, which plays over it until then. Drawn from the view, so a reload
 * shows it.
 */
export function RestingNotice() {
  return (
    <div className="absolute inset-0">
      <div className={shopStyles().backdrop()} />
      <ShopNotice />
    </div>
  );
}

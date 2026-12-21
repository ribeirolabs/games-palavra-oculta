import type { ValueIcon } from "../components/ValueIcons/icons";
import { ValueIconArt } from "../components/ValueIcons/ValueIcons";
import type { Box } from "./motion";

/**
 * A copy of the icon at `box`, its place beside "Palavra vale". Two nested boxes
 * move it, one across and one down, and a third holds its size and color.
 */
export function FlyingIcon({ icon, box }: { icon: ValueIcon; box: Box }) {
  return (
    <div
      data-part="flying-icon"
      className="absolute"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
    >
      <div className="size-full">
        <div className="size-full text-gold-260">
          <ValueIconArt icon={icon} />
        </div>
      </div>
    </div>
  );
}

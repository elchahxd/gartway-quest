import { ITEM_GRAPHICS } from '@gartway-quest/shared/graphics';
import { rasterFor } from './slots.ts';

/** Zeigt eine Item-Grafik aus dem gemeinsamen Paket. Der Text dazu steht immer daneben. */
export function ItemImage({ id, size = 160, alt }: { id: string; size?: number; alt?: string }) {
  const raster = rasterFor(`item-${id}`);
  if (raster) {
    return (
      <img
        className="item-image"
        src={raster.file}
        width={size}
        height={size}
        alt={alt ?? ''}
        aria-hidden={alt ? undefined : true}
      />
    );
  }
  const graphic = ITEM_GRAPHICS[id];
  if (!graphic) return null;
  return (
    <svg
      className="item-image"
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role={alt ? 'img' : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
      dangerouslySetInnerHTML={{ __html: graphic.svg }}
    />
  );
}

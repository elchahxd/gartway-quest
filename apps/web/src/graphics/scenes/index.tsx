import type { Scene } from '../../views/play/PlayFrame.tsx';
import { rasterFor } from '../slots.ts';
import { BASTEI_SCENE } from './BasteiScene.tsx';
import { BAUTZEN_SCENE } from './BautzenScene.tsx';
import { FREIBERG_SCENE } from './FreibergScene.tsx';
import { MEISSEN_SCENE } from './MeissenScene.tsx';

/**
 * Ruhige Landschaft in drei Ebenen für Orte, deren eigene Szene noch nicht
 * gezeichnet ist. Der Alternativtext kommt immer aus dem Inhaltspaket.
 */
const LANDSCAPE: Omit<Scene, 'label'> = {
  viewBox: '0 0 1200 260',
  back: (
    <>
      <rect width="1200" height="260" fill="var(--sky-200)" />
      <path
        d="M0 170c160-40 300-50 460-30s320 10 470-20 200-10 270 0v140H0Z"
        fill="var(--neighbor)"
      />
    </>
  ),
  middle: (
    <>
      <path d="M0 200c180-46 380-52 560-26s380 18 640-18v104H0Z" fill="var(--pine-300)" />
      <path d="M0 246c260-14 560-16 820-8s300 4 380-2v24H0Z" fill="var(--river)" />
      <path
        d="M380 244c140-6 280-6 400-2"
        stroke="var(--river-gloss)"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  front: <path d="M0 236c120-30 240-34 340-16 30 6 50 20 60 40H0Z" fill="var(--forest)" />,
};

/** Gezeichnete Szenen je Ort, Quelle für die App und das Illustrations-Manifest */
export const SCENE_ART: Record<string, Omit<Scene, 'label'>> = {
  bastei: BASTEI_SCENE,
  freiberg: FREIBERG_SCENE,
  bautzen: BAUTZEN_SCENE,
  meissen: MEISSEN_SCENE,
};

export function sceneFor(placeId: string, label: string): Scene {
  const raster = rasterFor(`scene-${placeId}`);
  if (raster) {
    const picture = (href: string) => (
      <image
        href={href}
        width={raster.width}
        height={raster.height}
        preserveAspectRatio="xMidYMid slice"
      />
    );
    return {
      viewBox: `0 0 ${raster.width} ${raster.height}`,
      label,
      back: picture(raster.layers?.back ?? raster.file),
      middle: raster.layers ? picture(raster.layers.middle) : null,
      front: raster.layers ? picture(raster.layers.front) : null,
    };
  }
  return { ...(SCENE_ART[placeId] ?? LANDSCAPE), label };
}

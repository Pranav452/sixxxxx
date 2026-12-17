import KitBShowcase from './KitBShowcase';

/**
 * /lab/kit-b — every KIT-B object on cream paper with a usage snippet.
 *   ?only=CrtTv      one object, zoomed (?zoom=2)
 *   ?demo=s01        a full 640×960 page composed only from KIT-B objects (spread-01 right page study)
 *                    (&scale=0.56 phone size, &tilt=-38 inside a 3D page-turn transform)
 *   ?demo=s08        the "PHOTO DUMP" page (spread-08 left) from ChromeText + CdDisc + ChromeCharm
 *   ?bake=wax|matchbook|matchbook-open|matchbox|cap|charm&scale=4   one object on a transparent page, for
 *                    baking textures:  node scripts/shot.mjs "<url>" out.png --w 520 --h 520 --transparent
 */
export default function Page() {
  return <KitBShowcase />;
}

import { CALM_CANNON_ART } from "@/assets/arcade/calm-cannon";
import type { ArtDef } from "@/assets/arcade/art";
import { CUSTOMER_LOOKS, MOODS, customerArt } from "@/assets/arcade/people";
import { PARCEL_TOWER_ART } from "@/assets/arcade/parcel-tower";
import { SHIFT_RUSH_ART } from "@/assets/arcade/shift-rush";
import { ArcadeArt } from "@/features/arcade/ArcadeArt";

const SETS: Record<string, Record<string, ArtDef>> = {
  "shift-rush": SHIFT_RUSH_ART,
  "parcel-tower": PARCEL_TOWER_ART,
  "calm-cannon": CALM_CANNON_ART,
};

/** /dev/arcade: every piece of arcade art on one page. */
export default function ArcadeArtPage() {
  return (
    <main className="p-6">
      <div className="grid w-fit grid-cols-8 gap-x-5 gap-y-3">
        {MOODS.flatMap((mood) => CUSTOMER_LOOKS.map((look) => <ArcadeArt key={mood + look} art={customerArt(look, mood)} size={110} />))}
      </div>
      {Object.entries(SETS).map(([game, set]) => (
        <section key={game} className="mt-8">
          <h2 className="text-xl font-extrabold">{game}</h2>
          <div className="mt-3 flex flex-wrap items-end gap-6">
            {Object.entries(set).map(([name, art]) => (
              <figure key={name} className="text-center text-xs font-bold">
                <ArcadeArt art={art} size={name === "cover" ? 420 : 110} className="overflow-hidden" />
                <figcaption className="mt-1">{name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

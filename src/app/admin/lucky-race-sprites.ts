import { raceVehicles } from "@/lib/lucky-race";

const vehicleSheet = "/illustrations/minigame/cao-va-cac-xe-dua.webp";
const sourceCell = 256;
const sourceColumns = 4;
const poses = 6;
export const spriteCell = 192;
export const spritePivot = .62;

let loading: Promise<HTMLCanvasElement | null> | undefined;

export function raceVehiclePortrait(vehicle: number) {
  const rows = Math.ceil(raceVehicles.length / sourceColumns);
  const column = vehicle % sourceColumns;
  const row = Math.floor(vehicle / sourceColumns);
  return {
    backgroundImage: `url("${vehicleSheet}")`,
    backgroundSize: `${sourceColumns * 100}% ${rows * 100}%`,
    backgroundPosition: `${column / (sourceColumns - 1) * 100}% ${row / (rows - 1) * 100}%`,
  };
}

export function loadRaceSprites() {
  if (loading) return loading;
  loading = new Promise(resolve => {
    const source = new Image();
    source.onload = () => {
      const atlas = document.createElement("canvas");
      atlas.width = poses * spriteCell;
      atlas.height = raceVehicles.length * spriteCell;
      const ctx = atlas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.imageSmoothingQuality = "high";

      for (let vehicle = 0; vehicle < raceVehicles.length; vehicle++) {
        const x = vehicle % sourceColumns * sourceCell;
        const y = Math.floor(vehicle / sourceColumns) * sourceCell;
        for (let pose = 0; pose < poses; pose++) {
          ctx.save();
          ctx.translate((pose + .5) * spriteCell, (vehicle + spritePivot) * spriteCell);
          ctx.rotate((pose % 3 - 1) * .28);
          ctx.scale(pose < 3 ? 1 : -1, 1);
          ctx.drawImage(source, x, y, sourceCell, sourceCell,
            -spriteCell / 2, -spriteCell * spritePivot, spriteCell, spriteCell);
          ctx.restore();
        }
      }
      resolve(atlas);
    };
    source.onerror = () => {
      loading = undefined;
      resolve(null);
    };
    source.src = vehicleSheet;
  });
  return loading;
}

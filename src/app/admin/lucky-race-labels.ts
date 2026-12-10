import type { PositionedCar } from "./lucky-race-effects";

export type LabelArea = { x: number; y: number; width: number; height: number };
type Bounds = Pick<LabelArea, "width" | "height">;
type NameTag = { text: string; width: number };
type Placement = { driver: PositionedCar; area: LabelArea; tag: NameTag };

function overlaps(a: LabelArea, b: LabelArea) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function placeDriverLabels(
  scene: Bounds, drivers: PositionedCar[], size: number, priority: number[], reserved: LabelArea[],
  height: number, measure: (name: string, maxWidth: number) => NameTag,
): Placement[] {
  const padding = 3;
  const gap = 2;
  const width = Math.max(1, scene.width - padding * 2);
  const rows = Math.max(1, Math.floor((scene.height - padding * 2 + gap) / (height + gap)));
  const maxColumns = Math.max(1, Math.floor(width / (scene.width < 460 ? 24 : 32)));
  const preferredWidth = Math.min(136, Math.max(70, scene.width * .08));
  const expectedColumns = Math.max(Math.ceil(width / preferredWidth), Math.ceil(drivers.length / rows));
  let slots: LabelArea[] = [];
  for (let columns = Math.min(maxColumns, expectedColumns); columns <= maxColumns; columns++) {
    const cellWidth = width / columns;
    slots = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const slot = { x: padding + column * cellWidth, y: padding + row * (height + gap),
          width: cellWidth - gap, height };
        if (!reserved.some(area => overlaps(area, slot))) slots.push(slot);
      }
    }
    if (slots.length >= drivers.length) break;
  }

  const featured = new Set(priority);
  const byIndex = new Map(drivers.map(driver => [driver.car.index, driver]));
  const order = [...Array.from(featured, index => byIndex.get(index)).filter(driver => driver !== undefined),
    ...drivers.filter(driver => !featured.has(driver.car.index))];
  const free = slots.slice();
  return order.map(driver => {
    const { car, point } = driver;
    const idealY = point.y - (driver.size ?? size) * .51 - height - gap;
    const choices = free.length ? free : slots;
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < choices.length; i++) {
      const slot = choices[i];
      const distance = Math.abs(slot.x + slot.width / 2 - point.x) + Math.abs(slot.y - idealY) * 1.45;
      if (distance < score) {
        best = i;
        score = distance;
      }
    }
    const slot = choices[best] ?? { x: padding, y: Math.max(padding, Math.min(scene.height - height - padding, idealY)), width, height };
    if (free.length) {
      free[best] = free[free.length - 1];
      free.pop();
    }
    const tag = measure(car.name, Math.max(1, Math.floor(slot.width)));
    const x = Math.max(slot.x, Math.min(slot.x + slot.width - tag.width, point.x - tag.width / 2));
    return { driver, tag, area: { x, y: slot.y, width: tag.width, height } };
  });
}

export function paintDriverLabels(
  ctx: CanvasRenderingContext2D, scene: Bounds, drivers: PositionedCar[], size: number,
  priority: number[], cache: Map<string, NameTag>, colors: string[], reserved: LabelArea[] = [],
) {
  if (!drivers.length) return;
  const compact = scene.width < 460;
  const font = scene.width < 400 ? 9 : compact ? 10 : 12;
  const height = font + 5;
  ctx.font = "700 " + font + "px system-ui";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const measure = (name: string, maxWidth: number) => {
    const key = font + "|" + maxWidth + "|" + name;
    const cached = cache.get(key);
    if (cached) return cached;
    const chars = Array.from(name);
    const padding = maxWidth < 34 ? 4 : 13;
    let text = name;
    while (chars.length > 1 && ctx.measureText(text).width + padding > maxWidth) {
      chars.pop();
      text = chars.join("") + "…";
    }
    const tag = { text, width: Math.min(maxWidth, Math.ceil(ctx.measureText(text).width) + padding) };
    cache.set(key, tag);
    return tag;
  };

  const featured = new Set(priority);
  const labels = placeDriverLabels(scene, drivers, size, priority, reserved, height, measure).reverse();
  ctx.lineWidth = compact ? .75 : 1;
  for (const { driver: { car, point, size: driverSize = size }, area } of labels) {
    const x = Math.max(area.x + 3, Math.min(area.x + area.width - 3, point.x));
    const below = area.y > point.y;
    const y = below ? area.y : area.y + area.height;
    const anchorY = point.y + driverSize * (below ? .21 : -.46);
    ctx.strokeStyle = colors[car.index % colors.length] + (featured.has(car.index) ? "df" : "82");
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(point.x, anchorY);
    ctx.stroke();
  }
  for (const { driver: { car }, area, tag } of labels) {
    ctx.fillStyle = featured.has(car.index) ? "#263322" : "#142820eb";
    ctx.beginPath();
    ctx.roundRect(area.x, area.y, area.width, area.height, 4);
    ctx.fill();
    const marked = area.width >= 34;
    if (marked) {
      ctx.fillStyle = colors[car.index % colors.length];
      ctx.beginPath();
      ctx.arc(area.x + 4, area.y + area.height / 2, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fff4d5";
    ctx.fillText(tag.text, area.x + (marked ? 8 : 2), area.y + area.height / 2 + .4, Math.max(1, area.width - (marked ? 10 : 4)));
  }
}

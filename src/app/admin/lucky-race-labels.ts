import type { PositionedCar } from "./lucky-race-effects";

export type LabelArea = { x: number; y: number; width: number; height: number };
type Bounds = Pick<LabelArea, "width" | "height">;
type NameTag = { text: string; width: number };
type Placement = { driver: PositionedCar; area: LabelArea; tag: NameTag };
type LabelOffset = { x: number; y: number; seenAt: number };
export type LabelMotion = { now: number; frameMs: number; offsets: Map<number, LabelOffset> };
const padding = 3;
const maxIdle = 280;
const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));

function overlaps(a: LabelArea, b: LabelArea) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function placeDriverLabels(
  scene: Bounds, drivers: PositionedCar[], size: number, priority: number[], reserved: LabelArea[],
  height: number, measure: (name: string, maxWidth: number) => NameTag, motion?: LabelMotion,
): Placement[] {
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
  const order = motion ? drivers
    : [...Array.from(featured, index => byIndex.get(index)).filter(driver => driver !== undefined),
      ...drivers.filter(driver => !featured.has(driver.car.index))];
  const free = slots.slice();
  const tagWidth = Math.max(1, Math.floor(slots[0]?.width ?? width));
  return order.map(driver => {
    const { car, point } = driver;
    const idealY = point.y - (driver.size ?? size) * .51 - height - gap;
    const previous = motion?.offsets.get(car.index);
    const recent = motion && previous && motion.now - previous.seenAt < maxIdle ? previous : undefined;
    const tag = measure(car.name, tagWidth);
    const choices = free.length ? free : slots;
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < choices.length; i++) {
      const slot = choices[i];
      const center = clamp(point.x, slot.x + tag.width / 2, slot.x + slot.width - tag.width / 2);
      const shift = recent ? Math.min(56, Math.abs(center - point.x - recent.x) + Math.abs(slot.y - point.y - recent.y)) * .65 : 0;
      const distance = Math.abs(center - point.x) + Math.abs(slot.y - idealY) * 1.45 + shift;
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
    const x = clamp(point.x - tag.width / 2, slot.x, slot.x + slot.width - tag.width);
    return { driver, tag, area: { x, y: slot.y, width: tag.width, height } };
  });
}

export function followDriverLabel(scene: Bounds, placement: Placement, motion: LabelMotion, reserved: LabelArea[]): LabelArea {
  const { driver: { car, point }, area } = placement;
  const previous = motion.offsets.get(car.index);
  const targetX = area.x + area.width / 2 - point.x;
  const targetY = area.y - point.y;
  // Smooth the offset from the car so the tag moves with the car while it changes slots.
  const amount = previous && motion.now - previous.seenAt < maxIdle
    ? Math.min(1 - Math.exp(-motion.frameMs / 105),
      motion.frameMs * .48 / Math.max(1, Math.hypot(targetX - previous.x, targetY - previous.y)))
    : 1;
  const x = previous ? previous.x + (targetX - previous.x) * amount : targetX;
  const y = previous ? previous.y + (targetY - previous.y) * amount : targetY;
  const eased = {
    ...area,
    x: clamp(point.x + x - area.width / 2, padding, scene.width - area.width - padding),
    y: clamp(point.y + y, padding, scene.height - area.height - padding),
  };
  const displayed = reserved.some(overlay => overlaps(eased, overlay)) ? area : eased;
  motion.offsets.set(car.index, { x: displayed.x + displayed.width / 2 - point.x,
    y: displayed.y - point.y, seenAt: motion.now });
  return displayed;
}

export function paintDriverLabels(
  ctx: CanvasRenderingContext2D, scene: Bounds, drivers: PositionedCar[], size: number,
  priority: number[], cache: Map<string, NameTag>, colors: string[], reserved: LabelArea[] = [], motion?: LabelMotion,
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
  const labels = placeDriverLabels(scene, drivers, size, priority, reserved, height, measure, motion).reverse();
  if (motion) {
    for (const label of labels) label.area = followDriverLabel(scene, label, motion, reserved);
  }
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

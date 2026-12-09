const artWidth = 950;
const artHeight = 535;
const trackWidth = .104;
export const trackHud = { x: .64, y: .55 };

// Centerline positions on the artwork, starting at the finish gate.
const anchors: [number, number][] = [
  [620, 408], [674, 408], [728, 401], [776, 378], [815, 341], [840, 295], [852, 250], [852, 203],
  [835, 155], [806, 120], [770, 94], [728, 84], [687, 94], [646, 126], [610, 160], [558, 177],
  [514, 163], [475, 131], [435, 90], [392, 64], [348, 66], [307, 91], [274, 125], [236, 151],
  [196, 163], [154, 165], [116, 181], [88, 211], [75, 250], [78, 288], [92, 325], [118, 360],
  [155, 387], [196, 398], [238, 385], [271, 356], [303, 320], [342, 288], [381, 276], [422, 290],
  [458, 325], [486, 361], [521, 391], [566, 407],
];

type Scene = { width: number; height: number };

function interpolate(a: number, b: number, c: number, d: number, t: number) {
  const position = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const tangent = .5 * (c - a + t * (2 * (2 * a - 5 * b + 4 * c - d) + 3 * t * (3 * (b - c) + d - a)));
  return [position, tangent];
}

function centerAt(parameter: number) {
  const length = anchors.length;
  const index = Math.floor(parameter);
  const t = parameter - index;
  const a = anchors[(index + length - 1) % length];
  const b = anchors[index % length];
  const c = anchors[(index + 1) % length];
  const d = anchors[(index + 2) % length];
  const [x, dx] = interpolate(a[0], b[0], c[0], d[0], t);
  const [y, dy] = interpolate(a[1], b[1], c[1], d[1], t);
  return { x, y, dx, dy };
}

// Give equal steps in lap progress equal distance on the artwork, including through chicanes.
const subdivisions = 16;
const samples = anchors.length * subdivisions;
const distanceAt = [0];
for (let i = 1, previous = centerAt(0); i <= samples; i++) {
  const current = centerAt(i / subdivisions);
  distanceAt.push(distanceAt[i - 1] + Math.hypot(current.x - previous.x, current.y - previous.y));
  previous = current;
}
const distance = distanceAt[samples];
const evenParameters = [0];
for (let i = 1, segment = 1; i < samples; i++) {
  const goal = distance * i / samples;
  while (distanceAt[segment] < goal) segment++;
  const fraction = (goal - distanceAt[segment - 1]) / (distanceAt[segment] - distanceAt[segment - 1]);
  evenParameters.push((segment - 1 + fraction) / subdivisions);
}
evenParameters.push(anchors.length);

export const cityCrosswalks = [6, 13, 19, 25, 29, 36].map(index => distanceAt[index * subdivisions] / distance);

export function trackAt({ width, height }: Scene, progress: number, lane: number) {
  const index = (((progress % 1) + 1) % 1) * samples;
  const step = Math.floor(index);
  const parameter = evenParameters[step] + (evenParameters[step + 1] - evenParameters[step]) * (index - step);
  const { x, y, dx, dy } = centerAt(parameter);
  const length = Math.hypot(dx, dy);
  const lateral = artHeight * trackWidth * lane * .43 / length;
  return {
    x: (x - dy * lateral) / artWidth * width,
    y: (y + dx * lateral) / artHeight * height,
    vx: dx / artWidth * width, vy: dy / artHeight * height,
  };
}

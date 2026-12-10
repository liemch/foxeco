const artWidth = 950;
const artHeight = 535;
const trackWidth = .084;
export const trackHud = { x: .70, y: .625 };

// Centerline positions on the artwork, starting at the finish gate.
const anchors: [number, number][] = [
  [610, 432], [654, 432], [698, 432], [739, 425], [778, 409], [813, 384], [839, 352], [857, 316],
  [866, 277], [865, 230], [851, 191], [830, 166], [803, 151], [770, 150], [737, 171], [715, 205],
  [696, 234], [666, 254], [632, 255], [604, 234], [587, 203], [579, 170], [573, 134], [562, 108],
  [550, 90], [525, 81], [501, 86], [482, 103], [469, 132], [462, 165], [454, 199], [443, 224],
  [425, 237], [400, 239], [377, 226], [363, 201], [355, 169], [350, 138], [342, 105], [326, 83],
  [304, 63], [276, 54], [249, 55], [221, 68], [198, 89], [183, 120], [171, 150], [154, 178],
  [124, 188], [95, 197], [74, 215], [62, 236], [57, 262], [58, 289], [68, 322], [88, 351],
  [117, 378], [151, 401], [189, 419], [227, 428], [268, 427], [296, 416], [318, 393], [343, 363],
  [369, 336], [401, 322], [429, 325], [455, 340], [477, 368], [496, 399], [518, 420], [554, 432],
  [580, 432],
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

export const cityCrosswalks = [8, 13, 19, 29, 38, 47, 54, 60, 65].map(index => distanceAt[index * subdivisions] / distance);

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

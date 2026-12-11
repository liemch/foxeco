const artWidth = 950;
const artHeight = 535;
const trackWidth = .084;

// The finish gate sits at the end of the lower straight.
const anchors: [number, number][] = [
  [738, 412], [773, 411], [814, 402], [846, 378], [867, 346], [877, 311], [877, 274], [876, 228],
  [877, 187], [869, 151], [852, 121], [828, 95], [794, 75], [758, 66], [710, 65], [666, 66],
  [620, 71], [579, 91], [542, 116], [506, 132], [469, 138], [430, 136], [393, 123], [357, 103],
  [325, 83], [287, 68], [250, 65], [208, 65], [170, 70], [135, 84], [106, 107], [87, 130],
  [75, 156], [67, 192], [66, 233], [67, 275], [69, 318], [79, 349], [97, 375], [126, 398],
  [160, 410], [195, 412], [239, 412], [286, 412], [333, 412], [380, 412], [427, 412], [474, 412],
  [521, 412], [568, 412], [615, 412], [662, 412], [709, 412],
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

// Give equal steps in lap progress equal distance on the artwork, including through turns.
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

const progressAtAnchor = (index: number) => distanceAt[index * subdivisions] / distance;
export const cityCrosswalks = [4, 11, 16, 21, 32, 36, 38, 41].map(progressAtAnchor);
export const trackRamps = [7, 26, 43].map(progressAtAnchor);
export const finishStraightStart = progressAtAnchor(45);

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

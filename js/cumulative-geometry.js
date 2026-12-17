// Geometria della vista cumulativa di The Clouded Issue.
const CUMULATIVE_GEOMETRY = (() => {
  const center = 400;
  const radii = [92, 170, 248, 320];
  const inkTolerance = 0.01;
  const axes = [
    { key: 'ambiente', name: 'AMBIENTE', x: 0, y: -1, dx: 0, dy: -10, labelX: center, labelY: 37 },
    { key: 'salute', name: 'SALUTE E VIVIBILITÀ', lines: ['SALUTE', 'E VIVIBILITÀ'], x: 1, y: 0, dx: 10, dy: 6, labelX: 776, labelY: center, rotation: 90 },
    { key: 'energia', name: 'ENERGIA E SERVIZI', lines: ['ENERGIA', 'E SERVIZI'], x: 0, y: 1, dx: 0, dy: 23, labelX: center, labelY: 779 },
    { key: 'economia', name: 'ECONOMIA E COMUNITÀ', lines: ['ECONOMIA', 'E COMUNITÀ'], x: -1, y: 0, dx: -10, dy: 6, labelX: 24, labelY: center, rotation: -90 },
  ];
  function point(axis, radius) {
    return { x: center + axis.x * radius, y: center + axis.y * radius };
  }

  function scenarioDistances(scenario) {
    return axes.map(axis => {
      const index = scenario[axis.key] - 1;
      const lower = Math.floor(index);
      return radii[lower] + (radii[Math.ceil(index)] - radii[lower]) * (index - lower);
    });
  }

  function scenarioSignature(scenario) {
    return axes.map(axis => scenario[axis.key]).join(',');
  }

  function buildInkOffsets(records) {
    const groups = new Map();
    for (const record of records) {
      const key = scenarioSignature(record);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record.id);
    }
    const offsets = new Map();
    for (const ids of groups.values()) {
      if (ids.length < 2) continue;
      ids.sort().forEach((id, index) => offsets.set(id, 2 * index / (ids.length - 1) - 1));
    }
    return offsets;
  }

  function inkNoise(id) {
    let seed = 2166136261;
    for (const character of id) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 0x80000000 - 1;
    };
  }

  function inkVariation(limit, offset, noise) {
    const tolerance = inkTolerance * radii.at(-1);

    // Lo scarto è proporzionato al raggio del grafico e resta entro il cerchio dello scenario.
    return position => {
      const x = position.x - center;
      const y = position.y - center;
      const radius = Math.hypot(x, y);
      let radial = offset === undefined ? 0.78 * noise() : 0.86 * offset + 0.12 * noise();
      if (Math.abs(radius - limit) < 1e-8) radial = (radial - 1) / 2;
      const tangent = 0.18 * noise();
      const shiftedX = x + tolerance * (x * radial - y * tangent) / radius;
      const shiftedY = y + tolerance * (y * radial + x * tangent) / radius;
      const scale = Math.min(1, limit / Math.hypot(shiftedX, shiftedY));
      return { x: center + scale * shiftedX, y: center + scale * shiftedY };
    };
  }

  function splinePoints(distances, vary, samplesPerSpan = 12) {
    const apices = axes.map((axis, index) => {
      const varied = vary(point(axis, distances[index]));
      return point(axis, (varied.x - center) * axis.x + (varied.y - center) * axis.y);
    });
    const apexRadii = apices.map(({ x, y }) => Math.hypot(x - center, y - center));
    const knots = apexRadii.flatMap((radius, index) => [
      radius,
      0.63 * Math.hypot(radius, apexRadii[(index + 1) % apexRadii.length]),
    ]);

    // Spline periodica di Hermite in coordinate polari. Le tangenti monotone
    // mantengono ogni tratto entro i raggi dei nodi che collega.
    const slopes = knots.map((radius, index) => knots[(index + 1) % knots.length] - radius);
    const tangents = slopes.map((after, index) => {
      const before = slopes[(index + knots.length - 1) % knots.length];
      return before * after > 0 ? 2 * before * after / (before + after) : 0;
    });
    const angleStep = 360 / knots.length;
    const samples = [];
    for (const [index, from] of knots.entries()) {
      const next = (index + 1) % knots.length;
      const to = knots[next];
      for (let step = 0; step < samplesPerSpan; step++) {
        const t = step / samplesPerSpan;
        const u = 1 - t;
        const radius = u * u * ((1 + 2 * t) * from + t * tangents[index])
          + t * t * ((3 - 2 * t) * to - u * tangents[next]);
        const angle = -90 + (index + t) * angleStep;
        samples.push(polarPoint(angle, radius));
      }
    }
    return samples;
  }

  function polarPoint(angle, radius) {
    const radians = angle * Math.PI / 180;
    return { x: center + radius * Math.cos(radians), y: center + radius * Math.sin(radians) };
  }

  return { center, radii, axes, point, polarPoint, scenarioDistances,
    buildInkOffsets, inkNoise, inkVariation, splinePoints };
})();

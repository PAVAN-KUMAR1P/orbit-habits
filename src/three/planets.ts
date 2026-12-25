import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  Group,
  Mesh,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { HabitColor } from '../types';
import { NOISE } from './noise';

type Look = 'gas' | 'rock' | 'terran' | 'ice';
const LOOKS: Look[] = ['gas', 'rock', 'terran', 'ice'];

/** Surface colors: main, shade, highlight, air. Each habit color is a kind of world. */
const WORLDS: Record<HabitColor, { look: Look; colors: [string, string, string, string] }> = {
  marigold: { look: 'gas', colors: ['#dcb57c', '#9a6a3a', '#fbeccb', '#ffd9a0'] },
  lagoon: { look: 'gas', colors: ['#3d68d6', '#1a2f86', '#a9c6ff', '#74a4ff'] },
  plum: { look: 'gas', colors: ['#8a6fcb', '#43307f', '#dccbff', '#b79bff'] },
  coral: { look: 'rock', colors: ['#c4623a', '#6b2c1b', '#efb48c', '#ff9f74'] },
  rose: { look: 'rock', colors: ['#c98d86', '#7a4644', '#f8e2d9', '#ffc4bd'] },
  leaf: { look: 'terran', colors: ['#4d8f4c', '#0f3f74', '#cbb98a', '#79c4ff'] },
  teal: { look: 'ice', colors: ['#86cfd4', '#3b8c9d', '#ecfcfb', '#a6f1f5'] },
};

const VERTEX = /* glsl */ `
  varying vec3 surface, facing;
  void main() {
    surface = normalize(position);
    facing = normalize(mat3(modelViewMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SURFACE = /* glsl */ `
  uniform vec3 main_, shade, highlight, air, sun;
  uniform float look, seed, spin, lit, clock, relief;
  uniform int detail;
  varying vec3 surface, facing;
  ${NOISE}

  vec2 craters(vec3 p, float scale) {
    vec3 cell = floor(p * scale);
    vec3 f = fract(p * scale);
    float bowl = 0.0, rim = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 step_ = vec3(x, y, z);
      vec3 traits = hash3(cell + step_ + seed);
      if (traits.x > 0.42) continue;
      float size = 0.16 + traits.y * 0.3;
      float away = length(step_ + hash3(cell + step_ + seed + 5.0) - f) / size;
      bowl = max(bowl, 1.0 - smoothstep(0.55, 0.95, away));
      rim = max(rim, smoothstep(0.75, 1.0, away) * (1.0 - smoothstep(1.0, 1.35, away)));
    }
    return vec2(bowl, rim);
  }

  void main() {
    float s = sin(spin), c = cos(spin);
    vec3 p = vec3(c * surface.x + s * surface.z, surface.y, -s * surface.x + c * surface.z);
    vec3 q = p + seed * 3.7;
    vec3 color;
    float height = 0.0;
    float shine = 0.0;

    if (look < 0.5) {
      // Gas giant: bands stirred by turbulence, and one long-lived storm.
      float stir = fbm(vec3(q.x * 2.2, q.y * 5.5, q.z * 2.2), detail) - 0.5;
      float curl = fbm(vec3(q.x * 5.0, q.y * 13.0, q.z * 5.0) + stir * 3.0, detail) - 0.5;
      float at = p.y * 4.6 + stir * 1.25 + curl * 0.42;
      float bands = fbm(vec3(at * 1.9, seed * 9.0, 2.0), 4);
      color = mix(shade, main_, smoothstep(0.28, 0.58, bands));
      color = mix(color, highlight, smoothstep(0.54, 0.80, bands + curl * 0.32));
      vec3 storm = vec3(0.74, -0.33, 0.58);
      float eye = length((p - storm) * vec3(1.0, 2.2, 1.0));
      color = mix(color, mix(highlight, shade, 0.35 + 0.5 * sin(eye * 34.0 - curl * 5.0)), (1.0 - smoothstep(0.14, 0.27, eye)) * 0.75);
      color *= 0.90 + curl * 0.5;
    } else if (look < 1.5) {
      // Rock: broad plains, craters, and dust in the low places.
      float land = fbm(q * 2.1, detail);
      float grain = fbm(q * 7.5, detail);
      vec2 big = craters(p, 2.6);
      vec2 small = craters(p + 9.0, 6.0);
      height = land * 0.9 + grain * 0.32 - big.x * 0.17 + big.y * 0.10 - small.x * 0.06 + small.y * 0.04;
      color = mix(shade, main_, smoothstep(0.30, 0.62, land + (grain - 0.5) * 0.4));
      color = mix(color, highlight, smoothstep(0.62, 0.88, grain + big.y * 0.25) * 0.6);
      color *= 1.0 - big.x * 0.22 - small.x * 0.12;
      color = mix(color, highlight * 1.08, smoothstep(0.90, 0.97, abs(p.y) + (grain - 0.5) * 0.12));
    } else if (look < 2.5) {
      // Living world: seas, coasts, dry highlands, ice caps, moving cloud.
      float land = fbm(q * 1.75 + (fbm(q * 3.6, 3) - 0.5) * 0.7, detail);
      float isLand = smoothstep(0.505, 0.535, land);
      vec3 sea = mix(shade * 0.55, shade * 1.45, smoothstep(0.34, 0.52, land));
      vec3 ground = mix(main_, highlight, smoothstep(0.58, 0.72, land + abs(p.y) * 0.12));
      color = mix(sea, ground, isLand);
      height = isLand * (land - 0.5) * 0.8;
      float ice = smoothstep(0.80, 0.88, abs(p.y) + (land - 0.5) * 0.35);
      color = mix(color, vec3(0.93, 0.97, 1.0), ice);
      float cloud = smoothstep(0.52, 0.76, fbm(vec3(q.x * 2.7 + clock * 0.012, q.y * 4.6, q.z * 2.7) + land * 0.9, detail));
      color = mix(color, vec3(1.0), cloud * 0.88);
      shine = (1.0 - isLand) * (1.0 - cloud) * (1.0 - ice);
    } else {
      // Ice giant: haze so deep that only faint bands show through.
      float haze = fbm(vec3(q.x * 1.3, q.y * 3.6, q.z * 1.3), detail);
      float veil = fbm(vec3(q.x * 3.0, q.y * 12.0, q.z * 3.0), detail);
      color = mix(shade, main_, smoothstep(0.22, 0.60, haze));
      color = mix(color, highlight, smoothstep(0.55, 0.85, veil) * 0.4 + smoothstep(0.55, 1.0, p.y) * 0.4);
    }

    // Relief, from how fast the height changes across neighbouring pixels.
    vec3 normal_ = normalize(facing);
    vec3 dx = dFdx(facing), dy = dFdy(facing);
    vec3 r1 = cross(dy, normal_), r2 = cross(normal_, dx);
    float area = dot(dx, r1);
    vec3 slope = sign(area) * (dFdx(height) * r1 + dFdy(height) * r2);
    normal_ = normalize(abs(area) * normal_ - slope * relief);

    float facingSun = dot(normal_, sun);
    float day = smoothstep(-0.10, 0.62, facingSun);
    float rim = 1.0 - max(normalize(facing).z, 0.0);
    float glare = pow(max(dot(reflect(-sun, normal_), vec3(0.0, 0.0, 1.0)), 0.0), 40.0) * shine;

    // A sleeping world keeps a trace of its color, so it can still be told apart.
    float gray = dot(color, vec3(0.3, 0.55, 0.15));
    color = mix(vec3(gray), color, mix(0.42, 1.0, lit));
    vec3 seen = color * (0.035 + day * mix(0.30, 1.22, lit)) + glare * 0.8 * lit;
    seen += air * pow(rim, 3.2) * smoothstep(-0.45, 0.5, dot(normalize(facing), sun)) * mix(0.16, 0.95, lit);
    // The deepest edge falls into shadow like a real limb.
    seen *= 1.0 - pow(rim, 7.0) * 0.55;
    gl_FragColor = vec4(1.0 - exp(-seen * 1.55), 1.0);
  }`;

/** Air glowing past the edge of the planet. */
const AIR = /* glsl */ `
  uniform vec3 air, sun;
  uniform float lit;
  varying vec3 surface, facing;
  void main() {
    vec3 n = normalize(facing);
    float edge = pow(clamp(-n.z * 2.05, 0.0, 1.0), 2.6);
    float side = smoothstep(-0.55, 0.7, dot(n, sun));
    gl_FragColor = vec4(air * edge * side * mix(0.10, 0.85, lit), 1.0);
  }`;

const RING_VERTEX = /* glsl */ `
  varying vec2 flat_;
  varying vec3 seat;
  void main() {
    flat_ = position.xy;
    seat = mat3(modelViewMatrix) * position / length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const RING = /* glsl */ `
  uniform vec3 main_, highlight, sun;
  uniform float lit;
  varying vec2 flat_;
  varying vec3 seat;
  ${NOISE}
  void main() {
    float r = length(flat_);
    float bands = fbm(vec3(r * 17.0, 1.0, 1.0), 4) * 0.7 + noise(vec3(r * 70.0, 3.0, 3.0)) * 0.3;
    float gap = smoothstep(0.0, 0.018, abs(r - 1.93) - 0.028);
    float ends = smoothstep(1.32, 1.42, r) * (1.0 - smoothstep(2.18, 2.28, r));
    // The planet's shadow falls across the ring.
    float behind = -dot(seat, sun);
    float off = length(seat + sun * behind);
    float shadow = behind > 0.0 ? smoothstep(0.93, 1.05, off) : 1.0;
    vec3 color = mix(main_, highlight, bands) * mix(0.26, 1.15, lit) * mix(0.07, 1.0, shadow);
    gl_FragColor = vec4(1.0 - exp(-color * 1.4), smoothstep(0.22, 0.72, bands) * ends * gap * 0.92);
  }`;

export interface PlanetSpec {
  color: HabitColor;
  hasRing: boolean;
}

export interface Planet {
  group: Group;
  /** Position and radius in pixels, y up. `sun` points at the light. */
  place(x: number, y: number, radius: number, sun: Vector3): void;
  setLight(lit: number): void;
  step(clock: number): void;
  dispose(): void;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const sphere = () => new SphereGeometry(1, 64, 48);

export function createPlanet({ color, hasRing }: PlanetSpec, index: number): Planet {
  const world = WORLDS[color];
  const [main, shade, highlight, air] = world.colors.map((hex) => new Color(hex).convertLinearToSRGB()) as [
    Color,
    Color,
    Color,
    Color,
  ];
  const uniforms = {
    main_: { value: main },
    shade: { value: shade },
    highlight: { value: highlight },
    air: { value: air },
    sun: { value: new Vector3(0, 0, 1) },
    look: { value: LOOKS.indexOf(world.look) },
    seed: { value: 1 + ((index * 2.37) % 7) },
    spin: { value: 0 },
    lit: { value: 0 },
    clock: { value: 0 },
    detail: { value: 4 },
    relief: { value: 0.1 },
  };

  const group = new Group();
  const geometry = sphere();
  const body = new Mesh(geometry, new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, uniforms }));
  const halo = new Mesh(
    geometry,
    new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: AIR,
      uniforms,
      side: BackSide,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  halo.scale.setScalar(1.13);
  halo.renderOrder = 1;
  const tilt = 0.32 + ((index * 0.41) % 0.3);
  body.rotation.z = -tilt;
  group.add(body, halo);

  const ring = hasRing
    ? new Mesh(
        new RingGeometry(1.3, 2.3, 128, 1),
        new ShaderMaterial({
          vertexShader: RING_VERTEX,
          fragmentShader: RING,
          uniforms,
          side: DoubleSide,
          transparent: true,
          depthWrite: false,
        }),
      )
    : null;
  if (ring) {
    ring.rotation.set(-1.27, -0.32, 0);
    ring.renderOrder = 2;
    group.add(ring);
  }

  return {
    group,
    place(x, y, radius, sun) {
      group.visible = radius > 0.6;
      group.position.set(x, y, 0);
      group.scale.setScalar(Math.max(radius, 0.001));
      uniforms.sun.value.copy(sun);
      // Fine detail only where there are pixels to show it.
      uniforms.detail.value = radius > 70 ? 7 : radius > 34 ? 5 : 3;
      // Bumps smaller than a pixel would only sparkle.
      uniforms.relief.value = clamp(radius / 900, 0.03, 0.13);
    },
    setLight(lit) {
      uniforms.lit.value = lit;
    },
    step(clock) {
      uniforms.clock.value = clock;
      uniforms.spin.value = clock * 0.055 + index;
    },
    dispose() {
      geometry.dispose();
      body.material.dispose();
      halo.material.dispose();
      ring?.geometry.dispose();
      ring?.material.dispose();
    },
  };
}

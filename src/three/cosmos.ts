import {
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { NOISE } from './noise';

/**
 * The sky and the black hole, drawn in one pass.
 *
 * Every pixel near the hole follows its light ray through curved space (the
 * Schwarzschild solution, in units of the event horizon's radius). Nothing about
 * the look is painted on: the arc over the top is the far side of the disk seen
 * through bent light, the thin inner line is light that went all the way round,
 * and the stars behind are pulled into arcs.
 */
export interface CosmosView {
  /** Middle of the hole in CSS pixels from the top left. */
  x: number;
  y: number;
  /** CSS pixels per event horizon radius. */
  unit: number;
  /** Angle of the disk: 0 is seen from above, a quarter turn is edge-on. */
  lean: number;
  roll: number;
  /** Outer edge of the disk. */
  reach: number;
  /** 0 to 1: how much the day has fed it. */
  heat: number;
  /** A short surge of light. */
  flare: number;
  /** The beams that shoot out on a complete day. */
  jets: number;
  /** Which way the viewer faces. */
  heading: number;
  pitch: number;
  clock: number;
}

export interface Cosmos {
  mesh: Mesh;
  update(view: CosmosView): void;
  resize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 place;
  void main() {
    place = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/** Gas and dust for the whole sky, drawn once into a picture when the app opens. */
const NEBULA = /* glsl */ `
  varying vec2 place;
  ${NOISE}
  void main() {
    float longitude = (place.x - 0.5) * 6.2831853;
    float latitude = (place.y - 0.5) * 3.1415927;
    vec3 dir = vec3(sin(longitude) * cos(latitude), sin(latitude), -cos(longitude) * cos(latitude));

    vec3 p = dir * 1.7;
    vec3 warp = vec3(fbm(p + 3.1, 4), fbm(p + 11.7, 4), fbm(p + 23.3, 4)) - 0.5;
    float gas = fbm(p * 1.4 + warp * 2.6, 7);
    float glow = fbm(p * 0.8 - warp * 1.5 + 40.0, 5);
    float dust = fbm(p * 3.2 + warp * 3.4 + 70.0, 7);

    // The band of our own galaxy, crossing the sky at an angle.
    float band = dir.y * 0.86 + dir.x * 0.42 + dir.z * 0.14 + warp.x * 0.55;
    float milky = exp(-band * band * 11.0);

    vec3 color = vec3(0.004, 0.006, 0.013);
    color += vec3(0.07, 0.11, 0.27) * pow(gas, 3.6) * 1.7;
    color += vec3(0.32, 0.12, 0.34) * pow(max(glow - 0.44, 0.0) * 2.0, 1.9) * gas * 1.25;
    color += vec3(0.05, 0.26, 0.30) * pow(max(warp.y + 0.02, 0.0) * 2.6, 2.0) * gas * 1.1;
    color += vec3(0.40, 0.17, 0.07) * pow(max(warp.z + 0.01, 0.0) * 2.7, 2.2) * glow * 1.3;
    color += (vec3(0.42, 0.36, 0.38) + warp * 0.3) * milky * pow(gas, 2.3) * 0.85;
    // Dark lanes of dust in front of it.
    color *= 1.0 - smoothstep(0.44, 0.70, dust) * (0.55 + milky * 0.4);
    gl_FragColor = vec4(max(color, 0.0), 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec2 screen, middle;
  uniform float unit, lean, roll, reach, heat, flare, jets, heading, pitch, clock, tangent, pixelAngle;
  uniform sampler2D nebula;
  varying vec2 place;
  ${NOISE}

  const float INNER = 2.7;
  const float TRACED = 9.0;

  mat2 turn(float angle) {
    float s = sin(angle), c = cos(angle);
    return mat2(c, -s, s, c);
  }

  // Points scattered through a grid that the sky cuts across, so sizes and brightness vary by themselves.
  vec3 stars(vec3 dir, float grid, float share, float power) {
    vec3 p = dir * grid;
    vec3 cell = floor(p);
    vec3 traits = hash3(cell);
    if (traits.x > share) return vec3(0.0);
    vec3 offset = (hash3(cell + 7.7) - 0.5) * 0.56;
    float away = length(fract(p) - 0.5 - offset);
    float size = max(pixelAngle * grid * 1.15, 0.018);
    float light = exp(-away * away / (size * size)) * (0.25 + traits.y * traits.y * power);
    light *= 0.82 + 0.18 * sin(clock * (0.7 + traits.z * 2.0) + traits.y * 60.0);
    return mix(vec3(1.0, 0.72, 0.48), vec3(0.62, 0.77, 1.0), traits.z) * light;
  }

  vec3 sky(vec3 dir) {
    dir.yz = turn(pitch) * dir.yz;
    dir.xz = turn(heading) * dir.xz;
    vec2 at = vec2(atan(dir.x, -dir.z) / 6.2831853 + 0.5, asin(clamp(dir.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    // The picture's left and right edges meet behind the viewer. A fixed level hides that seam.
    vec3 color = textureLod(nebula, at, 0.0).rgb;
    float crowd = 0.45 + dot(color, vec3(2.6));
    color += stars(dir, 30.0, 0.13, 5.0);
    color += stars(dir, 52.0, 0.20, 2.2);
    color += stars(dir, 105.0, 0.16 * crowd, 1.1);
    color += stars(dir, 190.0, 0.20 * crowd, 0.5);
    return color;
  }

  // Glowing gas from deep red through orange to blue-white.
  vec3 fire(float t) {
    vec3 color = mix(vec3(0.42, 0.05, 0.01), vec3(1.0, 0.36, 0.08), smoothstep(0.12, 0.5, t));
    color = mix(color, vec3(1.0, 0.74, 0.40), smoothstep(0.42, 0.85, t));
    color = mix(color, vec3(1.0, 0.95, 0.88), smoothstep(0.8, 1.35, t));
    return mix(color, vec3(0.78, 0.88, 1.0), smoothstep(1.4, 2.4, t));
  }

  vec4 disk(vec3 hit, float r, vec3 ray) {
    float edge = smoothstep(INNER, INNER + 0.35, r) * (1.0 - smoothstep(reach * 0.55, reach, r));
    if (edge <= 0.0) return vec4(0.0);

    // Inner gas laps outer gas. Two copies that fade over each other keep the streaks from winding up.
    float angle = atan(hit.z, hit.x);
    float pace = 3.4 * pow(r, -1.5);
    float streaks = 0.0;
    for (int i = 0; i < 2; i++) {
      float phase = fract(clock / 9.0 + float(i) * 0.5);
      float a = angle + pace * phase * 9.0;
      vec3 p = vec3(cos(a) * 2.1, sin(a) * 2.1, r * 3.6 + float(i) * 19.0);
      streaks += fbm(p, 4) * (1.0 - abs(phase * 2.0 - 1.0));
    }

    // The side that spins toward the viewer is brighter and bluer.
    vec3 spin = normalize(vec3(-hit.z, 0.0, hit.x));
    float beta = sqrt(0.5 / (r - 1.0));
    float doppler = sqrt(1.0 - beta * beta) / (1.0 + beta * dot(spin, ray));
    float redshift = sqrt(1.0 - 1.0 / r);

    float warmth = pow(INNER / r, 0.85) * doppler * redshift * 1.45;
    float gas = edge * (0.10 + 1.55 * pow(streaks, 2.1));
    float power = mix(0.34, 1.5, heat) + flare * 1.5;
    vec3 light = fire(warmth * mix(0.72, 1.05, heat)) * pow(doppler, 2.2) * gas * power * (0.55 + warmth);
    return vec4(light, clamp(gas * 1.5, 0.0, 0.94));
  }

  void main() {
    vec2 pixel = place * screen;
    vec2 centered = (pixel - screen * 0.5) / (screen.y * 0.5) * tangent;
    vec3 straight = normalize(vec3(centered, -1.0));

    vec3 light = vec3(0.0);
    float clear = 1.0;
    vec3 dir = straight;

    if (unit > 0.3) {
      vec2 p = (pixel - middle) / unit;
      float b = length(p);

      // Far from the hole the bend has a simple formula.
      float bend = 2.0 / max(b, 1.0) + 2.945 / max(b * b, 1.0);
      vec3 far = normalize(vec3(-p / max(b, 0.001) * tan(min(bend, 1.2)), -1.0));
      vec3 bent = far;

      if (b < TRACED) {
        mat2 rollBack = turn(roll);
        mat2 leanBack = turn(1.5707963 - lean);
        vec3 pos = vec3(rollBack * p, sqrt(max(100.0 - b * b, 1.0)));
        vec3 vel = vec3(0.0, 0.0, -1.0);
        pos.yz = leanBack * pos.yz;
        vel.yz = leanBack * vel.yz;

        vec3 momentum = cross(pos, vel);
        float h2 = dot(momentum, momentum);
        // Breaks up the rings that equal steps would leave.
        float jitter = 0.75 + 0.5 * hash(vec3(gl_FragCoord.xy, 1.0));

        for (int i = 0; i < 110; i++) {
          float r2 = dot(pos, pos);
          float r = sqrt(r2);
          if (r < 1.02) { clear = 0.0; break; }
          if (r > 10.2 && dot(pos, vel) > 0.0) break;
          float dt = clamp(0.13 * (r - 0.65), 0.035, 0.9);
          if (i == 0) dt *= jitter;
          vel -= 1.5 * h2 * pos / (r2 * r2 * r) * dt;
          vec3 next = pos + vel * dt;
          if (pos.y * next.y < 0.0) {
            vec3 hit = mix(pos, next, pos.y / (pos.y - next.y));
            float d = length(hit.xz);
            if (d > INNER && d < reach) {
              vec4 gas = disk(hit, d, normalize(vel));
              light += clear * gas.rgb;
              clear *= 1.0 - gas.a;
              if (clear < 0.02) break;
            }
          }
          pos = next;
        }
        vel.yz = vel.yz * leanBack;
        vel.xy = vel.xy * rollBack;
        bent = mix(normalize(vel), far, smoothstep(6.0, TRACED, b));
      }
      dir = normalize(bent + straight + vec3(0.0, 0.0, 1.0));

      // Light scattered in the lens, as in a photograph of something very bright.
      float bloom = (exp(-max(b - 2.4, 0.0) * 0.62) * 0.30 + exp(-b * 0.16) * 0.055) * smoothstep(1.6, 3.2, b);
      light += vec3(1.0, 0.52, 0.20) * bloom * (mix(0.16, 1.0, heat) + flare * 1.8);

      if (jets > 0.003) {
        vec2 q = turn(roll) * p;
        float along = abs(q.y);
        float width = 0.16 + along * 0.055;
        float beam = exp(-q.x * q.x / (width * width)) * exp(-along * 0.14) * smoothstep(1.2, 2.8, along);
        beam *= 0.62 + 0.55 * noise(vec3(q.x * 2.4, along * 1.2 - clock * 5.0, sign(q.y) * 9.0));
        light += vec3(0.42, 0.66, 1.0) * beam * jets * 1.15;
      }
    }

    vec3 color = light + (clear > 0.001 ? sky(dir) * clear : vec3(0.0));
    color = 1.0 - exp(-color * 1.35);
    // Less than one step of brightness, which hides banding in the dark parts.
    color += (hash(vec3(gl_FragCoord.xy, 3.0)) - 0.5) / 255.0;
    gl_FragColor = vec4(color, 1.0);
  }`;

function paintNebula(renderer: WebGLRenderer, width: number): WebGLRenderTarget {
  const target = new WebGLRenderTarget(width, width / 2, {
    depthBuffer: false,
    generateMipmaps: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
  });
  const material = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: NEBULA, depthTest: false });
  const plane = new Mesh(new PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  const scene = new Scene();
  scene.add(plane);
  renderer.setRenderTarget(target);
  renderer.render(scene, new OrthographicCamera());
  renderer.setRenderTarget(null);
  plane.geometry.dispose();
  material.dispose();
  return target;
}

/** Tangent of half the vertical field of view of the sky. */
const TANGENT = Math.tan((52 * Math.PI) / 360);

export function createCosmos(renderer: WebGLRenderer): Cosmos {
  const nebula = paintNebula(renderer, Math.min(window.innerWidth, window.innerHeight) < 600 ? 1024 : 2048);
  const uniforms = {
    screen: { value: new Vector2(1, 1) },
    middle: { value: new Vector2() },
    unit: { value: 0 },
    lean: { value: 0 },
    roll: { value: 0 },
    reach: { value: 7 },
    heat: { value: 0 },
    flare: { value: 0 },
    jets: { value: 0 },
    heading: { value: 0 },
    pitch: { value: 0 },
    clock: { value: 0 },
    tangent: { value: TANGENT },
    pixelAngle: { value: 0.001 },
    nebula: { value: nebula.texture },
  };
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  let height = 1;

  return {
    mesh,
    update({ x, y, ...rest }) {
      uniforms.middle.value.set(x, height - y);
      for (const [name, value] of Object.entries(rest)) uniforms[name as keyof typeof rest].value = value;
    },
    resize(width, nextHeight, pixelRatio) {
      height = nextHeight;
      uniforms.screen.value.set(width, height);
      uniforms.pixelAngle.value = (2 * TANGENT) / (height * pixelRatio);
    },
    dispose() {
      nebula.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three';

const COUNT = 520;
/** Specks live in this box and wrap around, so space never runs out in any direction. */
const BOX = new Vector3(40, 40, 44);

export interface Dust {
  points: Points;
  update(shift: Vector3, streak: number, shadow: Vector3): void;
  resize(aspect: number, height: number, pixelRatio: number): void;
  dispose(): void;
}

/** Specks of ice and rock near the viewer. They slide past on every move, which is what makes the depth felt. */
export function createDust(): Dust {
  const positions = Float32Array.from({ length: COUNT * 3 }, (_, i) => Math.random() * BOX.getComponent(i % 3));
  const sizes = Float32Array.from({ length: COUNT }, () => 0.012 + Math.random() ** 5 * 0.05);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('size', new BufferAttribute(sizes, 1));

  const uniforms = {
    box: { value: BOX },
    shift: { value: new Vector3() },
    aspect: { value: 1 },
    pixels: { value: 1 },
    streak: { value: 0 },
    /** Middle and radius of the hole's shadow, in halves of the screen's height. */
    shadow: { value: new Vector3() },
  };
  const material = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float size;
      uniform vec3 box, shift;
      uniform vec3 shadow;
      uniform float aspect, pixels, streak;
      varying float light;
      varying vec2 heading;
      void main() {
        vec3 at = mod(position + shift, box) - vec3(box.xy * 0.5, box.z);
        float depth = max(-at.z, 0.01);
        vec2 seen = at.xy / (depth * 0.488);
        // Nothing shines inside the black hole.
        float swallowed = smoothstep(shadow.z, shadow.z * 1.15, distance(seen, shadow.xy));
        gl_Position = vec4(seen.x / aspect, seen.y, 0.0, 1.0);
        float wanted = size * pixels / depth;
        float shown = clamp(wanted, 1.3, 9.0);
        light = min(wanted / shown, 1.0) * smoothstep(box.z, box.z * 0.6, depth) * smoothstep(0.6, 3.0, depth) * 0.8 * swallowed;
        // At speed each speck is drawn out along the way it moves.
        heading = normalize(seen + 0.0001);
        gl_PointSize = shown * (2.0 + streak * 9.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float streak;
      varying float light;
      varying vec2 heading;
      void main() {
        vec2 at = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
        float along = dot(at, heading);
        float across = dot(at, vec2(-heading.y, heading.x)) * (1.0 + streak * 7.0);
        float away = length(vec2(along, across));
        gl_FragColor = vec4(0.82, 0.89, 1.0, light * smoothstep(1.0, 0.1, away));
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = -5;

  return {
    points,
    update(shift, streak, shadow) {
      uniforms.shadow.value.copy(shadow);
      uniforms.shift.value.copy(shift);
      uniforms.streak.value = streak;
    },
    resize(aspect, height, pixelRatio) {
      uniforms.aspect.value = aspect;
      uniforms.pixels.value = (height * pixelRatio) / 0.976;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

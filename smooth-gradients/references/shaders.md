# Gradients in shaders (WebGL, WebGPU, three.js)

Use a shader when the gradient animates every frame. For a static background,
`scripts/smooth-gradient.js` is simpler.

## Rules

1. `precision highp float;` Mobile GPUs default to `mediump` in fragment
   shaders: about 10 bits of mantissa, which shows up as blocky steps.
2. Mix in Oklab, not sRGB.
3. Dither last: after tone mapping and sRGB encoding, right before output.
   Dithering in linear space and encoding afterwards gives uneven grain.
4. Intermediate render targets must be float (`HalfFloatType` or `RGBA16F`).
   An 8-bit target in the middle of a post chain bands, and dither at the end
   cannot undo that.
5. Keep the dither pattern still (no `uTime` in the noise) when the output
   will be recorded. Moving noise doubles bitrate and the encoder smears it.
   Live on screen, either works.

## GLSL (WebGL 1/2)

```glsl
precision highp float;
uniform vec2 uRes;
uniform vec3 uA;      // sRGB 0..1
uniform vec3 uB;      // sRGB 0..1
uniform float uDither; // 8-bit levels: 1 for screens, 2 for video

vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toGam(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

vec3 linToOklab(vec3 c) {
  vec3 lms = mat3(0.4122214708, 0.2119034982, 0.0883024619,
                  0.5363325363, 0.6806995451, 0.2817188376,
                  0.0514459929, 0.1073969566, 0.6299787005) * c;
  lms = pow(max(lms, 0.0), vec3(1.0 / 3.0));
  return mat3(0.2104542553, 1.9779984951, 0.0259040371,
              0.7936177850, -2.4285922050, 0.7827717662,
             -0.0040720468, 0.4505937099, -0.8086757660) * lms;
}
vec3 oklabToLin(vec3 c) {
  vec3 lms = mat3(1.0, 1.0, 1.0,
                  0.3963377774, -0.1055613458, -0.0894841775,
                  0.2158037573, -0.0638541728, -1.2914855480) * c;
  lms = lms * lms * lms;
  return mat3(4.0767416621, -1.2684380046, -0.0041960863,
             -3.3077115913, 2.6097574011, -0.7034186147,
              0.2309699292, -0.3413193965, 1.7076147010) * lms;
}

// Interleaved gradient noise (Jimenez 2014): no texture, even coverage.
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = smoothstep(0.0, 1.0, uv.y);
  vec3 lab = mix(linToOklab(toLin(uA)), linToOklab(toLin(uB)), t);
  vec3 col = toGam(clamp(oklabToLin(lab), 0.0, 1.0));
  // Triangular dither: two samples, zero mean, +-uDither levels. Same value
  // for R, G, B (mono grain).
  float n = ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + vec2(37.0, 17.0)) - 1.0;
  col += n * uDither / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
```

GLSL `mat3(...)` takes columns, which is why the matrices look transposed
next to the JS version.

## WGSL (WebGPU)

The dither line is the part that matters:

```wgsl
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715)))); }

// at the end of the fragment shader, after sRGB encoding:
let n = ign(pos.xy) + ign(pos.xy + vec2f(37.0, 17.0)) - 1.0;
color = vec4f(color.rgb + n * dither / 255.0, 1.0);
```

If the canvas is configured with an `-srgb` format, the GPU encodes after your
shader, so dither in linear space would be uneven. Use a non-srgb format
(`bgra8unorm`), encode yourself, then dither.

## three.js

- `renderer.outputColorSpace = THREE.SRGBColorSpace` (the default).
- `material.dithering = true` on every material that shows a large smooth
  surface (backgrounds, glows, gradient planes). It adds dither after encoding.
- With `EffectComposer`, create render targets with
  `type: THREE.HalfFloatType`, and end with `OutputPass`. Add a dither pass
  after it if you see bands.
- Fog and big emissive spheres band unless dithered.

## Checking

Screenshot the canvas at device resolution and run
`python3 scripts/band_check.py shot.png`. For animated shaders, record a few
seconds and check the video file.

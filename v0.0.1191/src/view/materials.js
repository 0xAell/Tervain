// Shared materials: terrain with procedural detail and lava glow, sea and river water, foliage that moves in the
// wind, and the lamps and windows that light at dusk.
import * as THREE from 'three'

export const shared = {
  time: { value: 0 },
  night: { value: 0 },
  wind: { value: new THREE.Vector2(0.8, 0.35) },
  sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
  sunColor: { value: new THREE.Color(1, 0.95, 0.85) },
  horizon: { value: new THREE.Color(0.7, 0.8, 0.9) },
  zenith: { value: new THREE.Color(0.3, 0.5, 0.8) },
  player: { value: new THREE.Vector3() },
}

export const NOISE_GLSL = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm3(vec2 p){ return vnoise(p)*0.55 + vnoise(p*2.07+7.1)*0.3 + vnoise(p*4.3+3.3)*0.15; }
`

export function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.time
    sh.uniforms.uNight = shared.night
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGlow = aGlow;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uNight;\nvarying float vGlow;\nvarying vec3 vWPos;\n' + NOISE_GLSL)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float camD = length(vWPos - cameraPosition);
        float fine = mix(1.0, 0.0, smoothstep(30.0, 140.0, camD));
        float mid = mix(1.0, 0.25, smoothstep(300.0, 1600.0, camD));
        float n1 = fbm3(vWPos.xz * 0.9);
        float n2 = fbm3(vWPos.xz * 0.11 + 3.0);
        float n3 = vnoise(vWPos.xz * 0.012);
        diffuseColor.rgb *= 0.84 + 0.3 * mix(0.5, n1, fine) ;
        diffuseColor.rgb *= 0.9 + 0.2 * mix(0.5, n2, mid);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.02, 0.9), (n3 - 0.5) * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.04, 0.035), clamp(vGlow * 1.4, 0.0, 0.85));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float flow = fbm3(vWPos.xz * 0.08 + vec2(uTime * 0.05, -uTime * 0.03));
        float crack = smoothstep(0.45, 0.75, fbm3(vWPos.xz * 0.35 + uTime * 0.02));
        totalEmissiveRadiance += vec3(1.0, 0.32, 0.06) * vGlow * (0.6 + 1.6 * flow + 1.5 * crack) * (1.0 + uNight * 0.6);`,
      )
  }
  return m
}

// Sea, rivers and lakes. The sea reads its depth from the world heightmap to fade and foam at the shore.
export function waterMaterial(heightTex, bounds, river = false) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: shared.time,
      uSun: shared.sunDir,
      uSunColor: shared.sunColor,
      uHorizon: shared.horizon,
      uZenith: shared.zenith,
      uNight: shared.night,
      uHeight: { value: heightTex },
      uBounds: { value: new THREE.Vector4(...bounds) },
      uRiver: { value: river ? 1 : 0 },
      uFogColor: { value: new THREE.Color() },
      uFogDensity: { value: 0.0001 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uTime; uniform vec3 uSun; uniform vec3 uSunColor; uniform vec3 uHorizon; uniform vec3 uZenith;
      uniform float uNight; uniform sampler2D uHeight; uniform vec4 uBounds; uniform float uRiver;
      uniform vec3 uFogColor; uniform float uFogDensity;
      varying vec3 vW;
      ${NOISE_GLSL}
      vec2 wave(vec2 p, vec2 d, float k, float a, float s){ float ph = dot(p, d) * k - uTime * s; return d * (a * k * cos(ph)); }
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p = vW.xz;
        float dist = length(vW - cameraPosition);
        float calm = mix(1.0, 0.35, uRiver);
        vec2 g = vec2(0.0);
        g += wave(p, normalize(vec2(1.0, 0.3)), 0.06, 0.35, 0.9);
        g += wave(p, normalize(vec2(-0.4, 1.0)), 0.11, 0.18, 1.3);
        g += wave(p, normalize(vec2(0.7, -0.8)), 0.23, 0.08, 1.9);
        g += wave(p, normalize(vec2(-0.9, -0.2)), 0.47, 0.035, 2.6);
        float fineFade = 1.0 - smoothstep(80.0, 900.0, dist);
        vec2 q = p * 0.35 + vec2(uTime * 0.18, uTime * 0.07);
        float e = 0.15;
        float nx = vnoise(q + vec2(e, 0.0)) - vnoise(q - vec2(e, 0.0));
        float nz = vnoise(q + vec2(0.0, e)) - vnoise(q - vec2(0.0, e));
        g += vec2(nx, nz) * 0.9 * fineFade;
        g *= calm * mix(0.35, 1.0, fineFade);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vW);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec3 R = reflect(-V, N);
        vec3 sky = mix(uHorizon, uZenith, clamp(R.y * 1.6, 0.0, 1.0));
        float depth = 6.0;
        if (uRiver < 0.5) {
          vec2 uv = (p - uBounds.xy) / uBounds.zw;
          depth = texture2D(uHeight, uv).r * 25.5;
        }
        vec3 deep = mix(vec3(0.015, 0.075, 0.11), vec3(0.02, 0.09, 0.1), uRiver);
        vec3 shallow = mix(vec3(0.08, 0.34, 0.36), vec3(0.12, 0.26, 0.2), uRiver);
        vec3 body = mix(shallow, deep, smoothstep(0.5, 14.0, depth));
        float light = clamp(uSun.y * 1.5 + 0.08, 0.06, 1.0) * (1.0 - uNight * 0.75);
        body *= light;
        vec3 col = mix(body, sky, fres * 0.85);
        float spec = pow(max(dot(R, normalize(uSun)), 0.0), 380.0) * 3.0 + pow(max(dot(R, normalize(uSun)), 0.0), 40.0) * 0.18;
        col += uSunColor * spec * (1.0 - uNight) * step(0.0, uSun.y);
        float foam = 0.0;
        if (uRiver < 0.5) {
          float f = vnoise(p * 0.6 + uTime * 0.3) * 0.5 + vnoise(p * 1.7 - uTime * 0.2) * 0.5;
          foam = smoothstep(1.6, 0.15, depth) * smoothstep(0.35, 0.75, f + 0.25 * sin(uTime * 1.3 - depth * 3.0));
        }
        col = mix(col, vec3(0.92) * light + 0.05, foam * 0.75);
        float alpha = mix(smoothstep(-0.1, 1.6, depth), 0.92, uRiver);
        alpha = max(alpha, fres * 0.5);
        float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, fogF);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.97));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  return m
}

// Wind sway for trees and grass. Height above the model's base sets how far a vertex moves.
export function swaying(material, amount = 1, grass = false) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.time
    sh.uniforms.uWind = shared.wind
    sh.uniforms.uPlayer = shared.player
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec2 uWind;\nuniform vec3 uPlayer;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec4 base = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            base = instanceMatrix * base;
          #endif
          vec3 wb = (modelMatrix * base).xyz;
          float hgt = max(transformed.y, 0.0);
          float phase = wb.x * 0.21 + wb.z * 0.17;
          float sway = sin(uTime * 1.6 + phase) * 0.6 + sin(uTime * 2.9 + phase * 1.7) * 0.25;
          float k = ${grass ? 'hgt * 0.32' : 'hgt * hgt * 0.0026'} * ${amount.toFixed(3)};
          transformed.xz += uWind * sway * k;
          ${
            grass
              ? `float pd = distance(wb.xz, uPlayer.xz);
          transformed.xz += normalize(wb.xz - uPlayer.xz + 0.001) * smoothstep(1.4, 0.2, pd) * hgt * 0.7;
          transformed *= 1.0 - smoothstep(38.0, 52.0, distance(wb.xz, cameraPosition.xz));`
              : ''
          }
        }`,
      )
  }
  return material
}

export function lampMaterial(color = 0xffb35c) {
  const m = new THREE.MeshStandardMaterial({ color: 0x2a2418, emissive: color, emissiveIntensity: 0.1, roughness: 0.6 })
  m.userData.lamp = true
  return m
}

export function solidMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 })
}

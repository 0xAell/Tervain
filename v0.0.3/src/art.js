import * as T from 'three';
import art from '../art/vale.json' with { type: 'json' };
import { paintWeights } from '../art/paint.mjs';

export const environment = art.environment;
export const pigment = (name) => art.swatches[name].color;
// Screen-space dithered camera-to-hero cutaway: (heroPxX, heroPxY, heroDepth - margin, radiusPx).
// Surpasses Gothic 3's foreground canopy/post camera blindness (bursts B06 & B07) at zero extra draw calls.
export const heroOcclude = { value: new T.Vector4(0, 0, 0, 0) };

export function finish(name) {
  const { color, finish, glow = 0 } = art.swatches[name];
  return {
    color,
    ...art.finishes[finish],
    flatShading: true,
    vertexColors: true,
    userData: { swatch: name },
    ...(glow ? { emissive: color, emissiveIntensity: glow } : {}),
  };
}

export function paintGeometry(geometry, name, matrix = new T.Matrix4(), bounds) {
  const positions = geometry.getAttribute('position'),
    normals = geometry.getAttribute('normal');
  geometry.computeBoundingBox();
  const box = bounds ?? geometry.boundingBox.clone().applyMatrix4(matrix);
  const span = Math.max(0.0001, box.max.y - box.min.y);
  const normalMatrix = new T.Matrix3().getNormalMatrix(matrix),
    v = new T.Vector3();
  const { color, glow = 0 } = art.swatches[name];
  const shade = paintWeights(color, glow),
    rgb = new Uint8Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const y = v.fromBufferAttribute(positions, i).applyMatrix4(matrix).y;
    const up = (v.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix).y + 1) * 0.5;
    rgb.set(shade(T.MathUtils.clamp((y - box.min.y) / span, 0, 1), up), i * 3);
  }
  geometry.setAttribute('color', new T.Uint8BufferAttribute(rgb, 3, true));
}

// Use model-space metres for the cuts and fibre. Derivative filtering fades detail at distance.
const surfacePatterns = {
  timber: `
    float vertical=step(abs(face.y),.57);
    float across=mix(p.x, mix(p.x,p.z,step(abs(face.z),abs(face.x))), vertical);
    float along=mix(p.z,p.y,vertical);
    float fiber=across*9.8+.19*sin(along*3.4+sin(across*4.7))+.07*sin(along*6.1);
    float nearView=1.-smoothstep(.085,.34,fwidth(fiber));
    diffuseColor.rgb*=1.+(.035*sin(fiber*6.283)+.023*sin(fiber*2.14))*nearView;`,
  mineral: `
    float band=p.y*5.1+p.x*.67-p.z*.43+.24*sin(p.x*2.6+p.z*1.8);
    float nearView=1.-smoothstep(.12,.45,fwidth(band));
    float fleck=smoothstep(.85,1.,sin(band*6.283));
    diffuseColor.rgb*=1.+(.062*fleck-.018)*nearView;`,
  shingle: `
    float row=p.y*4.1;
    float across=mix(p.x,p.z,step(abs(face.z),abs(face.x)))*1.75+.5*mod(floor(row),2.);
    vec2 f=fract(vec2(across,row)),aa=max(fwidth(vec2(across,row)),vec2(.006));
    float seam=1.-smoothstep(.007,.021+aa.x,min(f.x,1.-f.x));
    float lip=1.-smoothstep(.035,.066+aa.y,f.y);
    float tile=fract(sin(dot(floor(vec2(across,row)),vec2(63.1,141.3)))*1264.69);
    float visible=(1.-smoothstep(.14,.58,max(aa.x,aa.y)))*smoothstep(.23,.45,abs(face.y));
    diffuseColor.rgb*=mix(1.,.96+.10*tile-.14*seam-.20*lip,visible);`,
  thatch: `
    float x=mix(p.x,p.z,step(abs(face.z),abs(face.x)));
    float row=p.y*3.7, fiber=x*23.+.19*sin(row*2.5);
    float fade=1.-smoothstep(.12,.46,fwidth(fiber));
    float seam=(1.-smoothstep(.0,.12+fwidth(row),fract(row)))*(1.-smoothstep(.15,.5,fwidth(row)));
    diffuseColor.rgb*=1.+.038*cos(fiber*6.283)*fade-.085*seam;`,
  plaster: `
    float sweep=p.y*3.4+sin(p.x*2.9-p.z*2.7)*.35;
    float stipple=sin(p.x*13.7+p.z*11.3)*cos(p.y*12.1-p.x*5.4);
    float nearView=1.-smoothstep(.14,.48,length(fwidth(p.xz)));
    diffuseColor.rgb*=1.+(.022*sin(sweep*4.2)+.014*stipple)*nearView;`,
};

export function dressSurface(material, roofed = false, cutaway = false) {
  if (!material.isMeshStandardMaterial) return material;
  const s =
    material.userData.swatch ??
    (material.name.startsWith('Vale_')
      ? material.name.slice(5)
      : art.blender[material.name.replace(/^M_Tervain_/, '')]);
  const swatch = art.swatches[s];
  if (!swatch) return material;
  const physical = art.finishes[swatch.finish];
  material.roughness = physical.roughness;
  material.metalness = physical.metalness;
  if (
    material.name.startsWith('Vale_') &&
    !material.map &&
    (!material.vertexColors || material.userData.cel)
  )
    material.color.set(swatch.color);
  if (swatch.glow) {
    material.emissive.set(swatch.color);
    material.emissiveIntensity = swatch.glow;
  }
  material.flatShading = true;
  let pattern;
  if (roofed && (s === 'Shingle' || s === 'Slate')) pattern = 'shingle';
  else if (roofed && s === 'Thatch') pattern = 'thatch';
  else if (['Wood', 'WoodLight', 'WoodDark', 'Driftwood', 'Bark', 'BarkPine'].includes(s))
    pattern = 'timber';
  else if (
    ['Schist', 'Stone', 'StoneDark', 'Cobble', 'Sandstone', 'SandstoneDeep', 'Slate', 'SlateLight', 'CaveStone'].includes(
      s,
    )
  )
    pattern = 'mineral';
  else if (['Plaster', 'PlasterWarm'].includes(s)) pattern = 'plaster';
  if (!pattern && !cutaway) return material;
  const cacheTag = `vale-${pattern || 'plain'}${cutaway ? '-cut' : ''}`;
  material.customProgramCacheKey = () => cacheTag;
  material.onBeforeCompile = (shader) => {
    if (cutaway) {
      shader.uniforms.heroOcclude = heroOcclude;
      shader.fragmentShader =
        'uniform vec4 heroOcclude;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (heroOcclude.w > 0.0 && gl_FragCoord.w * heroOcclude.z > 1.0) {
            vec2 occludeDelta = (gl_FragCoord.xy - heroOcclude.xy) * vec2(1.0, 0.82);
            float occludeD2 = dot(occludeDelta, occludeDelta);
            float occludeR2 = heroOcclude.w * heroOcclude.w;
            if (occludeD2 < occludeR2) {
              float occludeCover = 1.0 - smoothstep(0.30 * heroOcclude.w, heroOcclude.w, sqrt(occludeD2));
              if (occludeCover > 0.02) {
                vec2 bayerCell = mod(floor(gl_FragCoord.xy), 4.0);
                float bayer = fract(dot(bayerCell, vec2(0.375, 0.125)) + 0.5 * mod(bayerCell.x + bayerCell.y, 2.0));
                if (bayer < occludeCover * 0.88) discard;
              }
            }
          }`,
        );
    }
    if (pattern) {
      const varyings = 'varying vec3 valePoint, valeFace;\n';
      shader.vertexShader =
        varyings +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvalePoint=position; valeFace=normal;',
        );
      shader.fragmentShader =
        varyings +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n{ vec3 p=valePoint, face=normalize(valeFace);' +
            surfacePatterns[pattern] +
            '}',
        );
    }
  };
  return material;
}

function createSkyDome(scene) {
  const uniforms = {
    horizon: { value: new T.Color(environment.mist) },
    zenith: { value: new T.Color(environment.sky) },
    sunTint: { value: new T.Color(environment.sun) },
    cloudTint: { value: new T.Color('#f7f5f0') },
    cloudDensity: { value: 0.36 },
    scatterStrength: { value: 0.24 },
    sunShafts: { value: 0.42 },
    sunDir: { value: new T.Vector3(-27, 48, 19).normalize() },
    night: { value: 0 },
    time: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon, zenith, sunTint, cloudTint, sunDir;
      uniform float night, time, cloudDensity, scatterStrength, sunShafts;
      varying vec3 vDir;
      float skyHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float skyNoise(vec2 p) {
        vec2 i = floor(p), u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(
          mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x),
          mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 1.45 + 0.08, 0.0, 1.0);
        vec3 sky = mix(horizon, zenith, pow(h, 0.72));
        vec3 sDir = normalize(sunDir);
        float sunDot = max(dot(d, sDir), 0.0);
        // Anisotropic Mie horizon scatter calibrated to Gothic 3 (B04) & Witcher 3 Remastered (C11) golden ridges.
        float horizonBand = exp(-abs(d.y) * 5.0) * pow(sunDot, 3.2) * (scatterStrength - 0.14 * night);
        float halo = pow(sunDot, 9.5) * (0.28 - 0.16 * night);
        float disc = smoothstep(0.9965, 0.9985, sunDot) * (0.55 - 0.25 * night);
        sky += sunTint * (horizonBand + halo + disc);
        // Drifting two-octave high-altitude cloud veils with sunward silver-gold rim lighting.
        if (d.y > 0.03) {
          vec2 uv = d.xz / (d.y + 0.28) * 1.65 + vec2(time * 0.0055, -time * 0.0024);
          float n1 = skyNoise(uv * 2.1);
          float n2 = skyNoise(uv * 4.7 + vec2(3.1, -1.7) + time * 0.003);
          float cloud = smoothstep(0.49, 0.84, n1 * 0.67 + n2 * 0.33) * smoothstep(0.03, 0.24, d.y);
          vec3 cloudBase = mix(mix(horizon, cloudTint, 0.62), vec3(0.20, 0.27, 0.37), night * 0.82);
          vec3 cloudRim = sunTint * (0.20 + 0.32 * pow(sunDot, 3.8)) * (1.0 - 0.55 * night);
          sky = mix(sky, cloudBase + cloudRim, cloud * max(0.08, cloudDensity - 0.14 * night));
          // Volumetric crepuscular sun-shafts fanning through cloud gaps (study C11, C13, C15, C17).
          float rayAngle = atan(d.x - sDir.x, d.y - sDir.y + 0.18);
          float rayBands = 0.5 + 0.5 * sin(rayAngle * 11.0 + time * 0.08);
          float shaftMask = (1.0 - cloud) * pow(sunDot, 4.5) * smoothstep(0.02, 0.38, d.y) * (1.0 - 0.82 * night);
          sky += sunTint * rayBands * shaftMask * sunShafts * 0.22;
        }
        if (night > 0.2 && d.y > 0.08) {
          vec2 cell = floor(d.xz / (d.y + 0.35) * 42.0);
          float rnd = skyHash(cell);
          float star = smoothstep(0.988, 0.999, rnd) * smoothstep(0.08, 0.35, d.y) * smoothstep(0.2, 0.85, night);
          sky += vec3(0.85, 0.91, 1.0) * star * 0.65;
        }
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(118, 24, 14), mat);
  // Render after opaque terrain/buildings (renderOrder 0) and before transparent passes so Early-Z skips occluded sky pixels.
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, uniforms };
}

// Preview turntables and the live Vale use the same exposure and light directions.
export function daylight(scene, renderer) {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const fill = new T.HemisphereLight(environment.skyFill, environment.groundFill, 1.48);
  const sun = new T.DirectionalLight(environment.sun, 1.98);
  sun.position.set(-27, 48, 19);
  const rim = new T.DirectionalLight(environment.rim, 0.46);
  rim.position.set(11, 12, -23);
  scene.add(fill, sun, rim);
  const skyDome = createSkyDome(scene);
  const daySky = scene.background.clone(), dayMist = scene.fog.color.clone(), dayFill = fill.color.clone();
  const dayGround = fill.groundColor.clone(), daySun = sun.color.clone(), dayRim = rim.color.clone();
  const dawnSky = new T.Color('#d6b194'), dawnMist = new T.Color('#e0bc9d'), dawnFill = new T.Color('#ffdeb8');
  const dawnGround = new T.Color('#6b5644'), dawnSun = new T.Color('#ffbd78'), dawnRim = new T.Color('#98b4d6');
  const goldSky = new T.Color('#c8865f'), goldMist = new T.Color('#d6966b'), goldFill = new T.Color('#ffc486');
  const goldGround = new T.Color('#5a4233'), goldSun = new T.Color('#ff984d'), goldRim = new T.Color('#ffbd7c');
  const duskSky = new T.Color('#283b50'), duskMist = new T.Color('#354a61'), duskFill = new T.Color('#8eb2e0');
  const duskGround = new T.Color('#2c353d'), duskSun = new T.Color('#89acd8'), duskRim = new T.Color('#7ca2ce');
  const dayPos = new T.Vector3(-27, 48, 19), dawnPos = new T.Vector3(24, 30, 24);
  const goldPos = new T.Vector3(-39, 21, 18), nightPos = new T.Vector3(-22, 34, -18);
  const realmProfile = {
    blend: 0,
    sky: daySky.clone(),
    mist: dayMist.clone(),
    fill: dayFill.clone(),
    ground: dayGround.clone(),
    sun: daySun.clone(),
    rim: dayRim.clone(),
    cloudTint: new T.Color('#f7f5f0'),
    cloudDensity: 0.36,
    scatter: 0.24,
    sunShafts: 0.42,
  };
  const applyRealmTint = (nightWeight = 0) => {
    const b = realmProfile.blend * (1 - nightWeight * 0.45);
    if (b > 0.001) {
      scene.background.lerp(realmProfile.sky, b);
      scene.fog.color.lerp(realmProfile.mist, b);
      fill.color.lerp(realmProfile.fill, b);
      fill.groundColor.lerp(realmProfile.ground, b);
      sun.color.lerp(realmProfile.sun, b);
      rim.color.lerp(realmProfile.rim, b);
    }
    skyDome.uniforms.cloudTint.value.copy(realmProfile.cloudTint);
    skyDome.uniforms.cloudDensity.value = realmProfile.cloudDensity;
    skyDome.uniforms.scatterStrength.value = realmProfile.scatter;
    skyDome.uniforms.sunShafts.value = realmProfile.sunShafts;
  };
  return {
    sun,
    skyDome: skyDome.mesh,
    setRealmAtmosphere(profile) {
      if (!profile) {
        realmProfile.blend = 0;
        realmProfile.cloudTint.set('#f7f5f0');
        realmProfile.cloudDensity = 0.36;
        realmProfile.scatter = 0.24;
        realmProfile.sunShafts = 0.42;
        return;
      }
      realmProfile.blend = T.MathUtils.clamp(Number(profile.blend) || 0, 0, 1);
      if (profile.sky) realmProfile.sky.set(profile.sky);
      if (profile.mist) realmProfile.mist.set(profile.mist);
      if (profile.fill) realmProfile.fill.set(profile.fill);
      if (profile.ground) realmProfile.ground.set(profile.ground);
      if (profile.sun) realmProfile.sun.set(profile.sun);
      if (profile.rim) realmProfile.rim.set(profile.rim);
      if (profile.cloudTint) realmProfile.cloudTint.set(profile.cloudTint);
      if (Number.isFinite(profile.cloudDensity)) realmProfile.cloudDensity = profile.cloudDensity;
      if (Number.isFinite(profile.scatter)) realmProfile.scatter = profile.scatter;
      if (Number.isFinite(profile.sunShafts)) realmProfile.sunShafts = profile.sunShafts;
    },
    setTime(seconds) {
      skyDome.uniforms.time.value = seconds;
    },
    setDusk(amount) {
      scene.background.lerpColors(daySky, duskSky, amount);
      scene.fog.color.lerpColors(dayMist, duskMist, amount);
      fill.color.lerpColors(dayFill, duskFill, amount);
      fill.groundColor.lerpColors(dayGround, duskGround, amount);
      sun.color.lerpColors(daySun, duskSun, amount);
      rim.color.lerpColors(dayRim, duskRim, amount);
      applyRealmTint(amount);
      sun.position.lerpVectors(dayPos, nightPos, amount);
      fill.intensity = T.MathUtils.lerp(1.48, 0.95, amount);
      sun.intensity = T.MathUtils.lerp(1.98, 0.23, amount);
      rim.intensity = T.MathUtils.lerp(0.46, 0.22, amount);
      skyDome.uniforms.horizon.value.copy(scene.fog.color);
      skyDome.uniforms.zenith.value.copy(scene.background);
      skyDome.uniforms.sunTint.value.copy(sun.color);
      skyDome.uniforms.sunDir.value.copy(sun.position).normalize();
      skyDome.uniforms.night.value = amount;
    },
    setSolarTime(hours, bellNight = 0) {
      const hour = ((hours % 24) + 24) % 24;
      const override = T.MathUtils.clamp(Number(bellNight) || 0, 0, 1);
      const daylightBand = T.MathUtils.smoothstep(hour, 4.9, 7.2) * (1 - T.MathUtils.smoothstep(hour, 18.0, 20.4));
      const night = Math.max(1 - daylightBand, override);
      const dawn = (1 - override) * T.MathUtils.smoothstep(hour, 4.7, 6.2) * (1 - T.MathUtils.smoothstep(hour, 6.5, 8.2));
      const golden = (1 - override) * T.MathUtils.smoothstep(hour, 15.6, 17.55) * (1 - T.MathUtils.smoothstep(hour, 18.1, 20.1));
      const warm = Math.min(1, dawn + golden);

      scene.background.copy(daySky).lerp(dawnSky, dawn).lerp(goldSky, golden).lerp(duskSky, night);
      scene.fog.color.copy(dayMist).lerp(dawnMist, dawn).lerp(goldMist, golden).lerp(duskMist, night);
      fill.color.copy(dayFill).lerp(dawnFill, dawn).lerp(goldFill, golden).lerp(duskFill, night);
      fill.groundColor.copy(dayGround).lerp(dawnGround, dawn).lerp(goldGround, golden).lerp(duskGround, night);
      sun.color.copy(daySun).lerp(dawnSun, dawn).lerp(goldSun, golden).lerp(duskSun, night);
      rim.color.copy(dayRim).lerp(dawnRim, dawn).lerp(goldRim, golden).lerp(duskRim, night);
      applyRealmTint(night);

      sun.position.copy(dayPos).lerp(dawnPos, dawn * 0.85).lerp(goldPos, golden * 0.9).lerp(nightPos, night * 0.75);
      fill.intensity = T.MathUtils.lerp(T.MathUtils.lerp(1.48, 1.32, warm), 0.92, night);
      sun.intensity = T.MathUtils.lerp(T.MathUtils.lerp(1.98, 1.72, golden * 0.85 + dawn * 0.55), 0.23, night);
      rim.intensity = T.MathUtils.lerp(T.MathUtils.lerp(0.46, 0.58, golden), 0.24, night);
      skyDome.uniforms.horizon.value.copy(scene.fog.color);
      skyDome.uniforms.zenith.value.copy(scene.background);
      skyDome.uniforms.sunTint.value.copy(sun.color);
      skyDome.uniforms.sunDir.value.copy(sun.position).normalize();
      skyDome.uniforms.night.value = night;
      return Math.min(1, night + golden * 0.32 + dawn * 0.16);
    },
  };
}

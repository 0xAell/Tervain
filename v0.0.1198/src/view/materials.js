// Shared materials: terrain with procedural detail and lava glow, sea and river water, foliage that moves in the
// wind, and the lamps and windows that light at dusk.
import { paint } from './crafts.js'
import * as THREE from 'three'

export const shared = {
  time: { value: 0 },
  night: { value: 0 },
  wind: { value: new THREE.Vector2(0.8, 0.35) },
  sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
  sunColor: { value: new THREE.Color(1, 0.95, 0.85) },
  horizon: { value: new THREE.Color(0.7, 0.8, 0.9) },
  zenith: { value: new THREE.Color(0.3, 0.5, 0.8) },
  contacts: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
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
    sh.uniforms.uPaint = { value: paint() }
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aGlow; attribute float aRoad; varying float vRoad;\nvarying float vGlow;\nvarying vec3 vWPos; varying float vCliff;',
      )
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvGlow = aGlow; vRoad = aRoad; vCliff = 1.0 - smoothstep(.39,.82,abs(normal.y));\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;\nuniform float uNight; uniform sampler2D uPaint; varying float vRoad;\nvarying float vGlow;\nvarying vec3 vWPos; varying float vCliff;\n' +
          NOISE_GLSL,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float camD = length(vWPos - cameraPosition);
        float fine = mix(1.0, 0.0, smoothstep(30.0, 140.0, camD));
        vec4 craft=texture2D(uPaint,vWPos.xz*vec2(.36,.52));
        vec4 ridges=texture2D(uPaint,vWPos.zx*.133);
        float mid = mix(1.0, 0.25, smoothstep(300.0, 1600.0, camD));
        float n1 = fbm3(vWPos.xz * 0.9);
        float n2 = fbm3(vWPos.xz * 0.11 + 3.0);
        float n3 = vnoise(vWPos.xz * 0.012);
        diffuseColor.rgb *= 0.71 + 0.58 * mix(0.5, n1, fine);
        diffuseColor.rgb*=mix(1.,mix((craft.a+ridges.a)*.65, 1.4*craft.r,smoothstep(.25,.91,vRoad)),fine);
        diffuseColor.rgb*=mix(.84,1.18,ridges.a);
        diffuseColor.rgb *= 0.9 + 0.2 * mix(0.5, n2, mid);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.02, 0.9), (n3 - 0.5) * 0.8);
        // Project the rock strata vertically where ground UVs stretch
        // into stripes. The rift pattern stays continuous around a spur.
        float rockMask=vCliff*(1.-smoothstep(.15,.9,vRoad));
        if(rockMask>.01){
          vec2 erosion = vec2(vWPos.x*.78+vWPos.z*.52, vWPos.y);
          float fault=fbm3(vWPos.xz*.028+vWPos.y*.003);
          float cut=vnoise(erosion*.096+vWPos.zx*.075);
          float seam=erosion.y*.124+fault*1.94+cut*.174+erosion.x*.009;
          float band=fract(seam);
          float vein=(1.-smoothstep(.025,.108,band))*smoothstep(.25,.65,fault);
          float stepRock=vnoise(vec2(erosion.x*.059,floor(seam)+cut*.2));
          vec3 shingle = mix(vec3(.60,.65,.76), vec3(1.27,1.19,1.07),stepRock);
          shingle *= .51+.67*fault+.32*cut+.16*smoothstep(.75,1.,band)-vein*.27;
          diffuseColor.rgb*=mix(vec3(1.),shingle,rockMask);
        }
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
      uLight: { value: new THREE.Vector2() },
      uContacts: shared.contacts,
      uPlayer: shared.player,
      uShip: { value: new THREE.Vector4() },
      uGate: { value: new THREE.Vector4() },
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
      uniform float uNight; uniform sampler2D uHeight; uniform vec4 uBounds; uniform float uRiver; uniform vec2 uLight; uniform vec4 uShip; uniform vec4 uGate;
      uniform vec4 uContacts[6]; uniform vec3 uPlayer;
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
        g += wave(p,normalize(vec2(.5,1.2)),2.5,.013,2.9)*fineFade;
        g *= calm * mix(0.35, 1.0, fineFade);
        // Six damped circular wave fronts perturb the reflected sky and sun.
        // Cull in world space before evaluating the nearby rings.
        float contactFoam = 0.;
        vec2 nearPlayer = p - uPlayer.xz;
        if (dot(nearPlayer, nearPlayer) < 225. && abs(vW.y - uPlayer.y) < 3.) {
          for (int i=0;i<6;i++) {
            vec4 hit = uContacts[i];
            if (hit.w <= 0.) continue;
            vec2 radial = p - hit.xy;
            float r = max(.01, length(radial));
            float front = r - (.16 + 1.48*hit.z);
            float fade = (1. - smoothstep(.0,1.45,hit.z)) * hit.w;
            float env = fade * (1. - smoothstep(.035,.32,abs(front)));
            g += radial/r * (.28 * env * cos(15.*front));
            contactFoam += env * .48 * (1. - smoothstep(.015,.09,abs(front)));
          }
        }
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
        vec3 deep = mix(vec3(0.012, 0.128, 0.201), vec3(0.02, 0.09, 0.1), uRiver);
        vec3 shallow = mix(vec3(0.066, 0.48, 0.45), vec3(0.12, 0.26, 0.2), uRiver);
        vec3 body = mix(shallow, deep, smoothstep(0.5, 14.0, depth));
        float light = clamp(uSun.y * 1.5 + 0.08, 0.06, 1.0) * (1.0 - uNight * 0.75);
        body *= light + .10;
        float crest=fbm3(vec2(p.x*.37,p.y*.81) + vec2(-uTime*.26,uTime*.12));
        body += vec3(.08,.14,.15)*smoothstep(.6,.84,crest)*fineFade*(1.-uNight);
        sky+=vec3(1.,.72,.47)*pow(max(dot(R,normalize(uSun)),0.),8.)*.56*(1.-uNight);
        vec3 col = mix(body, sky, fres * 0.85);
        float spec = pow(max(dot(R, normalize(uSun)), 0.0), 380.0) * 3.0 + pow(max(dot(R, normalize(uSun)), 0.0), 40.0) * 0.18;
        col += uSunColor * spec * (1.0 - uNight) * step(0.0, uSun.y);
        float foam = 0.0;
        if (uRiver < 0.5) {
          // A rough cone reflected in the small wave normals gives the
          // light a broken silhouette without a second scene render.
          vec2 headland=uLight-p;
          if(dot(headland,headland)<180.*180.){
            float ring=length(headland);
            vec2 ray=normalize(R.xz+.00001);
            float along=dot(headland,ray);
            float wide=length(headland-ray*along);
            float h=along*R.y/max(.025,length(R.xz));
            float width=h<3.?7.:h>21.?3.65:4.55-.075*(h-2.);
            if(along>0. && wide<width && h>0. && h<29.){
              vec3 stripe=vec3(.87,.18,.09);
              vec3 material=h<3.||h>21.?vec3(.07,.15,.18):vec3(.94,.83,.69);
              if(abs(h-7.4)<1.32||abs(h-15.3)<1.36)material=stripe;
              material*=.06+light;
              if(abs(h-24.)<2. && wide<2.)material=vec3(1.,.7,.3)*1.7;
              col=mix(col,material,.18+.53*fres);
            }
            float chop=ring+1.3*sin(atan(headland.x,headland.y)*7.)+crest*3.;
            float ribbon=1.-smoothstep(.12,.86,abs(sin(chop*1.85+1.6*uTime)));
            foam=(1.-smoothstep(10.,16.,chop))*(.29+.55*ribbon)*smoothstep(.26,.73,crest);
          }
          vec2 ship=p-uShip.xy;
          if(uShip.w>.0 && dot(ship,ship)<19600.){
            vec2 forward=vec2(sin(uShip.z),cos(uShip.z));
            float run=15.-dot(ship,forward);
            float span=abs(dot(ship,vec2(forward.y,-forward.x)));
            float w=clamp(run/16.,0.,1.);
            float bow=3.64*(1.-pow(1.-w,3.))+max(0.,run-14.)*.193;
            float curl=span-bow+1.6*(crest-.5)+.24*sin(run*1.5-uTime*6.);
            float stripe=abs(curl)/(1.+.062*max(0.,run-6.));
            float edge=1.-smoothstep(.073,1.24,stripe);
            float bubbles=fbm3(vec2(ship.x*.75,ship.y*.97)+forward*uTime*3.);
            float churn=(1.-smoothstep(0.,4.+run*.045,span))*smoothstep(23.,41.,run);
            float strength=smoothstep(-2.,4.,run)*(1.-smoothstep(29.,130.,run));
            foam += uShip.w*strength*(edge*1.2+churn*.53)*(.14+smoothstep(.27,.74,bubbles));
            col+=vec3(.02,.11,.121)*uShip.w*strength*(1.-smoothstep(bow,bow+1.,span))*(.46+crest);
          }
          float f = vnoise(p * 0.6 + uTime * 0.3) * 0.5 + vnoise(p * 1.7 - uTime * 0.2) * 0.5;
          foam += (1.0 - smoothstep(0.15, 2.9, depth)) * smoothstep(0.35, 0.75, f + 0.25 * sin(uTime * 1.3 - depth * 3.0));
        } else {
          // Broken current below the moving shutter. The millrace only
          // foams while the opening clears the surface of the river.
          vec2 bank=p-uGate.xy;
          if (dot(bank,bank)<145.*145.) {
            vec2 axis=vec2(sin(uGate.z),cos(uGate.z));
            float run=dot(bank,axis);
            float x=dot(bank,vec2(axis.y,-axis.x));
            vec2 drift=vec2(x+.44*sin(run*.25+uTime),run-3.7*uTime);
            float fleck=fbm3(drift*vec2(1.,.35));
            float stream=fbm3(drift*vec2(.5,.083));
            float over=smoothstep(.4,1.,uGate.w)*smoothstep(.01,1.,run);
            float wake=over*(1.-smoothstep(7.,44.,run));
            float race=1.-smoothstep(2.,4.1+.23*max(0.,run),abs(x+stream-.5));
            float boil=(.32+.68*race)*smoothstep(.42,.75,fleck)*smoothstep(.3,.74,stream);
            float wall=(1.-smoothstep(.52,2.2,abs(run+.1)))*smoothstep(.22,.69,fleck);
            float wash=(1.-smoothstep(28.,51.,abs(x)))*(1.-smoothstep(50.,131.,abs(run)));
            foam=wash*(.38*wall+boil*(.43+1.6*wake)+.57*race*wake*smoothstep(.47,.72,fleck));
            col+=light*wash*(vec3(.002,.055,.07)*stream+vec3(.024,.16,.17)*race*wake);
          }
        }
        col = mix(col, vec3(0.92) * light + 0.05, min(foam+contactFoam,1.) * 0.8);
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
export function swaying(material, amount = 1, grass = false, canopy = false) {
  material.customProgramCacheKey = () => 'tide-wind-' + amount + '-' + grass + '-' + canopy
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.time
    sh.uniforms.uWind = shared.wind
    sh.uniforms.uPlayer = shared.player
    if (canopy) sh.vertexShader = 'attribute float localHeight;\n' + sh.vertexShader
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;\nuniform vec2 uWind;\nuniform vec3 uPlayer;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec4 base = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            base = instanceMatrix * base;
          #endif
          vec3 wb = (modelMatrix * base).xyz;
          float hgt = clamp(transformed.y, 0.0,22.0);
          #ifndef USE_INSTANCING
            wb=(modelMatrix*vec4(transformed,1.)).xyz;
            hgt=${canopy ? 'localHeight' : '6.5+sin(transformed.y*1.8)*2.2'};
          #endif
          float phase = wb.x * 0.21 + wb.z * 0.17;
          float sway = sin(uTime * 1.6 + phase) * 0.6 + sin(uTime * 2.9 + phase * 1.7) * 0.25;
          float k = ${grass ? 'hgt * 0.32' : 'hgt * hgt * 0.0026'} * ${amount.toFixed(3)};
          vec2 bend = uWind * sway * k;
          #ifdef USE_INSTANCING
            // Transform the wind back into each rotated trunk's local frame.
            vec2 right = normalize(instanceMatrix[0].xz);
            vec2 front = normalize(instanceMatrix[2].xz);
            bend=vec2(dot(bend,right),dot(bend,front));
          #endif
          transformed.xz += bend;
          ${
            grass
              ? `float pd = distance(wb.xz, uPlayer.xz);
          transformed.xz += normalize(wb.xz - uPlayer.xz + 0.001) * (1.0 - smoothstep(0.2, 1.4, pd)) * hgt * 0.7;
          transformed *= 1.0 - smoothstep(25.0, 39.5, distance(wb.xz, uPlayer.xz));`
              : ''
          }
        }`,
      )
  }
  return material
}

export function lampMaterial(color = 0xffb35c) {
  const m = new THREE.MeshStandardMaterial({
    color: 0x2a2418,
    emissive: color,
    emissiveIntensity: 0.1,
    roughness: 0.6,
  })
  m.userData.lamp = true
  return m
}

export function solidMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 })
}

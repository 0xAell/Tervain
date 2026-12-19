// Paint the sky in direction space. A small tile of periodic value noise avoids eight
// procedural hash layers per pixel. Mipmaps keep the high cirrus stable at the horizon.
import * as THREE from 'three'
import { shared } from './materials.js'

function bank() {
  const n = 512
  let seed = 178
  const a = new Uint8Array(n * n)
  for (let i = 0; i < a.length; i++) a[i] = (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 24
  const tex = new THREE.DataTexture(a, n, n, THREE.RedFormat)
  tex.minFilter = THREE.LinearMipMapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

export function sky() {
  const uniforms = {
    sunPosition: { value: new THREE.Vector3() },
    uTime: shared.time,
    uNight: shared.night,
    uHorizon: shared.horizon,
    uZenith: shared.zenith,
    bank: { value: bank() },
    twilight: { value: 0 },
    cover: { value: 0.52 },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 d;
      void main(){
        d=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 d;
      uniform vec3 sunPosition,uHorizon,uZenith;
      uniform float uTime,uNight,twilight,cover;
      uniform sampler2D bank;
      float val(vec2 uv) {return texture2D(bank,(uv+.5)/512.).r;}
      float banks(vec2 p){
        mat2 rot=mat2(.8,-.6,.6,.8);
        float f=.48*val(p);
        p=rot*p*2.05+4.1; f+=.26*val(p);
        p=rot*p*2.07+6.2; f+=.14*val(p);
        p=rot*p*2.08-5.1; f+=.08*val(p);
        return f+.04*val(rot*p*2.09);
      }
      void main(){
        vec3 dir=normalize(d);
        float a=max(0.,dir.y);
        float h=smoothstep(-.04,.85,pow(a,.5));
        float s=max(0.,dot(dir,sunPosition));
        float above=smoothstep(-.22,.04,sunPosition.y);
        float t=uTime*.04;
        vec3 col=mix(uHorizon,uZenith,h);
        vec3 coral=vec3(1.,.35,.14);
        vec3 gold=vec3(1.,.68,.27);
        col+=mix(vec3(.31,.34,.32),gold,twilight)*pow(s,7.)*.7*above;
        col=mix(col,coral,.55*twilight*pow(s,2.)*(1.-smoothstep(.01,.39,a)));
        float dist=length(dir-sunPosition);
        col+=above*(mix(vec3(1.),gold,twilight)*(.14/(dist+.022)+.33*exp(-dist*19.)));
        col=mix(col,vec3(1.,.94,.68),1.-smoothstep(.032,.034,dist));
        vec2 v=dir.xz/(a+.115);
        vec2 p=v*2.1+vec2(t, t*.32);
        float streak=banks(v*vec2(2.,8.)-t*.65);
        col+=smoothstep(.54,.8,streak)*(.08+.1*twilight)*(1.-uNight);
        float weather=val(p*.37+15.);
        float w=banks(p+.54*vec2(val(p*1.5),val(p*1.8+.02*t)));
        float opacity=smoothstep(cover-.045,cover+.055,w+.11*weather-.052)*smoothstep(.003,.1,a);
        float light=banks(p+normalize(sunPosition.xz+.0001)*.32);
        float rim=clamp(.56+(w-light)*2.-1.7*(w-cover),0.,1.);
        vec3 dark=mix(vec3(.29,.48,.65),vec3(.31,.24,.32),twilight);
        vec3 pearl=mix(vec3(1.,.98,.87),vec3(1.,.59,.31),twilight);
        vec3 cloud=mix(dark,pearl,rim);
        cloud=mix(cloud,vec3(.052,.08,.155)*(.35+rim),uNight);
        cloud+=pow(s,5.)*above*(.2+.66*rim)*mix(gold,vec3(1.),1.-twilight);
        col=mix(col,cloud,opacity*.92);
        col=mix(uHorizon,col,smoothstep(0.,.053,a));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const shell = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), mat)
  shell.frustumCulled = false
  shell.renderOrder = -1000
  return shell
}

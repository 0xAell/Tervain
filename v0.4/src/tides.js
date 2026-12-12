import * as T from 'three'
import { islands, terrain, clamp, random, TAU } from './world.js'
import { Paint, put, group } from './paint.js'

// A bathymetry texture sampled by every wave, including rings around an
// irregular coast. The water shader needs no depth pass or screen-space copy.
function shelf() {
  const n = 1536,
    bytes = new Uint8Array(n * n)
  for (const i of islands) {
    const x0 = Math.floor(((i.x + 344) * n) / 680),
      z0 = Math.floor(((i.z + 407) * n) / 680),
      pad = Math.ceil((i.r * 1.54 * n) / 680)
    for (let z = z0 - pad; z < z0 + pad; z++)
      for (let x = x0 - pad; x < x0 + pad; x++) {
        const h = terrain(i, ((x + 0.5) * 680) / n - 344, ((z + 0.5) * 680) / n - 407)
        bytes[x + z * n] = Math.round(255 * clamp((h + 5.5) / 9))
      }
  }
  const tex = new T.DataTexture(bytes, n, n, T.RedFormat)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
export function ocean(scene) {
  const uniforms = {
    time: { value: 0 },
    night: { value: 0 },
    level: { value: 0 },
    shore: { value: shelf() },
    mist: { value: new T.Color() },
    hull: { value: new T.Vector4() },
    speed: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 pos;
      uniform float time,level;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        float h=.084*sin(pos.x*.62+pos.z*.21+time*1.44)+.08*sin(pos.z*.7-time*1.63)+.054*sin(pos.x*1.1-pos.z*.52+time);
        pos.y=level+h;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      uniform float time,night,level,speed;
      uniform vec4 hull;
      uniform vec3 mist;
      uniform sampler2D shore;
      varying vec3 pos;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=pos.xz;
        vec3 eye=cameraPosition-pos;
        vec3 dir=normalize(eye);
        float t=time;
        float depth=level+5.5-9.*texture2D(shore,(p+vec2(344.,407.))/680.).r;
        float w=noise(p*.13+vec2(.1,.16)*t);
        float longWave=noise(p*vec2(.038,.057)-t*.025);
        float scallop=noise(p*.78-t*.25);
        float shortWave=noise(p*vec2(.48,1.66)+vec2(.21,-.32)*t+w);
        float depthFade=smoothstep(0.,4.5,depth+.4*w);
        vec3 bay=mix(vec3(.07,.76,.56),vec3(.012,.148,.291),night);
        vec3 sea=mix(vec3(.002,.22,.353),vec3(.008,.037,.15),night);
        vec3 deep=mix(vec3(.002,.127,.304),vec3(.007,.009,.078),night);
        vec3 c=mix(bay,mix(sea,deep,smoothstep(.32,.85,longWave)),depthFade);
        c+=vec3(.004,.062,.075)*(w+smoothstep(.07,.12,shortWave)*.38+smoothstep(.68,.72,shortWave)*.53)*(1.-night*.6);
        float lace=abs(fract(depth*.93-t*-.22+w*.51+scallop*.14)-.5);
        float beach=(1.-smoothstep(.045,.09,lace))*(1.-smoothstep(0.,2.67,depth));
        beach=max(beach,1.-smoothstep(.08,.27,depth+w*.35-.21));
        vec2 r=p-hull.xy;
        vec2 o=vec2(r.x*hull.w-r.y*hull.z,dot(r,hull.zw));
        float radius=length(o*vec2(1.,.86));
        float rim=abs(radius-7.72-w*.96);
        float wash=max(1.-smoothstep(.12,.78,rim+scallop*.56),1.-smoothstep(.12,.26,abs(rim-1.2-shortWave*.51)));
        float trail=abs(abs(o.x)-7.2+o.y*.31+sin(w*4.+t-o.y)*.67);
        float wake=(1.-smoothstep(.21,1.7,trail+scallop))*(1.-smoothstep(-6.,3.,o.y))*smoothstep(-48.,-5.,o.y)*speed;
        c*=.58+.42*smoothstep(6.5,12.,radius);
        c+=vec3(.018,.29,.21)*exp(-pow(abs(radius-9.)*.38,2.));
        float crest=smoothstep(.868,.911,shortWave)*smoothstep(.28,.53,w);
        float foam=max(max(beach,wake),max(wash*.89,crest*.51));
        c=mix(c,mix(vec3(.83,1.,.96),vec3(.14,.99,1.),night),foam);
        float light=dot(normalize(vec3(-.55,.64,-.65)),normalize(vec3(-dir.x,dir.y,-dir.z)));
        float glitter=smoothstep(.91,1.018,shortWave+.11*noise(p*vec2(1.,3.5)-t*.56));
        float reflected=pow(clamp(light,0.,1.),12.);
        c+=mix(vec3(1.,.94,.73),vec3(.32,.74,.94),night)*(glitter*(.19+1.38*reflected)+reflected*(.048+.165*w));
        c=mix(c,mist,smoothstep(59.,191.,length(eye))*.99);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const geo = new T.PlaneGeometry(1150, 1150, 300, 300)
  geo.rotateX(-Math.PI / 2)
  const water = new T.Mesh(geo, mat)
  scene.add(water)
  const sky = new T.Mesh(
    new T.SphereGeometry(476, 40, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 d; uniform vec3 mist;uniform float night,time;
    void main(){
      vec3 ray=normalize(d);
      float h=max(0.,ray.y);
      vec3 c=mix(mist,mix(vec3(.046,.419,.84),vec3(.028,.017,.145),night),smoothstep(.0,.42,h));
      float sun=dot(ray,normalize(vec3(-.5,.29,-.78)));
      c+=vec3(1.,.78,.44)*pow(max(0.,sun),18.)*.52;
      c=mix(c,vec3(1.,.94,.61),smoothstep(.996,.9966,sun));
      vec2 uv=ray.xy/(abs(ray.z)+.5)*89.;
      float s=fract(sin(dot(floor(uv),vec2(35.21,18.97)))*4864.851);
      c+=night*step(.977,s)*(1.-smoothstep(.02,.116,length(fract(uv)-.5)))*(.64+.35*sin(time+s*3560.));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  sky.renderOrder = -100
  scene.add(sky)
  const rng = random(39)
  const clouds = group(scene)
  const k = new Paint()
  for (let j = 0; j < 39; j++) {
    const a = j * 2.4,
      r = 172 + rng() * 77,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = 15 + rng() * 58
    for (let n = 0; n < 7; n++) {
      const s = 4 + rng() * 9
      k.oval(
        n % 2 ? 0xfff5e4 : 0xfffbee,
        x + (rng() - 0.5) * 42,
        y + s * 0.44,
        z + rng() * 9,
        s * 1.8,
        s * 0.71,
        s,
      )
    }
  }
  const cloudMat = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
  put(clouds, k.mesh(cloudMat, false))
  const noon = new T.Color(0xffffff),
    dusk = new T.Color(0x695ca1)
  return (g, camera, t) => {
    const s = g.s.boat
    uniforms.hull.value.set(s.x, s.z, Math.sin(s.yaw), Math.cos(s.yaw))
    uniforms.time.value = t
    uniforms.mist.value.copy(scene.fog.color)
    uniforms.level.value = g.water
    uniforms.night.value = g.tide
    uniforms.speed.value = g.ship ? Math.min(1, g.speed * 0.069) : g.s.piloted ? 1 : 0
    sky.position.copy(camera.position)
    clouds.position.copy(camera.position)
    clouds.position.y = 0
    cloudMat.color.copy(noon).lerp(dusk, g.tide)
    clouds.rotation.y = t * 0.003
  }
}

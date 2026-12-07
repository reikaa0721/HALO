import * as T from 'three'
import {FACILITIES, SECTORS} from './sim.js'

const TAU=Math.PI*2
const step=TAU/SECTORS.length
const base=Math.PI*1.5
const color = x=>new T.Color(x)
const material=(x,extra={})=>new T.MeshStandardMaterial({color:x,metalness:.55,roughness:.48,...extra})
const random = seed => () => {
  seed=(seed*1664525+1013904223)>>>0
  return seed/4294967296
}
export const sectorAngle=index=>base+step*(index-2)
const nebulaVertex=`
  varying vec2 uv0;
  void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}
`
const nebulaFragment=`
  varying vec2 uv0;
  uniform float aspect;
  uniform float time;
  uniform float mobile;
  float hash(vec3 p){p=fract(p*.3183099+.13);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float fbm(vec3 p){
    float n=0.,a=.52;
    for(int i=0;i<5;i++){n+=a*noise(p);p=p*2.13+vec3(3.7,1.4,2.5);a*=.48;}
    return n;
  }
  void main(){
    vec2 uv=uv0;
    vec2 p=(uv-vec2(.5,.5))*vec2(aspect,1.);
    float dust=fbm(vec3(p*3.7,9.));
    float w=exp(-pow((p.y+.31*p.x-.09+.21*dust)*3.5,2.));
    vec3 c=vec3(.020,.030,.049)+vec3(.082,.119,.171)*w*pow(dust,2.3);
    c+=vec3(.029,.022,.044)*pow(fbm(vec3(p*6.,4.)),2.)*w;
    for(int i=0;i<2;i++){
      float s=150.+float(i)*153.;
      vec2 cell=floor(p*s), f=fract(p*s)-.5;
      float h=hash(vec3(cell,float(i)+.5));
      float star=(1.-smoothstep(.02,.19+pow(h,9.)*.21,length(f)))*smoothstep(.976,.999,h);
      c+=star*vec3(.53,.70,.91)*(.8+.2*sin(time*.6+h*80.));
    }
    vec2 q=p-vec2(mix(.35,.19,mobile),mix(.26,.21,mobile));
    q/=mix(.40,.33,mobile);
    float d=length(q);
    float glow=exp(-abs(d-1.)*32.);
    c+=vec3(.13,.35,.66)*glow*max(.05,.52+.48*q.y-.16*q.x);
    if(d<1.){
      vec3 n=vec3(q,sqrt(1.-d*d));
      vec3 l=normalize(vec3(-.65,.70,.13));
      vec3 np=n*3.+vec3(.14+time*.002,.1,.7);
      float warp=fbm(np*2.);
      float land=fbm(np*1.32+warp*.8);
      float lake=smoothstep(.44,.57,land);
      float ridge=fbm(np*11.+warp*7.);
      vec3 surface=mix(vec3(.031,.092,.167),vec3(.28,.33,.38)*(.55+.8*ridge),lake);
      float cloud=fbm(np*vec3(3.9,7.4,4.5)+warp*3.);
      cloud=smoothstep(.46,.73,cloud);
      surface=mix(surface,vec3(.67,.77,.83),cloud*.79);
      float light=max(0.,dot(n,l));
      float fresnel=pow(1.-n.z,3.5);
      c=surface*(.14+light*.96)+vec3(.048,.15,.24)*fresnel*(.25+1.4*light);
      c+=vec3(.11,.26,.41)*pow(fresnel,2.)*glow*max(.06,light);
    }
    c*=1.-.46*smoothstep(.28,.91,length(uv-.5));
    gl_FragColor=vec4(c,1.);
  }
`

function annulus(inner,outer,z,start,end,segments) {
  const positions=[], indices=[]
  for(let i=0;i<=segments;i++){
    const a=start+(end-start)*i/segments
    positions.push(Math.cos(a)*inner,Math.sin(a)*inner,z,Math.cos(a)*outer,Math.sin(a)*outer,z)
    if(i<segments){
      const j=i*2
      indices.push(j,j+1,j+2,j+1,j+3,j+2)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
function arcWall(radius,top,bottom,start,end,segments,flip=false) {
  const positions=[], indices=[]
  for(let i=0;i<=segments;i++){
    const a=start+(end-start)*i/segments
    positions.push(Math.cos(a)*radius,Math.sin(a)*radius,top,Math.cos(a)*radius,Math.sin(a)*radius,bottom)
    if(i<segments){
      const j=i*2
      indices.push(...(flip ? [j,j+1,j+2,j+1,j+3,j+2] : [j,j+2,j+1,j+1,j+2,j+3]))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function createOrbit(canvas,{onSelect,onMarker}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6))
  renderer.autoClear=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.24
  const backdrop=new T.Scene()
  const bg=new T.ShaderMaterial({vertexShader:nebulaVertex,fragmentShader:nebulaFragment,
    uniforms:{time:{value:0},aspect:{value:1},mobile:{value:0}},depthTest:false,depthWrite:false})
  backdrop.add(new T.Mesh(new T.PlaneGeometry(2,2),bg))
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(37,1,.1,110)
  const ring=new T.Group()
  scene.add(ring)
  scene.add(new T.HemisphereLight(0xd6e6ff,0x334258,2.15))
  const key=new T.DirectionalLight(0xd0eaff,2.6)
  key.position.set(-4,-3,8)
  scene.add(key)
  const rim=new T.DirectionalLight(0x5ba8ec,2.1)
  rim.position.set(8,3,-1)
  scene.add(rim)
  const warm=new T.DirectionalLight(0xff9a56,1.4)
  warm.position.set(0,4,4)
  scene.add(warm)
  const graphite=material('#172b40')
  const ceramic=material('#617b91')
  const steel=material('#a1bbcd')
  const vent=material('#334458')
  const glass=material('#284f72',{metalness:.7,roughness:.24})
  const glowCyan=new T.MeshBasicMaterial({color:'#60e5ff'})
  const glowAmber=new T.MeshBasicMaterial({color:'#ffb46e'})
  const softCyan=material('#398ba7',{emissive:'#2ebee6',emissiveIntensity:.43})
  const box=new T.BoxGeometry(1,1,1)
  const domeGeometry=new T.SphereGeometry(1,14,8,0,TAU,0,Math.PI/2)
  const mid=new T.Object3D()
  const animateMaterials=[]
  const pickable=[]
  const plots=[]
  let lastState
  let current=-1
  let hovered=-1
  let lastSignature=''

  function strip(parent,geometry,mat){
    const mesh=new T.Mesh(geometry,mat)
    parent.add(mesh)
    return mesh
  }
  function beam(parent,a,r,z,sx,sy,sz,mat){
    const mesh=strip(parent,box,mat)
    mesh.position.set(Math.cos(a)*r,Math.sin(a)*r,z)
    mesh.rotation.z=a-Math.PI/2
    mesh.scale.set(sx,sy,sz)
    return mesh
  }
  function batch(parent,entries,mat){
    if(!entries.length) return
    const mesh=new T.InstancedMesh(box,mat,entries.length)
    entries.forEach(([a,r,z,sx,sy,sz],i)=>{
      mid.position.set(Math.cos(a)*r,Math.sin(a)*r,z)
      mid.rotation.set(0,0,a-Math.PI/2)
      mid.scale.set(sx,sy,sz)
      mid.updateMatrix()
      mesh.setMatrixAt(i,mid.matrix)
    })
    parent.add(mesh)
  }
  strip(ring,annulus(3.14,4.69,-.35,0,TAU,180),graphite)
  strip(ring,arcWall(4.69,.03,-.35,0,TAU,180),ceramic)
  strip(ring,arcWall(3.14,.06,-.35,0,TAU,180,true),vent)
  strip(ring,annulus(4.61,4.76,-.28,0,TAU,180),ceramic)
  strip(ring,annulus(4.68,4.75,-.18,0,TAU,180),steel)
  strip(ring,annulus(3.03,3.18,-.04,0,TAU,180),steel)
  strip(ring,annulus(3.15,3.21,.068,0,TAU,180),softCyan)
  strip(ring,annulus(4.49,4.535,.12,0,TAU,180),softCyan)
  strip(ring,annulus(4.69,4.724,.033,0,TAU,180),glowCyan)
  const structure=[], ribbing=[], lights=[], orange=[], trusses=[], radiator=[]
  for(let i=0;i<192;i++){
    const a=i*TAU/192
    structure.push([a,4.685,-.10,.089,.12,.17],[a,3.19,.10,.039,.16,.105])
    ribbing.push([a,4.748,-.17,.012,.03,.24],[a,3.09,-.13,.017,.055,.23])
    lights.push([a,4.757,-.145,.046,.025,.017],[a,3.105,.026,.039,.045,.019])
    if(i%4===0){
      trusses.push([a,4.24,-.49,.18,.74,.23],[a,4.53,-.53,.19,.24,.29])
      orange.push([a,4.657,-.49,.067,.028,.042])
      radiator.push([a,4.695,-.301,.17,.083,.087],[a+.007,4.74,-.27,.023,.09,.12])
    }
  }
  batch(ring,structure,steel)
  batch(ring,ribbing,graphite)
  batch(ring,lights,glowCyan)
  batch(ring,orange,glowAmber)
  batch(ring,trusses,vent)
  batch(ring,radiator,glass)

  for(let i=0;i<SECTORS.length;i++){
    const a=sectorAngle(i), lo=a-step*.472, hi=a+step*.472
    const plotMaterial=material('#20303a',{emissive:'#09111a',emissiveIntensity:.7,metalness:.15})
    animateMaterials.push(plotMaterial)
    const surface=strip(ring,annulus(3.25,4.51,.05,lo,hi,14),plotMaterial)
    surface.userData.index=i
    pickable.push(surface)
    strip(ring,annulus(3.28,3.325,.066,lo,hi,14),ceramic)
    strip(ring,annulus(4.375,4.414,.061,lo,hi,14),ceramic)
    strip(ring,annulus(4.533,4.641,.08,lo,hi,14),vent)
    strip(ring,annulus(4.54,4.568,.087,lo,hi,14),glowCyan)
    strip(ring,annulus(3.1,3.137,.055,lo,hi,14),glowCyan)
    beam(ring,a-step*.5,3.90,.13,.10,1.56,.16,steel)
    beam(ring,a-step*.5,4.84,-.15,.22,.51,.36,graphite)
    beam(ring,a-step*.5,4.98,.04,.13,.29,.08,ceramic)
    beam(ring,a-step*.5,5.05,.088,.074,.095,.024,glowAmber)
    for(let j=0;j<7;j++){
      const lane=lo+(hi-lo)*(j+.5)/7
      beam(ring,lane,4.19,.064,.014,.22,.012,steel)
      beam(ring,lane,3.41,.061,.06,.022,.012,softCyan)
    }
    const line=strip(ring,annulus(3.25,4.5,.074,lo,hi,14),new T.MeshBasicMaterial({color:'#ffd092',transparent:true,opacity:0,depthWrite:false}))
    const markings=[], serviceLights=[]
    for(let j=0;j<16;j++){
      const slot=lo+(hi-lo)*(j+.5)/16
      markings.push([slot,3.47,.063,.024,.045,.007],[slot,4.32,.064,.019,.077,.008])
      if(j%3===0) serviceLights.push([slot,4.43,.092,.016,.049,.02])
    }
    batch(ring,markings,vent)
    batch(ring,serviceLights,i%3===0?glowAmber:glowCyan)
    const facility=new T.Group()
    ring.add(facility)
    plots.push({facility,line})
  }

  function populate(state) {
    const signature=state.sectors.map(p=>p ? p.type+p.level : '-').join('|')
    if(signature===lastSignature) return
    lastSignature=signature
    state.sectors.forEach((plot,index)=>{
      const group=plots[index].facility
      group.traverse(object=>{ if(object.isInstancedMesh) object.dispose() })
      group.clear()
      if(!plot) return
      const a=sectorAngle(index)
      const rng=random(62+index*697)
      const panels=[], windows=[], blocks=[], leaves=[]
      const level=plot.level
      for(let column=0;column<8;column++){
        for(let row=0;row<4;row++){
          const angle=a+(column-3.5)*.049
          const r=3.53+row*.222
          if(plot.type==='solar'){
            blocks.push([angle,r,.12,.125,.13,.10])
            panels.push([angle,r,.21+level*.025,.155,.176,.04])
            windows.push([angle,r,.235+level*.025,.014,.16,.009])
          } else if(plot.type==='farm' || plot.type==='forest' || plot.type==='water'){
            if((row+column)%3===0){
              const dome=strip(group,domeGeometry,plot.type==='water'?glass:softCyan)
              dome.position.set(Math.cos(angle)*r,Math.sin(angle)*r,.10)
              dome.scale.set(.10+level*.018,.10+level*.018,.09+level*.037)
              blocks.push([angle,r,.089,.168,.164,.047])
            } else {
              leaves.push([angle,r,.091,.11,.16,.075+rng()*.05])
              windows.push([angle,r,.084,.03,.018,.013])
            }
          } else {
            const size=.09+rng()*.059
            const height=.075+rng()*(.23+.058*level)
            blocks.push([angle,r,.075+height*.5,size,.14,height])
            panels.push([angle,r,.086+height,size*.85,.11,.023])
            for(let window=1;window<height/.05;window++){
              windows.push([angle,r,.075+window*.05,size*1.025,.145,.012])
            }
          }
        }
      }
      batch(group,blocks,steel)
      batch(group,panels,plot.type==='solar'?glass:ceramic)
      batch(group,windows,plot.type==='alloy'?glowAmber:glowCyan)
      batch(group,leaves,plot.type==='water'?glass:green)
    })
  }
  const green=material('#346d4f',{metalness:.12,roughness:.83})
  const trackMat=new T.LineBasicMaterial({color:'#7393b4',transparent:true,opacity:.18})
  for (const r of [5.28,5.72,6.37]){
    const pts=Array.from({length:150},(_,i)=>new T.Vector3(Math.cos(i*TAU/150)*r,Math.sin(i*TAU/150)*r,-.34))
    ring.add(new T.LineLoop(new T.BufferGeometry().setFromPoints(pts),trackMat))
  }
  const ships=[]
  for(let i=0;i<8;i++){
    const ship=new T.Group()
    beam(ship,0,0,0,.097,.19,.07,steel)
    beam(ship,0,0,-.038,.058,.14,.025,glowCyan)
    scene.add(ship)
    ships.push(ship)
  }

  let azimuth=0, elevation=.78, distance=16.2
  let targetAz=0,targetElev=.78,targetDistance=16.2
  let width,height, mobile=false
  let drag=null
  const pointers=new Map()
  let pinch=0
  const point=new T.Vector2(), ray=new T.Raycaster(), marker=new T.Vector3()
  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    if(!width || !height) return
    mobile=width<849
    const dpr=Math.min(window.devicePixelRatio,mobile?1.22:1.6)
    renderer.setPixelRatio(dpr)
    renderer.setSize(width,height,false)
    camera.aspect=width/height
    camera.fov=mobile?44:37
    camera.updateProjectionMatrix()
    bg.uniforms.aspect.value=width/height
    bg.uniforms.mobile.value=mobile?1:0
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  const pick = e=>{
    const rect=canvas.getBoundingClientRect()
    point.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1)
    ray.setFromCamera(point,camera)
    return ray.intersectObjects(pickable)[0]?.object.userData.index ?? -1
  }
  const separation=()=>{const [a,b]=pointers.values();return b?Math.hypot(a.x-b.x,a.y-b.y):0}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(pointers.size===1) drag={x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false}
    else { pinch=separation(); if(drag) drag.moved=true }
  })
  canvas.addEventListener('pointermove',e=>{
    if(!drag){
      hovered=pick(e)
      canvas.style.cursor=hovered<0?'grab':'pointer'
      return
    }
    if(!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(pointers.size>1){
      const gap=separation()
      if(gap>0 && pinch>0) targetDistance=T.MathUtils.clamp(targetDistance*pinch/gap,9,27)
      pinch=gap
      return
    }
    if(Math.hypot(e.clientX-drag.ox,e.clientY-drag.oy)>5) drag.moved=true
    if(drag.moved){
      canvas.style.cursor='grabbing'
      targetAz-=(e.clientX-drag.x)*.007
      targetElev=T.MathUtils.clamp(targetElev+(e.clientY-drag.y)*.006,.13,1.49)
    }
    drag.x=e.clientX
    drag.y=e.clientY
  })
  function stop(e){
    pointers.delete(e.pointerId)
    if(pointers.size){const [p]=pointers.values();drag={x:p.x,y:p.y,ox:p.x,oy:p.y,moved:true};return}
    if(drag && !drag.moved && e.type==='pointerup') {
      const index=pick(e)
      if(index>=0) onSelect(index)
    }
    drag=null
    canvas.style.cursor='grab'
  }
  canvas.addEventListener('pointerup',stop)
  canvas.addEventListener('pointercancel',stop)
  canvas.addEventListener('pointerleave',()=>{hovered=-1})
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    targetDistance=T.MathUtils.clamp(targetDistance+e.deltaY*.014,9,27)
  },{passive:false})

  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const surfaceColor=new T.Color(), emission=new T.Color()
  const loop=(ms)=>{
    requestAnimationFrame(loop)
    if(document.hidden || !width || !height) return
    const t=ms*.001
    const motion=reduced.matches?0:t
    azimuth+=(targetAz-azimuth)*.12
    elevation+=(targetElev-elevation)*.12
    distance+=(targetDistance-distance)*.12
    const d=distance*(mobile?Math.max(1,1.24/camera.aspect):1)
    camera.position.set(Math.sin(azimuth)*Math.cos(elevation)*d,-Math.cos(azimuth)*Math.cos(elevation)*d,Math.sin(elevation)*d)
    camera.lookAt(0,-.28,0)
    camera.rotateZ(.29)
    ring.rotation.z=Math.sin(motion*.13)*.024
    bg.uniforms.time.value=motion
    ships.forEach((ship,i)=>{
      const angle=i*TAU/ships.length+motion*(.095+i%3*.022)
      const r=5.3+i%3*.46
      ship.position.set(Math.cos(angle)*r,Math.sin(angle)*r,-.04+i%3*.21)
      ship.rotation.z=angle
    })
    if(lastState){
      animateMaterials.forEach((mat,i)=>{
        const facility=lastState.sectors[i]
        const source=facility && FACILITIES[facility.type]
        const active=i===current
        let tint=source?.color ?? '#496375'
        if(lastState.layer==='ecology') tint=facility?.type==='alloy'?'#f78e60':facility?.type==='forest' || facility?.type==='farm'?'#91ffb5':lastState.ecology>=65?'#4bafa4':'#be9461'
        if(lastState.layer==='power') tint=facility?.type==='solar'?'#ffbc61':source?.delta.energy<0?'#6ec9ff':'#3d5364'
        surfaceColor.set(tint).multiplyScalar(active?.40:lastState.layer==='orbit'?.14:.32)
        mat.color.lerp(surfaceColor,.13)
        emission.set(tint).multiplyScalar(active?.19:.035)
        mat.emissive.lerp(emission,.11)
        const line=plots[i].line.material
        line.opacity+=( (active ? .23+Math.sin(motion*2.4)*.035 : i===hovered ? .13 : 0)-line.opacity)*.15
      })
      const a=sectorAngle(current)
      marker.set(Math.cos(a)*4.68,Math.sin(a)*4.68,.17).applyMatrix4(ring.matrixWorld).project(camera)
      onMarker((marker.x*.5+.5)*width,(.5-marker.y*.5)*height)
    }
    renderer.render(backdrop,camera)
    renderer.clearDepth()
    renderer.render(scene,camera)
  }
  requestAnimationFrame(loop)
  return {
    update(state){lastState=state; current=state.selected; populate(state)},
    reset(){targetAz=0;targetElev=.78;targetDistance=16.2},
    zoom(factor){targetDistance=T.MathUtils.clamp(targetDistance*factor,9,27)},
    locate(index){targetAz=sectorAngle(index)+Math.PI/2; targetAz+=TAU*Math.round((azimuth-targetAz)/TAU);targetElev=.91;targetDistance=13.6},
  }
}

import '@fontsource/barlow-condensed/latin-500.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/space-mono/latin-400.css'
import './style.css'
import {FACILITIES, RESOURCES, SECTORS, LIMITS, initialState, loadState, forecast, flare, isDrought, tick, build, upgrade, upgradeCost, demolish} from './sim.js'
import {createOrbit} from './orbit.js'
import {createAudio} from './audio.js'

import activity from 'lucide/icons/activity.svg?raw'
import aperture from 'lucide/icons/aperture.svg?raw'
import arrowUpRight from 'lucide/icons/arrow-up-right.svg?raw'
import boxes from 'lucide/icons/boxes.svg?raw'
import circleHelp from 'lucide/icons/circle-help.svg?raw'
import clock from 'lucide/icons/clock-3.svg?raw'
import crosshair from 'lucide/icons/crosshair.svg?raw'
import droplets from 'lucide/icons/droplets.svg?raw'
import factory from 'lucide/icons/factory.svg?raw'
import house from 'lucide/icons/house.svg?raw'
import layers from 'lucide/icons/layers-3.svg?raw'
import leaf from 'lucide/icons/leaf.svg?raw'
import minus from 'lucide/icons/minus.svg?raw'
import orbitIcon from 'lucide/icons/orbit.svg?raw'
import pause from 'lucide/icons/pause.svg?raw'
import play from 'lucide/icons/play.svg?raw'
import plus from 'lucide/icons/plus.svg?raw'
import radio from 'lucide/icons/radio.svg?raw'
import rotate from 'lucide/icons/rotate-ccw.svg?raw'
import scroll from 'lucide/icons/scroll-text.svg?raw'
import sprout from 'lucide/icons/sprout.svg?raw'
import sun from 'lucide/icons/sun.svg?raw'
import target from 'lucide/icons/target.svg?raw'
import trash from 'lucide/icons/trash-2.svg?raw'
import users from 'lucide/icons/users.svg?raw'
import volume from 'lucide/icons/volume-2.svg?raw'
import volumeOff from 'lucide/icons/volume-x.svg?raw'
import wheat from 'lucide/icons/wheat.svg?raw'
import x from 'lucide/icons/x.svg?raw'
import zap from 'lucide/icons/zap.svg?raw'

const icons={activity,aperture,'arrow-up-right':arrowUpRight,boxes,'circle-help':circleHelp,clock,crosshair,droplets,factory,house,layers,leaf,minus,orbit:orbitIcon,pause,play,plus,radio,rotate,scroll,sprout,sun,target,trash,users,volume,'volume-off':volumeOff,wheat,x,zap}
const icon=name=>icons[name]??''
const pad=(n,d=2)=>String(n).padStart(d,'0')
const change=n=>`${n>=0?'+':'−'}${Math.abs(n).toFixed(1)}`
const facilityTypes=Object.keys(FACILITIES)
const label=(heading,code,ico)=>`<div class="panel-title">${icon(ico)}<h2>${heading}</h2><span>${code}</span></div>`
const iconButton=(action,ico,desc)=>`<button class="icon-button" data-action="${action}" aria-label="${desc}" title="${desc}">${icon(ico)}</button>`
let state=loadState(localStorage)
let blueprint=null
let audioOn=false
let saveAvailable=true
let toastTimer
const audio=createAudio()
const app=document.querySelector('#app')
app.innerHTML=`
<header class="header">
  <div class="brand">
    <span class="brand-symbol" aria-hidden="true"><i></i><b></b></span>
    <div><div class="brand-name">HALO<span> / 环形世界</span></div><div class="brand-sub">ORBITAL COLONY SYSTEMS</div></div>
  </div>
  <div class="mission"><i></i><div><span>任务链路已建立</span><small>KEPLER-186F <b>·</b> HALO-01</small></div></div>
  <div class="header-actions">
    ${iconButton('audio','volume-off','打开音效')}
    ${iconButton('logs','scroll','任务日志')}
    ${iconButton('help','circle-help','操作指南')}
  </div>
</header>
<main>
  <section class="resource-band" aria-label="资源储备" id="resources"></section>
  <section class="workspace" aria-label="殖民地控制台">
    <div class="viewport">
      <canvas id="orbit" aria-label="三维环体。拖动旋转，滚动或捏合缩放，点击扇区以选中。"></canvas>
      <div class="viewport-grid" aria-hidden="true"></div>
      <div class="frame-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="scene-heading"><div class="eyebrow"><span></span> LIVE ORBITAL FEED</div><h1>环体控制台</h1><p>开普勒-186f <b>/</b> 低轨建设区</p></div>
      <div class="layers" role="group" aria-label="数据图层">
        <button data-layer="orbit">${icon('orbit')}<span>轨道</span></button><button data-layer="power">${icon('zap')}<span>能网</span></button><button data-layer="ecology">${icon('leaf')}<span>生态</span></button>
      </div>
      <div id="orbit-marker" class="orbit-marker" aria-hidden="true"></div>
      <div class="view-bottom">
        <div id="layer-caption" class="coordinate"></div>
        <div class="view-controls" aria-label="视角控制">
          ${iconButton('zoom-out','minus','缩小环体')}${iconButton('zoom-in','plus','放大环体')}${iconButton('reset-camera','crosshair','重置视角')}
        </div>
      </div>
      <div class="viewport-error" id="viewport-error" hidden>此浏览器无法开启 WebGL。可用下方扇区导航继续建设。</div>
    </div>
    <aside class="panels telemetry" aria-label="殖民地监测">
      ${label('殖民地监测','TELEMETRY','activity')}
      <div id="telemetry"></div>
    </aside>
    <aside class="panels sector-panel" aria-label="扇区详情">
      ${label('扇区详情','SECTOR DATA','target')}
      <div id="sector"></div>
    </aside>
    <nav id="sector-nav" class="sector-nav" aria-label="扇区导航"></nav>
  </section>
  <section class="deck" id="deck" aria-label="建造设施">
    <div class="deck-header">
      <div>${icon('layers')}<h2>建造设施</h2><span>CONSTRUCTION</span></div>
      <small id="deck-hint">选择设施蓝图 <b>·</b> 按 1–6 快捷选择</small>
    </div>
    <div id="cards" class="cards"></div>
  </section>
</main>
<footer class="footer">
  <div class="clock">${icon('clock')} <span id="day-label"></span><div class="cycle" title="当前轨道日进度"><i id="cycle"></i></div></div>
  <div class="speeds" role="group" aria-label="模拟速度">
    <button data-speed="0" aria-label="暂停" title="暂停（空格）">${icon('pause')}</button>
    <button data-speed="1" aria-label="正常速度">1×</button><button data-speed="3" aria-label="三倍速度">3×</button><button data-speed="8" aria-label="八倍速度">8×</button>
  </div>
  <div class="save-state" id="save-state"><i></i><span>本地自动存档</span></div>
</footer>
<div class="toast" id="toast" role="status" hidden></div>
<dialog id="dialog" aria-labelledby="dialog-title"></dialog>`

const byId=id=>document.getElementById(id)
const dialog=byId('dialog')
const marker=byId('orbit-marker')
let orbit
try{
  orbit=createOrbit(byId('orbit'),{
    onSelect:index=>selectSector(index),
    onMarker:(x,y)=>{
      const canvas=byId('orbit')
      const visible=x>12 && x<canvas.clientWidth-68 && y>64 && y<canvas.clientHeight-52
      marker.style.visibility=visible?'visible':'hidden'
      if(visible) marker.style.transform=`translate3d(${x}px,${y}px,0)`
    },
  })
}catch {
  byId('viewport-error').hidden=false
  marker.hidden=true
  for(const button of app.querySelectorAll('.view-controls button')) button.disabled=true
}
app.querySelector('[data-action="audio"]').setAttribute('aria-pressed','false')

function notify(message,tone='info') {
  const toast=byId('toast')
  toast.dataset.tone=tone
  toast.textContent=message
  toast.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>{toast.hidden=true},2800)
}
function save() {
  try { localStorage.setItem('halo-ringworld-v1',JSON.stringify(state)); saveAvailable=true }
  catch { saveAvailable=false }
  byId('save-state').classList.toggle('warning',!saveAvailable)
  byId('save-state').querySelector('span').textContent=saveAvailable?'本地自动存档':'存档不可用'
}
function selectSector(index) {
  state.selected=index
  audio.play('select')
  render()
  save()
}
function selectBlueprint(type) {
  if(state.outcome==='lost') return notify('任务已结束，请从操作指南重新开始。','warn')
  blueprint=blueprint===type?null:type
  audio.play('select')
  render()
  if(blueprint && matchMedia('(max-width: 849px)').matches){
    byId('sector').parentElement.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'})
  }
}
function renderResources(net) {
  byId('resources').innerHTML=Object.entries(RESOURCES).map(([key,r])=>{
    const people=key==='people'
    const amount=people?state.people:Math.floor(state.stocks[key])
    const max=people?net.housing:LIMITS[key]
    return `<div class="resource" style="--accent:${r.color}">
      <div class="resource-icon">${icon(r.icon)}</div>
      <div class="resource-content"><span class="resource-name">${r.name}</span><div class="resource-amount">${amount}<small>${r.unit}</small></div></div>
      <div class="resource-side"><span class="${!people && net[key]<0?'negative':''}">${people?`/ ${max}`:`${change(net[key])}<small> /日</small>`}</span><div class="resource-line"><i style="width:${Math.min(100,amount/max*100)}%"></i></div></div>
    </div>`
  }).join('')
}
function renderTelemetry() {
  const score=Math.round(state.ecology)
  const morale=Math.round(state.morale)
  const positive=score>=65
  const history=state.history.slice(-22)
  const bins=[...Array(Math.max(0,22-history.length)).fill(null),...history]
  const alert=state.outcome==='lost'?'生存阈值失守':flare(state.day)?'恒星耀斑 · 光伏减产':isDrought(state.day)?'低湿区 · 净水减产':'轨道环境平稳'
  byId('telemetry').innerHTML=`
    <div class="telemetry-body">
      <div class="metric-kicker"><span>生态稳定度</span><small>BIOSPHERE</small></div>
      <div class="big-metric" style="--status:${positive?'var(--green)':'var(--amber)'}"><strong>${score}<small>%</small></strong><b><i></i>${positive?'稳定':'承压'}</b></div>
      <div class="histogram" aria-label="近 22 日生态历史">${bins.map(n=>n===null?'<i class="undated"></i>':`<i style="height:${n*.75+8}%" title="${Math.round(n)}%"></i>`).join('')}</div>
      <div class="mini-metric"><span>${icon('users')} 居民士气</span><b>${morale}%</b></div>
      <div class="mini-metric"><span>${icon('zap')} 能网供电</span><b>${Math.round(state.charge*100)}%</b></div>
      <div class="condition ${flare(state.day)||isDrought(state.day)||state.outcome==='lost'?'warning':''}">${icon('radio')}${alert}</div>
    </div>
    <div class="objective"><div><span>自治目标</span><b>${state.outcome==='stable'?'已达成':`${state.streak} / 5 日`}</b></div><p>人口 ≥100、生态 ≥85%、士气 ≥80%，并保持供应 5 日。</p></div>`
}
function renderSector() {
  const index=state.selected
  const plot=state.sectors[index]
  const selectedType=plot?.type ?? blueprint
  const item=selectedType && FACILITIES[selectedType]
  const cost=plot ? upgradeCost(plot) : item?.cost
  const canSpend=state.stocks.alloy>=cost
  const titles={energy:'能源',water:'净水',food:'食物',alloy:'合金',ecology:'生态',housing:'住房'}
  const values=item ? Object.entries(item.delta).map(([key,value])=>`<span>${titles[key]} <b class="${value<0?'negative':''}">${change(value*(1+((plot?.level??1)-1)*.65)).replace(/\.0$/,'')}${key==='housing'?'':'/日'}</b></span>`).join('') : ''
  let controls
  if(plot) controls=`<button class="primary" data-action="upgrade" ${plot.level===3||!canSpend||state.outcome==='lost'?'disabled':''}>${plot.level===3?'已升至最高等级':`升级设施 <small>${cost} 合金</small>`}</button>
    <div class="sector-actions"><button class="text-button" data-action="locate">${icon('crosshair')} 定位</button><button class="text-button" data-action="demolish" ${state.outcome==='lost'?'disabled':''}>${icon('trash')} 拆除</button></div>`
  else if(item) controls=`<button class="primary" data-action="deploy" ${!canSpend||state.outcome==='lost'?'disabled':''}>${canSpend?'部署设施':'合金不足'} <small>${cost} 合金</small></button><div class="sector-actions"><button class="text-button" data-action="locate">${icon('crosshair')} 定位</button><button class="text-button" data-action="clear-blueprint">${icon('x')} 取消</button></div>`
  else controls=`<button class="primary" data-action="choose-build">选择蓝图 ${icon('arrow-up-right')}</button><div class="sector-actions"><button class="text-button" data-action="locate">${icon('crosshair')} 定位扇区</button></div>`
  byId('sector').innerHTML=`<div class="sector-body">
    <div class="sector-id"><span>SEC–${pad(index+1)}</span><b class="${plot?'occupied':''}"><i></i>${plot?'已部署':item?'待部署':'空闲地块'}</b></div>
    <h3>${SECTORS[index][0]}</h3><div class="sector-en">${SECTORS[index][1]}</div>
    <div class="site-details">${item?`<h4 style="--accent:${item.color}">${icon(item.icon)}${item.name}<small>${plot?`LV. ${plot.level}`:'BLUEPRINT'}</small></h4><p>${item.description}</p><div class="output">${values}</div>`:`<div class="vacant">${icon('plus')}</div><p>这个扇区可接入环体的资源网络。选择蓝图，部署首座设施。</p>`}</div>
    ${controls}
  </div>`
}
function renderNav() {
  byId('sector-nav').innerHTML=SECTORS.map(([name],index)=>{
    const plot=state.sectors[index]
    const active=index===state.selected
    return `<button data-sector="${index}" class="${active?'selected':''}" aria-pressed="${active}" aria-label="${pad(index+1)} ${name}${plot?' '+FACILITIES[plot.type].name:' 空闲'}" title="${name}" style="--plot:${plot?FACILITIES[plot.type].color:'#718395'}"><i></i>${pad(index+1)}</button>`
  }).join('')
  byId('deck-hint').innerHTML=`已部署 <strong>${state.sectors.filter(Boolean).length} / 12</strong> <b>·</b> ${blueprint?'选择空闲扇区后部署':'按 1–6 快捷选择'}`
}
function renderCards() {
  byId('cards').innerHTML=facilityTypes.map((type,index)=>{
    const item=FACILITIES[type]
    const selected=blueprint===type
    return `<button class="build-card ${selected?'is-selected':''}" data-blueprint="${type}" aria-pressed="${selected}" style="--accent:${item.color}" ${state.outcome==='lost'?'disabled':''}>
      <span class="card-icon">${icon(item.icon)}</span><div class="card-info"><strong>${item.name}</strong><small>${item.en}</small></div>
      <span class="card-key">${index+1}</span><span class="card-cost">${icon('boxes')}${item.cost}</span>
    </button>`
  }).join('')
}
function render() {
  const focus=document.activeElement
  const key=focus instanceof HTMLButtonElement && Object.entries(focus.dataset).find(([name])=>['action','blueprint','sector'].includes(name))
  const net=forecast(state)
  renderResources(net)
  renderTelemetry()
  renderSector()
  renderNav()
  renderCards()
  if(key && !focus.isConnected){
    const attribute=key[0].replace(/[A-Z]/g,m=>'-'+m.toLowerCase())
    document.querySelector(`[data-${attribute}="${key[1]}"]`)?.focus({preventScroll:true})
  }
  marker.innerHTML=`<i></i><span>SEC–${pad(state.selected+1)}</span>`
  byId('layer-caption').innerHTML=state.layer==='orbit'?'<i></i> 拖动旋转 <b>/</b> 滚动或捏合缩放':state.layer==='power'?'<i></i> 琥珀 <b>发电</b> / 蓝 <b>用电</b>':'<i></i> 绿 <b>生态设施</b> / 红 <b>污染源</b>'
  byId('day-label').innerHTML=`轨道日 <b>${pad(state.day,3)}</b>`
  byId('cycle').parentElement.setAttribute('role','progressbar')
  byId('cycle').parentElement.setAttribute('aria-label','当前轨道日进度')
  updateCycle()
  for(const b of app.querySelectorAll('[data-speed],[data-layer]')){
    const active=b.dataset.layer===state.layer || Number(b.dataset.speed)===state.speed
    b.classList.toggle('active',active)
    b.setAttribute('aria-pressed',active)
    if(b.dataset.speed!==undefined) b.disabled=state.outcome==='lost'
  }
  orbit?.update(state)
}
function openDialog(kind){
  const titles={help:'操作指南',logs:'任务日志',demolish:'拆除设施',reset:'重新开始',stable:'殖民地已自治',lost:'殖民任务终止'}
  const bodies={
    help:`<div class="guide"><p>接管 HALO-01，在十二个扇区中建立能长期自给的轨道殖民地。</p><ol><li><b>建设</b>　点击环体或下方编号选择扇区，再选蓝图并部署。已建设施可升级两次，也可拆除并回收部分合金。</li><li><b>维持供应</b>　每天结算能源、净水、食物与合金。关注顶部净流量，用库存度过耀斑与低湿期。能源不足会降低设施效率。</li><li><b>恢复生态</b>　合金工厂产生污染，生态穹顶能消化污染。住房、口粮与宜居度共同决定移民和居民士气。</li><li><b>达成自治</b>　人口 ≥100、生态 ≥85%、士气 ≥80%，供应连续维持 5 天。生态或人口连续 4 日跌至 15% 或 18 人及以下时，任务终止。</li></ol><p>空格暂停，1–6 选蓝图。进度自动保存在当前浏览器。</p></div><button class="danger" data-action="reset">重新开始</button>`,
    logs:`<div class="log-list">${state.logs.map(entry=>`<div class="log ${entry.tone}"><span>DAY ${pad(entry.day,3)}</span><p>${entry.text}</p></div>`).join('')}</div>`,
    demolish:`<p>拆除 ${SECTORS[state.selected][0]} 的 ${FACILITIES[state.sectors[state.selected]?.type]?.name??'设施'}，回收基础建造成本的 40%。</p><button class="danger" data-action="confirm-demolish">确认拆除</button>`,
    reset:'<p>重置当前浏览器的殖民地存档，返回第 001 轨道日。</p><button class="danger" data-action="confirm-reset">重置殖民地</button>',
    stable:'<p>人口、生态与士气均达到自治目标，且供应连续稳定 5 天。可以继续扩展和经营殖民地。</p><button class="primary" data-action="close">继续运行</button>',
    lost:'<p>人口或生态连续四日处于生存阈值以下。可查看任务日志，或启动新的殖民任务。</p><button class="danger" data-action="reset">重新开始</button>',
  }
  dialog.innerHTML=`<div class="dialog-heading"><h2 id="dialog-title">${titles[kind]}</h2>${iconButton('close','x','关闭')}</div>${bodies[kind]}`
  if(!dialog.open) dialog.showModal()
}
function setSpeed(speed) {
  if(state.outcome==='lost') return
  state.speed=speed
  audio.play('click')
  render()
  save()
}
function operate(operation,success) {
  const error=operation()
  if(error){audio.play('warn');notify(error,'warn');return}
  audio.play('build')
  notify(success,'good')
  blueprint=null
  render()
  save()
}

app.addEventListener('click',async event=>{
  const button=event.target.closest('button')
  if(!button) return
  if(button.dataset.sector!==undefined) return selectSector(Number(button.dataset.sector))
  if(button.dataset.blueprint) return selectBlueprint(button.dataset.blueprint)
  if(button.dataset.speed!==undefined) return setSpeed(Number(button.dataset.speed))
  if(button.dataset.layer){state.layer=button.dataset.layer;audio.play('click');render();save();return}
  switch(button.dataset.action){
    case 'audio':
      try{
        audioOn=await audio.toggle()
        button.innerHTML=icon(audioOn?'volume':'volume-off')
        button.setAttribute('aria-pressed',audioOn)
        button.setAttribute('aria-label',audioOn?'关闭音效':'打开音效')
        button.title=audioOn?'关闭音效':'打开音效'
      } catch { notify('浏览器无法启动音频。','warn') }
      break
    case 'help': case 'logs': case 'demolish': case 'reset':
      openDialog(button.dataset.action); break
    case 'close': dialog.close(); break
    case 'confirm-reset':
      state=initialState();blueprint=null;dialog.close();orbit?.reset();render();save();notify('新殖民任务已启动','good');break
    case 'deploy':
      operate(()=>build(state,state.selected,blueprint),'设施已部署');break
    case 'upgrade':
      operate(()=>upgrade(state,state.selected),'设施已升级');break
    case 'confirm-demolish':
      dialog.close();operate(()=>demolish(state,state.selected),'已拆除并回收合金');break
    case 'locate': orbit?.locate(state.selected);break
    case 'zoom-in': orbit?.zoom(.83);break
    case 'zoom-out': orbit?.zoom(1.2);break
    case 'reset-camera': orbit?.reset();break
    case 'clear-blueprint': blueprint=null;render();break
    case 'choose-build':
      byId('deck').scrollIntoView({block:'nearest'})
      byId('cards').querySelector('button:not(:disabled)')?.focus({preventScroll:true})
      break
  }
})
window.addEventListener('keydown',event=>{
  if(dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
  if(event.key==='Escape' && blueprint){blueprint=null;render()}
  if(event.code==='Space' && !(event.target instanceof HTMLButtonElement)){
    event.preventDefault()
    setSpeed(state.speed?0:1)
  }
  const type=facilityTypes[Number(event.key)-1]
  if(type) selectBlueprint(type)
})
function updateCycle() {
  const cycle=byId('cycle')
  cycle.style.width=`\${state.phase*100}%`
  cycle.parentElement.setAttribute('aria-valuenow',Math.round(state.phase*100))
}
let previous=performance.now()
setInterval(()=>{
  const now=performance.now(),t=now-previous
  previous=now
  if(document.hidden || dialog.open || !state.speed) return
  state.phase+=t*state.speed/14000
  while(state.phase>=1){
    state.phase--
    const previousOutcome=state.outcome
    const lastLog=state.logs[0]
    tick(state)
    render()
    save()
    if(state.outcome!==previousOutcome && state.outcome){
      audio.play(state.outcome==='lost'?'warn':'success')
      openDialog(state.outcome)
      break
    }
    if(state.logs[0]!==lastLog && state.logs[0].tone==='warn') audio.play('warn')
  }
  byId('cycle').style.width=`${state.phase*100}%`
  byId('cycle').parentElement.setAttribute('aria-valuenow',Math.round(state.phase*100))
},90)
window.addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{previous=performance.now();if(document.hidden) save()})
render()
save()

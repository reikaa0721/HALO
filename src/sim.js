export const RESOURCES = {
  energy: { name: '能源', unit: 'MW', icon: 'zap', color: '#f5bf79' },
  water: { name: '净水', unit: 't', icon: 'droplets', color: '#6dddf6' },
  food: { name: '食物', unit: 't', icon: 'wheat', color: '#a5e7aa' },
  alloy: { name: '合金', unit: 't', icon: 'boxes', color: '#bcacf8' },
  people: { name: '人口', unit: '人', icon: 'users', color: '#f0f3f8' },
}
export const FACILITIES = {
  solar: {name:'光伏阵列', en:'SOLAR ARRAY', icon:'sun', color:'#ffc379', cost:24, description:'将恒星辐射转换为能源储备。耀斑期间的产量会下降。', delta:{energy:22}},
  water: {name:'净水设施', en:'WATER PLANT', icon:'droplets', color:'#6dddf6', cost:26, description:'回收环体的冷凝水，为居民与农场供水。',delta:{energy:-5,water:15}},
  farm: {name:'垂直农场', en:'VERTICAL FARM', icon:'sprout', color:'#9ae9a8', cost:32, description:'消耗水和电力来生产食物。环体生态越健康，收成越高。',delta:{energy:-5,water:-4,food:13}},
  alloy: {name:'合金工厂', en:'ALLOY FOUNDRY', icon:'factory', color:'#e2ac99', cost:38, description:'冶炼轨道回收材料，补充建设所需合金，并产生污染。',delta:{energy:-9,alloy:9,ecology:-2.1}},
  habitat: {name:'居住舱', en:'HABITAT', icon:'house', color:'#b8b5f8', cost:36, description:'提供住房与生活空间。移民需要稳定的食物、水和电力。',delta:{energy:-4,housing:36}},
  forest: {name:'生态穹顶', en:'BIOSPHERE', icon:'leaf', color:'#68e3b6', cost:42, description:'消耗水和电力以吸收工厂污染，提升农业与宜居度。',delta:{energy:-3,water:-3,ecology:3.4}},
}
export const SECTORS = [
  ['晨曦港','AURORA PORT'], ['静海舱','TRANQUILITY'], ['银沙原','SILVER DUNES'],
  ['青穹站','VERDANT VAULT'], ['天镜湖','SKY MIRROR'], ['远日湾','APHELION BAY'],
  ['极光脊','AURORA RIDGE'], ['星渊坞','STAR DOCK'], ['白桦谷','BIRCH VALLEY'],
  ['零度带','ZERO BELT'], ['回声坪','ECHO FIELD'], ['曙光门','DAWN GATE'],
]
export const LIMITS = {energy:180,water:180,food:180,alloy:240}
export const VERSION = 1
export function initialState() {
  return {
    version: VERSION, day: 1, phase: 0, speed: 1, people: 68, ecology: 72, morale: 84, charge: 1,
    stocks: { energy: 94, water: 72, food: 58, alloy: 124 },
    sectors: ['solar', 'water', null, 'forest', 'farm', null, 'habitat', 'alloy', null, null, 'habitat', 'solar'].map(type=>type ? {type,level:1} : null),
    selected: 2, layer: 'orbit', outcome:null, endurance:0, streak:0,
    logs:[{day:1,text:'环体姿态锁定，殖民地建设权限已开放。',tone:'good'}],
    history: [72],
  }
}
const clamp = (value, low, high) => Math.min(high,Math.max(low,value))
export const flare = day => day % 14 >= 11
export const isDrought = day => day % 19 >= 16
export function addLog(state,text,tone='info') {
  state.logs.unshift({day:state.day,text,tone})
  state.logs.length = Math.min(36,state.logs.length)
}
export function forecast(state) {
  const total = {energy:0, water:0, food:0, alloy:0, ecology:0, housing:24}
  const demand = {energy:state.people*.15,water:state.people*.115,food:state.people*.125}
  const efficiency = clamp(.48 + state.ecology / 144,.48,1.16)
  for (const plot of state.sectors) {
    if (!plot) continue
    const scale = 1 + (plot.level-1)*.65
    for (const [key,value] of Object.entries(FACILITIES[plot.type].delta)) {
      if (key === 'energy' && value < 0) { demand.energy -= value*scale; continue }
      let output = value*scale
      if (plot.type === 'solar' && flare(state.day)) output *= .48
      if (plot.type === 'water' && isDrought(state.day)) output *= .58
      if (key === 'food') output *= efficiency
      total[key] += output
    }
  }
  const charge=clamp((state.stocks.energy+total.energy)/demand.energy,0,1)
  const waterUsedByFacilities = -state.sectors.reduce((sum,plot)=>{
    const usage=plot && FACILITIES[plot.type].delta.water
    return usage < 0 ? sum+usage*(1+(plot.level-1)*.65) : sum
  },0)
  const waterProduction = total.water+waterUsedByFacilities
  const waterFactor = waterUsedByFacilities ? clamp((state.stocks.water+waterProduction*charge-demand.water)/waterUsedByFacilities,0,1) : 1
  return {
    energy:total.energy-demand.energy,
    water:waterProduction*charge-waterUsedByFacilities*waterFactor-demand.water,
    food:total.food*charge*waterFactor-demand.food,
    alloy:total.alloy*(.35+.65*charge),
    ecology:total.ecology*(.35+.65*charge)*(.4+.6*waterFactor)-.55-state.people*.008,
    housing:total.housing, charge,
  }
}
export function tick(state) {
  state.day++
  if (state.day%14===11) addLog(state,'恒星耀斑抵达，光伏输出降至 48%。','warn')
  if (state.day%14===0) addLog(state,'耀斑结束，光伏输出恢复。','good')
  if (state.day%19===16) addLog(state,'环体进入低湿区，净水产量降至 58%。','warn')
  if (state.day%19===0) addLog(state,'环体离开低湿区，净水产量恢复。','good')
  const net=forecast(state)
  const shortages = ['energy','water','food'].filter(key=>state.stocks[key]+net[key]<0)
  for (const key of Object.keys(LIMITS)) state.stocks[key]=clamp(state.stocks[key]+net[key],0,LIMITS[key])
  state.charge=net.charge
  state.ecology=clamp(state.ecology + net.ecology - .7*shortages.length,0,100)
  const target=clamp(57+state.ecology*.49-shortages.length*24-Math.max(0,state.people-net.housing)*1.4,5,100)
  state.morale+= (target-state.morale)*.22
  if (shortages.length && state.day%3===0) addLog(state,`储备告急 · ${shortages.map(key=>RESOURCES[key].name).join('、')}`,'warn')
  if (state.morale>=70 && !shortages.length && state.day%2===0) {
    state.people+=Math.max(0,Math.min(net.housing-state.people,state.morale>=92?3:2))
  }
  if (state.morale<48 && state.day%2===0) state.people=Math.max(0,state.people-2)
  state.streak=state.people>=100 && state.ecology>=85 && state.morale>=80 && !shortages.length ? state.streak+1 : 0
  state.endurance=state.ecology<=15 || state.people<=18 ? state.endurance+1 : 0
  state.history.push(state.ecology)
  if (state.history.length>32) state.history.shift()
  if (!state.outcome && state.streak>=5) {
    state.outcome='stable'
    addLog(state,'自治目标达成。环体已获准持续运行。','good')
  }
  if (state.outcome!=='lost' && state.endurance>=4) {
    state.outcome='lost'
    state.speed=0
    addLog(state,'连续四个轨道日低于生存阈值，殖民任务终止。','warn')
  }
}
export function build(state,index,type) {
  if (!FACILITIES[type] || !Number.isInteger(index) || index<0 || index>=SECTORS.length) return '地块不可用'
  if (state.outcome==='lost') return '任务已结束'
  if (state.sectors[index]) return '此扇区已占用'
  const cost=FACILITIES[type].cost
  if (state.stocks.alloy<cost) return '合金不足'
  state.stocks.alloy-=cost
  state.sectors[index]={type,level:1}
  addLog(state,`${SECTORS[index][0]} · ${FACILITIES[type].name}已上线。`,'good')
}
export function upgrade(state,index) {
  const plot = state.sectors[index]
  if (state.outcome==='lost' || !plot || plot.level>=3) return '无法升级'
  const cost = upgradeCost(plot)
  if (state.stocks.alloy<cost) return '合金不足'
  state.stocks.alloy-=cost
  plot.level++
  addLog(state,`${SECTORS[index][0]} · ${FACILITIES[plot.type].name}升级至 Lv.${plot.level}。`,'good')
}
export const upgradeCost = plot => Math.ceil(FACILITIES[plot.type].cost*(.6+.26*plot.level))
export function demolish(state,index) {
  const plot=state.sectors[index]
  if (!plot || state.outcome==='lost') return '无法拆除'
  state.stocks.alloy=clamp(state.stocks.alloy+Math.floor(FACILITIES[plot.type].cost*.4),0,LIMITS.alloy)
  state.sectors[index]=null
  addLog(state,`${SECTORS[index][0]} · ${FACILITIES[plot.type].name}已拆除。`)
}
export function loadState(storage) {
  try {
    const raw=JSON.parse(storage.getItem('halo-ringworld-v1'))
    if (raw?.version===VERSION && raw.sectors?.length===SECTORS.length &&
      raw.sectors.every(plot=>!plot || Object.hasOwn(FACILITIES,plot.type) && [1,2,3].includes(plot.level)) &&
      Object.keys(LIMITS).every(key=>Number.isFinite(raw.stocks?.[key]))) {
      return {...initialState(),...raw}
    }
  } catch { /* New session if local storage is unavailable. */ }
  return initialState()
}

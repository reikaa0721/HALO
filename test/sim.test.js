import test from 'node:test'
import assert from 'node:assert/strict'
import {build,demolish,forecast,initialState,loadState,tick,upgrade,upgradeCost} from '../src/sim.js'

test('construction, upgrading, and salvage change resources and production',()=>{
  const state=initialState()
  const before=forecast(state).water
  assert.equal(build(state,2,'water'),undefined)
  assert.equal(state.stocks.alloy,98)
  assert.ok(forecast(state).water>before)
  assert.equal(build(state,2,'solar'),'此扇区已占用')
  const cost=upgradeCost(state.sectors[2])
  assert.equal(upgrade(state,2),undefined)
  assert.equal(state.stocks.alloy,98-cost)
  assert.equal(state.sectors[2].level,2)
  assert.equal(demolish(state,2),undefined)
  assert.equal(state.stocks.alloy,108-cost)
  assert.equal(forecast(state).water,before)
})

test('weather disruptions lower real output and leave an entry in the log',()=>{
  const state=initialState()
  state.day=10
  const baseline=forecast(state)
  tick(state)
  assert.ok(forecast(state).energy<baseline.energy)
  assert.match(state.logs[0].text,/耀斑/)
  state.day=15
  tick(state)
  assert.ok(forecast(state).water<baseline.water)
  assert.match(state.logs[0].text,/低湿区/)
})

test('an expansion from starting conditions can earn a stable colony',()=>{
  const state=initialState()
  build(state,2,'forest')
  build(state,5,'habitat')
  build(state,8,'solar')
  for(let i=0;i<38 && !state.outcome;i++){
    tick(state)
    if(i===4) build(state,9,'water')
    if(i===9) upgrade(state,4)
  }
  assert.equal(state.outcome,'stable')
  assert.ok(state.people>=100)
  assert.ok(state.ecology>=85)
  assert.equal(state.streak,5)
})

test('unchecked collapse ends the colony and disables construction',()=>{
  const state=initialState()
  state.ecology=0
  state.people=16
  state.sectors.fill(null)
  state.stocks={energy:0,water:0,food:0,alloy:200}
  for(let i=0;i<4;i++) tick(state)
  assert.equal(state.outcome,'lost')
  assert.equal(state.speed,0)
  assert.equal(build(state,0,'solar'),'任务已结束')
  assert.equal(state.stocks.energy,0)
  assert.equal(state.charge,0)
})

test('loading restores buildings and handles unreadable saves',()=>{
  const state=initialState()
  build(state,2,'water')
  assert.deepEqual(loadState({getItem:()=>JSON.stringify(state)}),state)
  assert.deepEqual(loadState({getItem:()=>'{invalid'}),initialState())
})

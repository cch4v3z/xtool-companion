const {trackingData,scanGaps}=require('./diagnostics.js')
const assert=require('node:assert/strict')
const lines=require('node:fs').readFileSync('simulated-history.csv','utf8').trim().split(/\r?\n/)
// This controlled fixture contains only unquoted numeric fields.
const [,actual,desired]=lines.shift().split(',')
const points=lines.map(line=>{
  const [t,a,b]=line.split(',').map(Number)
  return {t,values:{[actual]:a,[desired]:b}}
})
const c=trackingData(points,actual,desired,10)
const {groups}=scanGaps(c,points)
const peak=c.result.rows[groups[0].peak]
assert.deepEqual([c.result.n,c.flags,groups.length,peak.t,peak.current,peak.reference,peak.delta],[161,29,2,10000,85,30,55])
console.log({pairs:c.result.n,outside:c.flags,events:groups.length,peak})

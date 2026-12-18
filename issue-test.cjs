const {scanGaps,gapPattern}=require('./diagnostics.js'),assert=require('node:assert/strict')
const points=Array.from({length:20},(_,t)=>({t}))
const rows=points.map(({t})=>({t,reference:100,current:t>=5&&t<=10?75:100,delta:t>=5&&t<=10?-25:0}))
const c={result:{rows},tolerance:null}
const group=scanGaps(c,points).groups[0]
assert.deepEqual(group,{start:5,end:10,peak:5})
assert.match(gapPattern(rows,group),/persisted/)
c.tolerance=25
assert.equal(scanGaps(c,points).groups.length,0)
c.tolerance=10
rows.splice(7,1)
assert.equal(scanGaps(c,points).groups.length,2)
rows[5].delta=30
assert.equal(scanGaps(c,points).groups.length,3)
console.log('Gap boundaries passed')

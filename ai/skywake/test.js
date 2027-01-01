// node skywake/test.js · 只读飞行内核，无 DOM、存档或网络访问。
'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const F = runInNewContext(readFileSync(join(__dirname,'flight.js'),'utf8')+'\nFlight;');
const rest = {x:0,y:0};
const idle = ()=>{};
const sizes = [[1440,900],[768,1024],[390,844],[320,568],[844,390],[2560,1080]];

// 持续追踪屏幕上的风环，含镜头接近时的投影偏移。不能直接修改飞机位置。
function fly(stage,g,rate,bonus=false) {
  const a=F.create(stage);
  let stars=0;
  for(let n=0;n<60*rate&&a.state==='flying';n++) {
    const gate=a.queue[0], list=F.targets(a,gate,g);
    const p=bonus&&list[2]?list[2]:list[0];
    const k=1/(1+Math.max(0,gate.eta-a.time-.78)**1.45*.5);
    const aim={x:p.x*k-a.x*(1-k)*.18,y:p.y*k-(1-k)*(.06*g.h/g.sy+a.y*.18)};
    F.tick(a,1/rate,g,{aim},e=>{if(e.bonus)stars++;});
  }
  assert.equal(a.state,'arrival');
  assert.equal(a.passed,a.route.path.length);
  assert.equal(a.longest,a.passed);
  assert.equal(F.stars(a),3);
  assert.equal(stars,bonus?a.route.path.filter(p=>p[4]).length:0);
  for(let i=0;i<225;i++) F.tick(a,1/60,g,rest,idle);
  assert.equal(a.state,'won');
  return a.score;
}
for(const size of sizes) {
  const g=F.geometry(...size);
  for(let i=0;i<3;i++) {
    const score=fly(i,g,60);
    assert.equal(fly(i,g,120),score);
    if(i>0) assert.ok(fly(i,g,60,true)>score);
  }
  // 检查无尽岔路在响应该局种子和移动振幅时不会跳变、出界或与雷云重叠。
  for(let seed=0;seed<=63;seed++) {
    const a=F.create(3,seed===63?1.65:seed*.1),gate=a.queue[4];
    let prev;
    for(let step=-180;step<=0;step++) {
      const list=F.targets(a,gate,g,gate.eta+step/60);
      const [wind,storm,star]=list;
      for(const obj of [wind,star]) {
        assert.ok(Math.abs(obj.x)<=1&&Math.abs(obj.y)<=1);
        assert.ok(Math.hypot((obj.x-storm.x)*g.sx,(obj.y-storm.y)*g.sy)>=(obj.r+storm.r)*g.u);
      }
      if(prev) list.forEach((p,i)=>assert.ok(Math.hypot(p.x-prev[i].x,p.y-prev[i].y)<.02));
      prev=list;
    }
  }
}
console.log('OK · 横竖屏全部航段、星环岔路、不同刷新率与无尽环可达性');

const g=F.geometry(1280,800);
function cross(a,type='wind') {
  const gate=a.queue[0],options=F.targets(a,gate,g,gate.eta);
  const point=options.find(obj=>obj.type===type)||{x:1,y:-1};
  a.time=gate.eta-.002; a.x=point.x; a.y=point.y;
  let event;
  F.tick(a,.008,g,rest,e=>{event=e;});
  return event;
}
const a=F.create(0);
assert.equal(F.sing(a),false);
for(let n=0;n<4;n++) assert.ok(cross(a).perfect);
assert.equal(a.charge,4);assert.ok(F.sing(a));assert.equal(F.sing(a),false);
const rescue=cross(a,'miss');assert.ok(rescue.magic);assert.equal(rescue.value,320);
assert.equal(a.charge,0);a.song=0;
assert.equal(cross(a,'miss').type,'miss');assert.equal(a.streak,0);assert.equal(a.health,3);
for(let n=2;n>=0;n--) { assert.equal(cross(a,'storm').type,'shock'); assert.equal(a.health,n); }
assert.equal(a.state,'lost');assert.equal(F.stars(a),0);
const short=F.create(0);
while(short.state==='flying')cross(short,short.count<8?'wind':'miss');
assert.equal(short.health,3);assert.equal(short.state,'lost');
const ending=F.create(1);
while(ending.queue.length>1)cross(ending);
assert.equal(cross(ending,'storm').type,'shock');assert.equal(ending.state,'arrival');
for(let i=0;i<60;i++)F.tick(ending,1/60,g,rest,idle);
assert.equal(ending.hit,0);
const endless=F.create(3,1.65);
for(let n=0;n<250;n++) {cross(endless);assert.equal(endless.queue.length,6);assert.ok(endless.queue[0].eta>endless.time);}
assert.equal(endless.state,'flying');assert.equal(endless.passed,250);
while(endless.state==='flying'&&endless.count<260)cross(endless,'miss');
assert.equal(endless.state,'lost');assert.equal(endless.health,0);
console.log('OK · 鲸歌双倍、失误与雷击、目标不足、抵达特效消退、无尽队列与结算');

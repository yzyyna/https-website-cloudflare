/* 纯飞行逻辑。坐标以可操控区域的半宽、半高为单位，航线时间不依赖屏幕大小。 */
'use strict';
const Flight = (() => {
  const {sin, cos, min, max, hypot, floor, round} = Math;
  const clamp = (v,a,b) => max(a,min(b,v));
  const routes = [
    {name:'晴岚群岛', goal:9, gap:2.32, radius:.158, story:'灯塔第一次听见了鲸的呼唤。',
      // x, y, 振幅, 雷云分布轴（3/9 横向、6/12 纵向）, 岔路
      path:[[0,0],[4,-1],[7,-4],[3,-6],[-2,-4],[-6,1],[-7,5,0,3],[-2,6,0,12],[3,3,0,9],[7,-1,0,6],[4,-5,0,9],[-2,-4,0,3],[-6,1,0,12],[-3,4,0,3],[2,3,0,9],[0,0]]},
    {name:'暮霞风峡', goal:13, gap:2, radius:.146, story:'暮色越过峡谷，远处传来了第二声回应。',
      path:[[0,0],[5,-3,0,9],[7,3,0,12],[3,6,0,9],[-3,4,2,3],[-7,0,2,6],[-4,-5,2,3],[1,-6,0,9],[6,-3,1,6,1],[3,3,2,9],[-3,6,1,12],[-5,0,2,3],[-1,-5,2,6],[5,-2,2,9,1],[6,4,0,12],[0,6,2,3],[-6,2,1,12],[-4,-4,2,3],[2,-5,2,6],[0,0,0,9]]},
    {name:'星潮之夜', goal:17, gap:1.78, radius:.136, story:'星河的尽头，离群的幼鲸终于回到了家。',
      path:[[0,0],[-4,4,2,12],[-7,-2,2,3],[-2,-6,1,6],[4,-4,2,9],[6,2,2,12,1],[1,5,2,3],[-5,4,1,12],[-3,-3,2,3,1],[3,-5,2,6],[6,0,2,9],[2,5,2,12],[-4,3,2,3],[-6,-3,1,6,1],[0,-6,2,9],[5,-1,2,6],[3,5,2,9],[-3,4,1,12,1],[-6,-2,2,3],[-1,-5,2,6],[5,-2,2,9],[4,4,2,12,1],[-2,4,2,3],[0,0,0,12]]},
    {name:'无尽天际', goal:0, gap:1.86, radius:.14}
  ];
  function geometry(w,h) {
    const u=min(w*.87,h), sx=min(.388*w,.74*u), sy=min(.31*h,.66*u);
    return {w,h,u,sx,sy,cx:w/2,cy:h*.537};
  }
  function create(stage,seed=1) {
    const route=routes[stage];
    const a={stage,route,time:0,x:0,y:0,vx:0,vy:0,roll:0,pitch:0,seed,
      health:3,charge:0,song:0,hit:0,streak:0,longest:0,passed:0,perfect:0,score:0,
      count:0,queue:[],state:'flying',finish:0};
    refill(a); return a;
  }
  function refill(a) {
    const {route,queue}=a;
    while(queue.length<6) {
      const last=queue[queue.length-1], i=last?last.i+1:0;
      if(route.path && i>=route.path.length) break;
      const gap=route.path?route.gap:max(1.31,route.gap-i*.012);
      const eta=last?last.eta+gap:3.2;
      const p=i*1.14+a.seed;
      const [x,y,swing,storm,fork]=route.path?route.path[i]:i===0?[0,0]:
        [6.2*sin(p),5.3*cos(p*1.21),min(2,i*.31),3*(1+i%4),i%4===0];
      queue.push({i,eta,x:x/10,y:y/10,swing:(swing||0)*.092,storm,fork});
    }
  }
  // Simulation and perspective rendering query the same positions, including at the exact crossing time.
  function targets(a,gate,g,time=a.time) {
    const phase=gate.i*3.82+(time-gate.eta)*1.42, r=a.route.radius;
    const x=gate.x+gate.swing*sin(phase), y=gate.y+gate.swing*cos(phase)*.7;
    const list=[{x,y,r,type:'wind'}];
    const dx=g.u/g.sx,dy=g.u/g.sy;
    if(gate.storm) {
      const horizontal=gate.storm%6!==0;
      // Fix the side to the route, even when the moving ring crosses the centre line.
      const sign=gate.x<0?1:-1, vertical=gate.y<0?1:-1;
      const off=.35+.046*sin(phase*1.24);
      const cloud={x,y,r:.142,type:'storm'};
      list.push(cloud);
      if(gate.fork) {
        const alt={x:clamp(x+sign*.58*dx,-.88,.88),y:y*.42-.24*cos(phase),r:r*.78,type:'star'};
        cloud.x=(x+alt.x)/2;
        cloud.y=(vertical>0?max(y,alt.y):min(y,alt.y))+vertical*.28*dy;
        list.push(alt);
      } else if(horizontal) cloud.x+=sign*off*dx;
      else cloud.y+=vertical*off*dy;
    }
    return list;
  }
  function distance(g,p,q) { return hypot((p.x-q.x)*g.sx,(p.y-q.y)*g.sy)/g.u; }
  function sing(a) {
    if(a.state!=='flying'||a.charge<4||a.song>0) return false;
    a.charge=0; a.song=4.55; return true;
  }
  function cross(a,g,gate,emit) {
    const items=targets(a,gate,g,gate.eta), wind=items[0], storm=items[1], star=items[2];
    const magic=a.song>0, bonus=star && distance(g,a,star)<=star.r;
    const ring=bonus?star:wind, error=distance(g,a,ring);
    a.count++;
    if(error<=ring.r||magic) {
      const perfect=error<ring.r*.43;
      a.passed++; a.streak++; a.longest=max(a.longest,a.streak);
      if (perfect) a.perfect++;
      const value=((bonus?240:100)+(perfect?60:0)+min(10,a.streak-1)*15)*(magic?2:1);
      a.score+=value;
      if (!magic) a.charge=min(4,a.charge+(bonus?2:1));
      emit({type:'pass',value,perfect,bonus:!!bonus,magic,ring});
    } else {
      const struck=storm && distance(g,a,storm)<=storm.r;
      a.streak=0;
      if(struck||!a.route.path) { a.health--; a.hit=.65; }
      emit({type:struck?'shock':'miss'});
    }
    if(a.health===0) a.state='lost';
    else if(a.count===a.route.path?.length) {
      a.state=a.passed>=a.route.goal?'arrival':'lost';
    }
  }
  function tick(a,dt,g,input,emit) {
    if (a.state==='arrival') {
      a.hit=max(0,a.hit-dt); a.song=max(0,a.song-dt);
      a.finish+=dt; a.time+=dt;
      a.x*=Math.exp(-dt*2); a.y+=(.55-a.y)*(1-Math.exp(-dt*2)); a.roll*=Math.exp(-dt*3);
      if(a.finish>=3.6) a.state='won';
      return;
    }
    if (a.state!=='flying') return;
    const gate=a.queue[0];
    const step=min(dt,gate.eta-a.time);
    const steer=(k,accel,span)=>{
      const v='v'+k;
      const desired=input.aim?clamp((input.aim[k]-a[k])*14,-2.35,2.35):accel*1.6;
      const limit=1.4*g.u/span;
      a[v]+=(clamp(desired,-limit,limit)-a[v])*(1-Math.exp(-step*17));
      a[k]=clamp(a[k]+a[v]*step,-1,1);
      if(absEdge(a[k],a[v])) a[v]=0;
    };
    steer('x',input.x,g.sx); steer('y',input.y,g.sy);
    a.roll+=(a.vx*.278-a.roll)*(1-Math.exp(-step*6));
    a.pitch+=(-a.vy*.35-a.pitch)*(1-Math.exp(-step*7));
    a.time+=step; a.song=max(0,a.song-step); a.hit=max(0,a.hit-step);
    if(a.time>=gate.eta-1e-8) {
      cross(a,g,gate,emit); a.queue.shift();
      if(a.state==='flying') refill(a);
      if(dt-step>1e-7) tick(a,dt-step,g,input,emit);
    }
  }
  function absEdge(x,v) { return x*v>0 && Math.abs(x)>=1; }
  function stars(a) {
    if(!a.route.path||a.passed<a.route.goal||!a.health) return 0;
    return 1+Number(a.passed>=round(a.route.path.length*.84))+
      Number(a.passed===a.route.path.length && a.perfect>=a.route.path.length/2);
  }
  return {routes,geometry,create,targets,sing,tick,stars};
})();

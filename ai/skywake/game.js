/* 菜单、输入、合成音效和逐帧调度。 */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const canvas=$('world'), panel=$('panel'), routes=Flight.routes;
  const art=SkyArt.paint(canvas);
  if(!art) { $('home').hidden=$('tools').hidden=true; $('error').hidden=false; return; }
  const storageKey='skywake.log.v1';
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  const touch=matchMedia('(pointer:coarse)');
  function load() {
    let data;
    try { data=JSON.parse(localStorage.getItem(storageKey)); } catch { /* In-memory log */ }
    const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:0;
    const values=(key,limit)=>routes.map((_,i)=>Array.isArray(data?.[key])?valid(data[key][i],limit):0);
    const stars=values('stars',3);
    return {stars,best:values('best',99999999),sound:data?.sound!==false};
  }
  const log=load();
  let memoryOnly=false;
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify(log)); }
    catch { memoryOnly=true; }
  }
  function unlocked() {
    for(let i=0;i<3;i++) if(!log.stars[i]) return i;
    return 3;
  }
  // A filtered air stream, short glass pings and a gliding whale call. No audio files.
  let audio,wind,filter;
  function awaken() {
    if(!log.sound) return;
    try {
      if(!audio) {
        const Context=window.AudioContext||window.webkitAudioContext;
        if(!Context) return;
        audio=new Context();
        const n=audio.sampleRate*2,buf=audio.createBuffer(1,n,audio.sampleRate),a=buf.getChannelData(0);
        for(let i=0;i<n;i++) a[i]=Math.random()*2-1;
        const noise=audio.createBufferSource();noise.loop=true;noise.buffer=buf;
        filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=500;
        wind=audio.createGain();wind.gain.value=0;
        noise.connect(filter).connect(wind).connect(audio.destination); noise.start();
      }
      if(audio.state!=='running') audio.resume()?.catch(()=>{});
    } catch { /* Continue silently when output is restricted. */ }
  }
  function hush() { try { audio?.suspend()?.catch(()=>{}); } catch {} }
  function breeze(value) {
    if(!wind||!log.sound) return;
    try {
      wind.gain.setTargetAtTime(value*.23,audio.currentTime,.19);
      filter.frequency.setTargetAtTime(300+value*650,audio.currentTime,.12);
    } catch {}
  }
  function tone(start,end,duration,loud=.12,delay=0,wave='sine') {
    if(!audio||!log.sound) return;
    try {
      const o=audio.createOscillator(), v=audio.createGain(), t=audio.currentTime+delay;
      o.type=wave; o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration*.83);
      v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(loud,t+Math.min(.06,duration*.16));
      v.gain.exponentialRampToValueAtTime(.0001,t+duration);
      o.connect(v).connect(audio.destination);o.start(t);o.stop(t+duration+.04);
    } catch {}
  }
  function call() { tone(177,345,2.3,.19); tone(333,178,2.5,.13,.64);tone(690,324,2.3,.045,.51); }
  function soundIcon() {
    const el=$('audio'),label=log.sound?'关闭声音':'开启声音';
    el.title=label; el.setAttribute('aria-label',label);el.querySelector('use').setAttribute('href',log.sound?'#i-sound':'#i-mute');
  }
  $('audio').onclick=e=>{
    if(mode==='play'&&e.detail) $('audio').blur();
    log.sound=!log.sound;save();soundIcon();
    if(log.sound) { awaken();tone(520,840,.28); } else hush();
  };
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try { if(document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { $('full').hidden=true; }
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement, label=active?'退出全屏':'全屏';
    $('full').title=label;$('full').setAttribute('aria-label',label);$('full').querySelector('use').setAttribute('href',active?'#i-fit':'#i-full');
  });
  const keys=new Set(), input={x:0,y:0,aim:null},effects=[];
  const ctrl=['KeyA','KeyD','KeyS','KeyW','ArrowDown','ArrowUp','ArrowRight','ArrowLeft'];
  let a=null,g,mode='home',finger=null,frame=0,last=null,skyTime=.86,nextHud=0;
  let tipUntil=0,seenSong=false,seenStorm=false,seenFork=false,seenMotion=false;
  function release() {
    keys.clear();input.x=input.y=0;input.aim=null;
    if(finger && canvas.hasPointerCapture(finger.id)) canvas.releasePointerCapture(finger.id);
    finger=null;
  }
  function resize() {
    g=Flight.geometry(innerWidth,innerHeight);art.size(a?(a.stage===3?2:a.stage):0);
    draw();
  }
  const symbol=(name,cls='')=>`<svg aria-hidden="true" class="symbol ${cls}"><use href="#i-${name}"/></svg>`;
  const rating=n=>`<span class="stars" aria-label="${n} 星">${[1,2,3].map(i=>symbol('star',i<=n?'on':'')).join('')}</span>`;
  function modal(sub,title,html,actions=[],dismiss=true) {
    $('sub').textContent=sub;$('heading').textContent=title;$('body').innerHTML=html;
    $('close').hidden=!dismiss;
    const opts=$('options');opts.replaceChildren();opts.hidden=!actions.length;
    for(const [text,fn,cls='text'] of actions) {
      const b=document.createElement('button');b.className=cls;b.textContent=text;b.onclick=fn;opts.append(b);
    }
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;(panel.querySelector('.gold')||panel.querySelector('.route:enabled')||$('close')).focus({preventScroll:true});
  }
  function close() { if(panel.open) panel.close(); }
  function dismiss() {
    if(mode==='paused') resume();
    else if(mode==='home') close();
    else if(mode==='results') home();
  }
  $('close').onclick=dismiss;
  panel.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  function guide() {
    const info=[['plane','飞行会自动向前。移动鼠标、按方向键或 WASD 转向。触屏可在任意位置拖动，松手保持航向。'],
      ['ring','让机身白点穿过金环，贴近环心有额外分。避开闪电雷云，三次雷击将结束飞行。'],
      ['song','穿过 4 个风环后按空格或点亮起的鲸尾。鲸歌持续 4.5 秒，自动收环、免疫雷击，得分翻倍。'],
      ['star','紫色星环是高分岔路，能攒两格鲸歌。全收且至少一半命中环心，可获三星。']];
    modal('PILOT LOG','飞行手册',info.map(([icon,text])=>`<div class="row">${symbol(icon)}<span>${text}</span></div>`).join('')+'<p>飞行中按 P 或 Esc 暂停。</p>',[['开始飞行',()=>start(unlocked()),'gold']]);
  }
  function map() {
    const max=unlocked();
    const items=routes.map((route,i)=>{
      const locked=i>max,desc=locked?'通过上一航段解锁':i===3?'漏环也会受损':`风环目标 ${route.goal} / ${route.path.length}`;
      return `<button class="route" data-route="${i}" ${locked?'disabled':''}><b>0${i+1}</b><span>${route.name}<small>${desc}${log.best[i]?' · 最高 '+log.best[i]:''}</small></span>${locked?symbol('lock'):i<3?rating(log.stars[i]):symbol('song')}</button>`;
    });
    modal('FLIGHT PATH','航线图',items.join('')+(memoryOnly?'<p>存档不可用，进度仅在本次打开期间保留。</p>':''));
    $('body').querySelectorAll('.route').forEach(b=>b.onclick=()=>start(Number(b.dataset.route)));
  }
  function label() { $('launch').querySelector('span').textContent=['开始飞行','继续飞行','继续飞行','无尽飞行'][unlocked()]; }
  function home() {
    close();release();mode='home';a=null;breeze(0);label();
    $('home').hidden=false;$('full').hidden=!document.fullscreenEnabled;
    $('hud').hidden=$('pause').hidden=true;
    resize();last=null;loop();
  }
  function tip(text,duration) { $('tip').textContent=text;tipUntil=a.time+duration; }
  function start(index) {
    if(index>unlocked()) return;
    awaken();close();release();
    a=Flight.create(index,Math.random()*6.28);mode='play';effects.length=0;last=null;
    seenFork=seenSong=seenMotion=seenStorm=false;
    $('home').hidden=$('full').hidden=true;$('hud').hidden=$('pause').hidden=false;
    $('name').textContent=a.route.name;
    $('pause').blur();$('audio').blur();
    $('song').hidden=false;
    resize();
    tip(index===3?'无尽飞行 · 漏环或触雷都会受损':`${touch.matches?'拖动屏幕':'移动鼠标或用方向键'}，让白点穿过 ${a.route.goal} 道金环`,4.8);
    tone(235,665,.49,.12);breeze(.5);hud();loop();
  }
  function pause() {
    if(mode!=='play'||a.state!=='flying') return;
    release(); mode='paused';hush();
    modal('PAUSED','飞行暂停',`<p>${a.route.name} · ${a.passed} 道风环 · ${a.score} 分</p><p>${touch.matches?'在任意位置拖动转向，点击鲸尾释放鲸歌。':'方向键或鼠标转向，空格释放鲸歌。'}</p>`,[['继续飞行',resume,'gold'],['重新起飞',()=>start(a.stage)],['返回主菜单',home]]);
    stop();
  }
  function resume() {
    if(mode!=='paused') return;
    close();release();$('pause').blur();$('audio').blur();mode='play';awaken();last=null;loop();
  }
  function results() {
    mode='results';release();stop();breeze(0);
    const win=a.state==='won', i=a.stage, endless=i===3, n=Flight.stars(a);
    const record=a.score>log.best[i];log.best[i]=Math.max(log.best[i],a.score);
    if(win) log.stars[i]=Math.max(n,log.stars[i]);save();
    const title=win?(i===2?'鲸群重逢':'航段完成'):endless?'本次航程结束':a.health?'未追上云鲸':'滑翔翼受损';
    const subtitle=win?a.route.story:endless?`最远连续穿环 ${a.longest} 次`:a.health?`还差 ${a.route.goal-a.passed} 道风环。试试在急转弯时释放鲸歌。`:'注意雷云里的闪电。攒满鲸歌后可以穿过雷云。';
    const stats=[['穿过风环',`${a.passed} / ${a.route.path?.length||a.count}`],['命中环心',a.perfect],['最高连击',a.longest],['航线最高分',log.best[i]]];
    modal(record?'NEW RECORD':'FLIGHT LOG',title,
      `${win?rating(n):''}<p>${subtitle}</p><p class="score">${a.score}</p>`+stats.map(([k,v])=>`<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')+(memoryOnly?'<p>无法保存，成绩仅在本次打开期间保留。</p>':''),
      [[win?(i===2?'挑战无尽天际':'下一航段'):'重新起飞',()=>start(win?i+1:i),'gold'],[win?'再飞一次':'航线图',win?()=>start(i):()=>{home();map();}],['返回主菜单',home]],false);
    if(win)tone(903,1280,.98);else tone(231,130,.81);
  }
  function feedback(text,color,ring) {
    if(effects.length>=6)effects.shift();
    effects.push({x:a.x,y:a.y,time:a.time,text,color,ring});
  }
  function event(e) {
    if(e.type==='pass') {
      const label=e.bonus?'星环':e.perfect?'正中':e.magic?'鲸歌':'穿环';
      feedback(`${label} +${e.value}${a.streak>1?'  '+a.streak+'连':''}`,e.bonus?'#ffd3ff':'#ffeb8d',e.ring);
      if(a.passed===a.route.goal&&a.queue.length>1) {
        tip(a.count===a.passed?'已达标 · 继续追鲸，挑战全收！':'已达标 · 保持耐久，飞到终点',2.5);
      }
      const hz=480+Math.min(a.streak,12)*38;
      tone(hz,hz*1.26,.38);if(e.perfect||e.bonus)tone(hz*2,hz*2.02,.45,.064,.05);
      if(a.charge===4&&!seenSong) { seenSong=true;tip(touch.matches?'鲸歌已满 · 点击鲸尾自动收环':'鲸歌已满 · 空格释放，自动收环',3); }
    } else {
      feedback(e.type==='shock'?'雷击 −1':a.stage===3?'漏环 −1':'错过风环','#ffe7e1');
      if(a.hit>0) {
        tone(120,34,.53,.18,0,'triangle');
        if(!quiet.matches&&touch.matches) { try { navigator.vibrate?.(38); } catch {} }
      } else tone(260,192,.24,.07);
    }
  }
  function song() {
    if(mode!=='play'||!Flight.sing(a))return;
    awaken();call();tip('鲸歌回响 · 自动收环，得分翻倍',2.25);hud();
  }
  function hud() {
    if(a.time>=tipUntil)$('tip').textContent='';
    const next=a.queue[0];
    if(next?.storm&&!seenStorm) {seenStorm=true;tip('避开闪电雷云，触雷会损失一格耐久',2.3);}
    else if(next?.swing&&!seenMotion) {seenMotion=true;tip('风环正在移动，跟紧环心',2);}
    else if(next?.fork&&!seenFork) {seenFork=true;tip('岔路二选一 · 紫色星环高分，蓄力两格',2);}
    const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
    text('points',String(a.score).padStart(5,'0'));
    const met=a.route.path&&a.passed>=a.route.goal;
    text('rings',a.stage===3?String(a.passed):a.passed+' / '+(met?a.route.path.length:a.route.goal));
    $('rings').parentElement.classList.toggle('met',!!met);
    const health=$('hearts');
    if(health.dataset.hp!==String(a.health)) {
      health.dataset.hp=a.health;health.setAttribute('aria-label','剩余耐久 '+a.health);
      health.innerHTML=[0,1,2].map(i=>`<i class="${i<a.health?'':'lost'}"></i>`).join('');
    }
    const progress=a.route.path?Math.min(1,a.time/(3.2+(a.route.path.length-1)*a.route.gap)):a.charge/4;
    $('progress').style.width=progress*100+'%';
    $('song').disabled=a.charge<4||a.state!=='flying';
    $('song').style.setProperty('--level',(a.song?a.song/4.55:a.charge/4)*100+'%');
    $('song').querySelector('span').textContent=a.song?a.song.toFixed(1)+' s':a.charge===4?'释放鲸歌':'鲸歌 '+a.charge+'/4';
    breeze(a.song?1:.4+Math.abs(a.roll)*.52);nextHud=a.time+.095;
  }
  function draw() { if(a)art.play(a,g,effects,quiet.matches);else art.vista(skyTime); }
  function update(dt) {
    if(mode==='home') { if(!quiet.matches)skyTime+=dt;return; }
    if(mode!=='play')return;
    const held=(k,b)=>Number(keys.has(k)||keys.has(b));
    input.x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    input.y=held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    const entering=a.state==='flying';
    for(let left=dt;left>0;left-=1/120)Flight.tick(a,Math.min(left,1/120),g,input,event);
    if(a.time>=nextHud)hud();
    if(a.state==='arrival'&&entering) {call();release();$('song').hidden=true;tip('追上了！听，云鲸在回应你。',3.5);}
    if(a.state==='lost'||a.state==='won') { hud();results(); }
  }
  function tick(now) {
    frame=0;
    if(document.hidden)return;
    const dt=last===null?0:Math.max(0,Math.min(.12,(now-last)/1000));
    last=now;update(dt);draw();loop();
  }
  function loop() {
    if(!frame&&!document.hidden&&(mode==='play'||mode==='home'&&!quiet.matches)) frame=requestAnimationFrame(tick);
  }
  function stop() { if(frame)cancelAnimationFrame(frame);frame=0;last=null; }
  function steer(x,y) {
    keys.clear();input.aim={x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y))};
  }
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='play'||finger||e.button!==0)return;
    if(e.pointerType==='mouse') {steer((e.clientX-g.cx)/g.sx,(e.clientY-g.cy)/g.sy);return;}
    finger={id:e.pointerId,x:e.clientX,y:e.clientY,ax:a.x,ay:a.y};
    canvas.setPointerCapture(e.pointerId);awaken();
  });
  canvas.addEventListener('pointermove',e=>{
    if(mode!=='play')return;
    if(finger) {
      if(finger.id!==e.pointerId)return;
      const x=finger.ax+(e.clientX-finger.x)*1.52/g.sx,y=finger.ay+(e.clientY-finger.y)*1.52/g.sy;
      steer(x,y);
      finger.ax=input.aim.x;finger.ay=input.aim.y;finger.x=e.clientX;finger.y=e.clientY;
    } else if(e.pointerType==='mouse'&&(e.movementX||e.movementY)) steer((e.clientX-g.cx)/g.sx,(e.clientY-g.cy)/g.sy);
  });
  function lift(e) { if(finger?.id===e.pointerId)finger=null; }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,lift);
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
    if(e.repeat){if(ctrl.includes(e.code)||e.code==='Space')e.preventDefault();return;}
    if(mode==='paused'&&e.code==='KeyP'){resume();return;}
    if(panel.open)return;
    if(e.target instanceof HTMLButtonElement && (e.code==='Enter'||e.code==='Space'))return;
    if(mode==='home'&&(e.code==='Space'||e.code==='Enter')) {e.preventDefault();start(unlocked());return;}
    if(mode!=='play')return;
    if(ctrl.includes(e.code)) { e.preventDefault();input.aim=null;keys.add(e.code); }
    else if(e.code==='Space') {e.preventDefault();song();}
    else if(e.code==='KeyP'||e.code==='Escape') { e.preventDefault();pause(); }
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  function sleep() { release();if(mode==='play')pause();hush();if(document.hidden)stop(); }
  window.addEventListener('blur',sleep);
  window.addEventListener('pagehide',()=>{sleep();stop();});
  window.addEventListener('pageshow',loop);
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)sleep();else {last=null;loop();} });
  quiet.addEventListener?.('change',loop);
  $('launch').onclick=()=>start(unlocked());$('guide').onclick=guide;$('map').onclick=map;
  $('pause').onclick=pause;$('song').onclick=song;
  Object.defineProperty(window,'__skywake',{value:Object.freeze({
    get snapshot() {
      const gate=a?.queue[0];
      return Object.freeze({mode,unlocked:unlocked(),stage:a?.stage,time:a?.time,state:a?.state,x:a?.x,y:a?.y,
        score:a?.score,rings:a?.passed,perfect:a?.perfect,health:a?.health,charge:a?.charge,song:a?.song,
        eta:gate?.eta,targets:gate?Flight.targets(a,gate,g):[]});
    }
  })});
  soundIcon();home();
})();

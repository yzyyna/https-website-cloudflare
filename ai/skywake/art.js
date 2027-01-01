/* 云海逐鲸 · 使用路径绘制角色，静态天空和地形在尺寸变化时重绘。 */
'use strict';
const SkyArt = (() => {
  const { sin, cos, PI, min, max, abs, floor } = Math, TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const palettes = [
    ['#0753a6','#178bd1','#5cc9ed','#fff4bd','#fdf7df','#fffee9','#bbebfa','#80c9ed','#519bd3','#2588bd','#236e9e'],
    ['#303775','#915f9f','#ef8c86','#ffe9a3','#ffd38e','#ffefc1','#ffb283','#cf7992','#805c93','#935884','#63477c'],
    ['#101535','#192f68','#305d96','#6ac3cb','#bddeec','#94e2ed','#588cb9','#4064a2','#2b477d','#293f75','#192e5d']
  ];
  function random(seed) {
    return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function paint(canvas) {
    let c = canvas.getContext('2d', {alpha:false});
    if (!c) return null;
    let w, h, unit, ratio, portrait, theme, pal, sky, banks, islands, dust, cloudlet;
    const lines = new Map();
    function path(d, fill, stroke, weight = 1) {
      let p = lines.get(d);
      if (!p) { p = new Path2D(d); lines.set(d,p); }
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(p); }
    }
    function oval(x,y,a,b,color,rot=0) {
      c.beginPath(); c.ellipse(x,y,a,b,rot,0,TAU); c.fillStyle = color; c.fill();
    }
    function poly(coords, color, stroke, width=1) {
      c.beginPath(); c.moveTo(coords[0],coords[1]);
      for(let i=2;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1]);
      if (color) { c.fillStyle=color; c.fill(); }
      if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
    }
    function set(x,y,s=1,r=0,sy=s) { c.save(); c.translate(x,y); c.rotate(r); c.scale(s,sy); }
    function gradient(x,y,u,v,...colors) {
      const g = c.createLinearGradient(x,y,u,v);
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col)); return g;
    }
    function glow(x,y,r,color,edge) {
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color); g.addColorStop(1,edge); oval(x,y,r,r,g);
    }
    function star(x,y,r,color='#fffbd9') {
      set(x,y,r); path('M0 -1Q.07 -.09 .68 0Q.07 .07 0 1Q-.07 .09 -.68 0Q-.07 -.08 0 -1',color); c.restore();
    }
    function layer(width,height,draw,scale=ratio) {
      const prev=c, el=document.createElement('canvas');
      el.width=Math.ceil(width*scale); el.height=Math.ceil(height*scale);
      const ctx=el.getContext('2d');
      if(!ctx) { el.width=0; return null; }
      try {
        c=ctx; c.scale(scale,scale); c.lineJoin=c.lineCap='round';
        draw(); return el;
      } finally { c=prev; }
    }
    // Each cloud crest is lit from the upper right, with scalloped half-tones under the lip.
    function cloud(rng,x,y,size,light=0) {
      set(x,y,size/100);
      const steps = light ? [pal[5],pal[5],pal[6],pal[6]] : [pal[5],pal[6],pal[7],pal[8]];
      const lobes=[];
      for (let i=0;i<11;i++) {
        const u=i*18-90, r=11+rng()*20+(1-abs(u)/96)*23;
        lobes.push([u, -(1-abs(u)/110)*(10+rng()*22), r]);
      }
      for(let k=3;k>=0;k--) {
        const col=steps[k];
        for(const [u,v,r] of lobes) {
          const a=r*(1-k*.055), yy=v+k*10;
          oval(u-k*3,yy,a*1.23,a,col);
          for(let j=0;j<9;j++) {
            const t=rng()*TAU, b=r*(.05+rng()*.27);
            oval(u-k*3+cos(t)*a*1.14,yy+sin(t)*a*.9,b*1.3,b,col);
          }
        }
        oval(-3*k,9+k*7,109,18,col);
        if(k===0) break;
      }
      // Cut blue pools of shadow into the underside.
      for(let k=1;k<=3;k++) {
        const col=steps[k];
        for(const [u,v,r] of lobes) {
          const a=r*(1.05-k*.12), yy=v+8+k*14;
          oval(u-k*2,yy,a*1.24,a*.91,col);
          for(let j=0;j<8;j++) {
            const t=rng()*TAU,b=a*(.06+rng()*.22);
            oval(u-k*2+cos(t)*a*1.1,yy+sin(t)*a*.82,b*1.38,b,col);
          }
        }
        oval(-4*k,11+k*9,99-k*6,21-k,col);
      }
      c.restore();
    }
    function makeSky() {
      const rng=random(363), sx=w*(portrait?.84:.735), sy=h*(portrait?.37:.28);
      c.fillStyle=gradient(0,-h*.12,0,h*.74,pal[0],pal[1],pal[2],pal[3]); c.fillRect(0,0,w,h);
      glow(sx,sy,unit*.72,theme===2?'#64cfff77':'#fffbb2a6','#fffeb300');
      for(let i=0;i<600;i++) {
        const x=rng()*w,y=rng()*h*.58;
        if (theme===2 && rng()>.94) star(x,y,rng()*3.5,'#ffffda');
        else oval(x,y,rng()*1+.2,.8,theme===2?'#e2ffffad':'#fffce934');
      }
      glow(sx,sy,unit*.18,'#fffde9c7','#fff3ab00');
      oval(sx,sy,unit*.055,unit*.055,'#fffde7');
      if(theme===2) oval(sx+unit*.019,sy-unit*.02,unit*.05,unit*.05,'#396798');
      set(sx,sy,unit);
      for (let i=0;i<10;i++) {
        const a=.5+rng()*2.4; poly([0,0,cos(a)*1.6,sin(a)*1.6,cos(a+.08)*1.6,sin(a+.08)*1.6],'#fff8df0d');
      }
      c.restore();
      // Wisps and diagonal high-altitude streamers.
      for(let i=0;i<46;i++) {
        const x=rng()*w*1.28,y=rng()*h*.57,l=unit*(.06+rng()*.76);
        set(x,y,l,-.22+rng()*.09); c.globalAlpha=.04+.25*rng();
        path('M-1 .035Q-.35 -.014 0 0Q-.39 .004 -1 .035',pal[5]);
        for(let j=0;j<10;j++) oval(-rng()*.52,rng()*.008,rng()*.13,rng()*.005,pal[5]);
        c.restore();
      }
      for(let i=0;i<19;i++) {
        const x=rng()*w,y=h*(.5+.11*rng());
        cloud(rng,x,y,unit*(.035+.13*rng()),1);
      }
      for (const [x,y,r] of [[-.04,.36,.28],[.08,.48,.20],[.25,.55,.12],[.36,.58,.11],[.47,.6,.1],[.91,.49,.22],[.99,.31,.24],[1.03,.18,.16],[.82,.57,.09]]) {
        cloud(rng,x*w,(portrait?.14+y*.85:y)*h,r*unit);
      }
      c.fillStyle=gradient(0,.4*h,0,.66*h,'#fff0d300',pal[3]+'ab',pal[5]); c.fillRect(0,.4*h,w,h*.62);
      for(let k=0;k<6;k++) {
        const y=h*(.63+k*.08), m=unit*(.05+.027*k);
        for(let i=0;i<w/m*1.1+2;i++) cloud(rng,i*m*.96,y+rng()*m*.5,(.65+rng()*.7)*m,k===0);
        c.fillStyle=gradient(0,y-m,0,y+.12*h,pal[5]+'00',pal[6]+'bb');c.fillRect(0,y-m,w,h*.28);
      }
      for(let i=0;i<340;i++) {
        const x=rng()*w,y=h*(.55+rng()*.5),a=rng()*unit*.045;
        oval(x,y,a,rng()*a*.055,'#fffef58f',-.04);
      }
      if (portrait) return;
      // Gentle contrast behind the white lettering.
      glow(.24*w,.29*h,h*.54,'#01549951','#07409600');
    }
    function tower(x,y,s,red) {
      set(x,y,s);
      path('M-16 1L-10 -76H10L16 1Z',gradient(-14,0,14,0,'#576687','#ecdcb9','#fff3cb'));
      path('M-13 -43H13L14 -30H-14ZM-11 -66H11L12 -56H-12Z',red);
      path('M-12 -77H12V-96H-12Z','#153f5c');
      path('M-7 -80V-92H5V-80Z','#ffdb6b');
      path('M-17 -95L0 -110L17 -95ZM-16 -79H16V-73H-16Z',red);
      path('M0 -106V-132M-16 -76V-85H16V-76M-3 0V-11H3V0',null,'#29415e',2);
      path('M1 -132Q18 -137 35 -128L16 -128L1 -122Z','#ff5c34');
      for(let j=0;j<3;j++) oval(-3,-21-j*16,1.7,3,'#2e3d4f');
      glow(3,-88,19,'#fffca3b0','#fff4a000'); c.restore();
    }
    function island(seed,kind) {
      return layer(400,440,()=>{
        const rng=random(seed), green=theme===1?['#434869','#9b5941','#e28335','#ffb638','#ffe386']:['#125169','#107872','#43a449','#99ca3c','#ffed77'];
        c.translate(200,178);
        const rocks=['#2a425c','#354b61','#4e6267','#73837a','#b8aa7f','#e6cb8d'];
        const rock=(x,y,b,l,k)=>{
          const z=x-b*.5,a=1-rng()*.25;
          poly([z,y,z+b,y-3,z+b*.87,y+l*.62,z+b*.4,y+l,z+b*.13,y+l*a,z-b*.17,y+l*.37],rocks[k]);
          poly([z+b*.66,y,z+b,y-3,z+b*.87,y+l*.62,z+b*.4,y+l,z+b*.61,y+l*.59],rocks[k+2]);
          poly([z+b*.18,y,z+b*.37,y,z+b*.34,y+l*.4,z+b*.1,y+l*.67],rocks[max(0,k-1)]);
        };
        rock(0,-4,197,193,1);
        for(let i=0;i<26;i++) {
          const x=(rng()-.5)*281;
          rock(x,-6+rng()*22,rng()*45+19,24+(148-abs(x))*(.5+.8*rng()),floor(3*rng()));
        }
        for(let i=0;i<22;i++) {
          const x=(rng()-.5)*350;
          rock(x,27+rng()*150,2+rng()*9,5+rng()*17,1);
        }
        function bush(x,y,r) {
          oval(x,y,r,r*.89,green[0]);
          for(let j=0;j<36;j++) {
            const u=rng()*1.9-.95,v=(rng()*2-1)*Math.sqrt(1-u*u);
            const k=clamp(floor(1.65-v*1.6+u*.6+rng()*.6),0,4);
            oval(x+r*u,y+r*v,r*(.08+rng()*.31),r*.23,green[k]);
          }
        }
        for(let i=-12;i<=12;i++) bush(i*12,-22-rng()*20,12+rng()*20);
        oval(0,-14,150,28,green[2]); oval(8,-23,137,18,green[3]);
        for(let i=0;i<12;i++) {
          const x=rng()*203-100,y=-20+rng()*13, b=7+rng()*12;
          poly([x-b,y,x-b,y-b,x+b,y-b,x+b,y],'#fff3cd');
          poly([x-b,y,x-b,y-b,x,y-b*1.5,x,y],'#8e6c69');
          poly([x-b-4,y-b,x-3,y-b*1.8,x+b*.7,y-b*1.8,x+b+3,y-b],'#cf4330');
          c.fillStyle='#384b53'; c.fillRect(x+3,y-b*.55,b*.24,b*.55);
        }
        if (kind===0) tower(27,-30,.99,'#d3462f');
        if (kind===1) {
          for(let i=0;i<3;i++) {
            set(i*67-70,-25,.63+rng()*.42);
            path('M-16 2L-9 -57H9L16 2Z','#e7cd9d');
            path('M-13 -55L0 -73L13 -55Z','#ce4823');
            set(0,-54,1,.22+i*.38);
            for(let j=0;j<4;j++) {c.rotate(PI/2);path('M0 0V-55H10L6 -13H1Z','#fffadf','#6e5040',1.5);}
            c.restore(); c.restore();
          }
        }
        for(let i=0;i<18;i++) {
          const x=rng()*250-125,y=rng()*15-18,b=15+rng()*55;
          if(abs(x)<70) continue;
          poly([x-3,y,x,y-b,x+4,y],'#4d5746'); bush(x,y-b,b*.34);
        }
        for(let i=-14;i<=14;i++) {
          const x=i*11,y=-7+rng()*20;
          bush(x,y,9+rng()*14);
          for(let j=0;j<7;j++) {
            const a=x+rng()*18-9;
            poly([a,y,a+3,y,a+2,y+6+rng()*38],green[j%3]);
          }
        }
        for (const x of [-67,-56,85]) {
          const end=164+rng()*96;
          for(let j=0;j<12;j++) {
            const u=x+rng()*12;
            poly([u,0,u+4,-1,u+2,end,u-4,end],gradient(0,0,0,end,'#e8fffc','#70e9fb88','#c5f5ff00'));
          }
        }
        for (let i=0;i<170;i++) oval(rng()*285-142,rng()*12-9,rng()*2+.5,1.3,i%3?'#ffe568':'#ff7542');
        if(theme) { c.globalCompositeOperation='source-atop'; c.fillStyle=theme===1?'#ac434342':'#10295da8'; c.fillRect(-200,-178,400,440); }
      },1.5);
    }
    function size(index) {
      const r=min(2,window.devicePixelRatio||1,Math.sqrt(3600000/(innerWidth*innerHeight)));
      if (w===innerWidth && h===innerHeight && theme===index && r===ratio) return;
      w=max(innerWidth,1); h=max(innerHeight,1); ratio=r; unit=min(w*.9,h); portrait=w<=h;
      canvas.width=Math.round(w*r); canvas.height=Math.round(h*r); c.scale(r,r);
      c.lineJoin=c.lineCap='round'; theme=index; pal=palettes[theme];
      // Release the old raster buffers before allocating replacements on rotation.
      for(const old of [sky,banks,cloudlet,...(islands||[])]) if(old)old.width=0;
      sky=layer(w,h,makeSky);
      islands=[island(31,0),island(128,1),island(414,2)];
      banks=layer(800,360,()=>{
        const rng=random(92);
        for(let i=0;i<10;i++) cloud(rng,202+rng()*396,133+rng()*141,100+rng()*64);
        c.globalCompositeOperation='destination-in';
        c.fillStyle=gradient(0,0,0,360,'#0000','#000','#000','#000','#000','#000','#0000');
        c.fillRect(0,0,800,360);
      },1.25);
      cloudlet=layer(460,260,()=>cloud(random(1),230,150,162),1);
      const rng=random(19);
      dust=Array.from({length:95},()=>[rng(),rng(),rng(),rng()]);
    }
    function land(i,x,y,s,fade=1) {
      if (!islands[i]) return;
      c.save(); c.globalAlpha=fade; c.drawImage(islands[i],x-s*.5,y-s*.445,s,s*1.1); c.restore();
    }
    function gull(x,y,s,t,col) {
      set(x,y,s,-.12); const b=6+5*sin(t);
      for(const side of [-1,1]) {
        c.scale(side,1); c.beginPath(); c.moveTo(0,1); c.quadraticCurveTo(6,-b,18,-b*.63); c.quadraticCurveTo(10,-b*.64,1,3); c.fillStyle=col; c.fill();
      }
      c.restore();
    }
    // Local coordinates run from the whale's snout (0, 0) to the base of the flukes (484, -62).
    function whale(x,y,length,t,flip=false) {
      const beat=sin(t*1.08), f=sin(t*1.08-.9), s=length/580;
      set(x,y,s,-.045+.025*beat); if(flip) c.scale(-1,1);
      const pearl='#fff4c9', blue='#163969', gold='#ffe097';
      // Far flipper and streaming fins.
      set(148,25,1,-.12-.1*beat);
      path('M4 0Q35 84 -60 145Q-40 135 -18 135Q29 127 60 71L70 0Z','#29639a','#9ae1e8',2);
      path('M23 30Q31 93 -60 145Q19 117 49 61Z','#133d72'); c.restore();
      set(350,-12,1,.095*beat);
      path('M-21 -13Q76 7 132 -53L155 -47Q117 18 -5 48L-29 45Z',gradient(70,-52,90,27,'#368cbb','#0c4478','#63b7d4','#f2ebc5'));
      path('M-8 27Q87 17 142 -51Q97 22 -5 49Z','#a6dee3');
      path('M-9 35Q70 16 115 -16M67 16Q123 -19 144 -54',null,pearl,1.8);
      set(134,-46,1,.16*f);
      path('M-13 2C32 -40 76 7 101 27Q76 23 41 25Q0 28 -13 2Z',gradient(62,-14,57,31,'#61cbdb','#174b82',blue),pearl,1.5);
      path('M4 7Q49 -6 101 27Q60 13 25 18Z','#479fc2');
      path('M-7 8C-2 -18 -42 -84 -116 -93C-62 -51 -90 5 -7 8Z',gradient(-82,-30,-21,-68,'#163866','#246498','#75e4dc'),pearl,2);
      path('M-8 7C-51 -9 -55 -53 -106 -87C-59 -42 -74 -4 -8 7Z','#4baec8');
      path('M-7 1Q-48 -70 -108 -90M1 3Q48 -18 90 19',null,gold,1.5);
      c.restore(); c.restore();
      path('M249 -45Q298 -49 324 -78Q308 -44 342 -30Z','#1c5485',pearl,1.2);
      const body='M4 -6C27 -41 88 -67 162 -66C250 -65 318 -27 381 -22Q399 -6 366 26C271 59 245 102 135 88Q50 80 8 25Q-6 6 4 -6Z';
      path(body,gradient(190,-68,180,76,'#80dfdf','#2282ad','#154b82','#16366d','#418bb9'));
      c.save(); c.clip(lines.get(body));
      path('M-5 2Q49 -15 81 -18T161 -37Q208 -47 244 -29T327 -11L395 -10Q255 -100 90 -84L-10 -20Z','#59c7d33b');
      path('M16 -21Q103 -94 253 -55Q173 -72 149 -52Q90 -57 16 -21Z','#b7fbeb77');
      path('M-6 0Q8 21 103 28C214 39 206 81 401 3L365 67L139 108L13 78Z',gradient(126,30,118,89,'#fff9d9','#f4e5bf','#a7c6cb','#78a7c0'));
      for(let i=0;i<12;i++) {
        set(i*13,i*2.4,1,.046*i);
        path('M16 18Q33 82 215 103',null,'#6794a7',1.35); c.restore();
      }
      path('M-4 0Q22 22 103 28C214 39 206 81 401 3',null,'#fffde3',4);
      path('M8 9Q43 26 119 25',null,'#192e50',3);
      path('M-8 2C80 -96 203 -73 273 -42Q219 -65 189 -56Q107 -72 -8 2Z','#fcf5cf');
      const rng=random(154);
      for(let i=0;i<175;i++) {
        const a=rng()*360+10,b= -rng()*87+24;
        oval(a,b,rng()*1.65+.15,rng()*1.2+.22,i%3?'#85e1db9c':'#ffedcdd6');
      }
      path('M84 -8L130 -31L172 -16L211 -37L268 -6L307 -16L339 1L280 16L268 -6M130 -31L107 -50M172 -16L198 13L232 3L268 -6',null,'#ffda8fb0',1.05);
      for(const [a,b,r] of [[84,-8,3],[130,-31,8],[172,-16,5],[211,-37,7],[268,-6,10],[307,-16,5],[339,1,3],[280,16,5],[198,13,4],[232,3,3]]) {
        glow(a,b,r*2,'#ffc3699c','#f8cd5800'); star(a,b,r,gold); oval(a,b,1.55,1.55,'#fffbee');
      }
      c.restore();
      // Eye, brow and cheek markings.
      path('M91 10Q105 -1 118 8Q105 4 91 10Z',gold);
      oval(106,13,8,6,'#081e3a'); oval(107,14,4.6,4.4,'#ebb562'); oval(105,13,3.4,3.8,'#0e213c'); oval(108,11,1.8,1.8,'white');
      path('M118 14Q133 20 152 9Q141 22 118 14M125 20Q136 22 141 18Q135 26 125 20','#a3eff3');
      // The near fin sweeps across the throat and is edged with light.
      set(168,31,1,.105*f);
      path('M-12 4C-2 -16 36 -11 71 26C100 61 141 116 210 121C167 139 121 126 81 109Q58 102 43 83Q24 77 19 56Q3 47 -12 4Z',gradient(103,22,67,100,'#2c95af','#164884','#17396a','#4a91ba'),pearl,2);
      path('M-10 6C25 52 38 104 158 126Q92 124 56 94Q9 66 -10 6Z','#9bd9de');
      path('M4 5Q75 90 166 116Q79 75 25 13Z','#589eb8');
      path('M14 13Q87 97 182 120M32 9Q72 43 97 75',null,'#f8d691',1.35);
      for(let j=0;j<43;j++) {const k=rng(); oval(10+k*116,k*104+rng()*14,1+rng()*1.7,.95,'#a1efdfbf',.7);}
      c.restore(); c.restore();
    }
    function plane(x,y,span,roll,pitch,t,boost,menu) {
      const s=span/420, ivory='#fff3d1', dark='#582439';
      set(x,y,s,roll,s*(1+pitch*.2));
      // Wingtip vortices are drawn in the plane's local space.
      for(const side of [-1,1]) {
        set(0,0,side,0,1);
        c.beginPath(); c.moveTo(199,-13);
        const dx=menu?-115:roll*165, drop=menu?400:880;
        c.bezierCurveTo(195+dx*side,90,230+dx*side,200,240+dx*side*3,drop);
        c.lineTo(260+dx*side*3,drop); c.bezierCurveTo(239+dx*side,213,200+dx*side,90,202,-13);
        c.fillStyle=gradient(0,0,0,drop,'#ffffffeb',boost?'#a7fffcfc':'#ffffff82','#ffffff00'); c.fill();
        c.restore();
      }
      if(boost) glow(0,0,155,'#faff96d9','#8cfefa00');
      for(const side of [-1,1]) {
        set(0,0,side,0,1);
        path('M5 -17L186 -36Q210 -40 209 -22L203 -10Q193 -4 174 -1L28 22L7 22Z',dark);
        path('M8 -21L185 -38Q211 -42 209 -27Q206 -13 181 -10L5 19Z',gradient(110,-34,114,10,'#ffcf78','#fe5232','#d52b23','#b1222c'));
        path('M24 -21L178 -38L200 -35L188 -32L23 -15Z','#ff9560');
        path('M8 -17L194 -37Q208 -37 209 -28',null,'#fff2b8',2.7);
        path('M142 -33L151 -34L146 -4L136 -2ZM161 -35L180 -36L174 -9L154 -6Z',ivory);
        path('M25 8L192 -17L184 -9L21 18Z','#811b2599');
        path('M67 -21L64 1L128 -9L130 -27M101 -24L99 -5M26 -14L192 -31',null,'#931e26a8',1.2);
        path('M18 18L193 -10',null,'#ffa964',1.6);
        path('M23 23L131 -6M24 21L72 -14',null,'#633338',2.7);
        path('M26 22L131 -7M27 20L72 -15',null,'#ffe597',1.1);
        oval(199,-22,5,2,side===1?'#97fff8':'#fff78f');
        c.restore();
      }
      path('M-29 -12Q-28 -34 0 -36Q36 -31 29 -1Q23 27 7 63H-7Q-31 11 -29 -12Z',gradient(-30,6,27,3,'#771c30','#d03524','#ff6d3c','#ffdf8d','#bd2124'),dark,2);
      path('M-23 14L-19 27L0 36L20 25L23 13L0 22Z',ivory);
      oval(0,-6,24,18,'#ffbd6d'); oval(0,-8,22,17,'#342632');
      path('M-21 -11Q-22 -38 0 -37Q24 -33 21 -9L11 -11L-12 -12Z','#7fc7d4','#fef6c5',1.7);
      // A small aviator in a leather helmet and a windswept scarf.
      path('M-17 -20L-18 -41L-5 -32L9 -32L20 -42L16 -18Z','#773327',dark,2);
      oval(0,-19,18,17,'#55232a'); oval(1,-21,15.5,14.7,'#884327');
      path('M-16 -21Q-11 -39 7 -35Q-1 -29 0 -18Z','#bf693b');
      path('M-17 -18Q0 -22 17 -18',null,'#382431',5);
      path('M-7 -33Q-1 -36 7 -34',null,'#ffbc6f',2);
      for(const side of [-1,1]) {oval(16*side,-16,5.7,7,'#422632');oval(17*side,-17,3.5,5,'#d6a24e');}
      oval(0,-3,19,5,'#e16a22');
      set(-9,-3,1,.14*sin(7*t));
      path('M0 -3Q-22 4 -34 21Q-49 36 -72 30L-64 38L-71 43Q-45 45 -32 33Q-12 10 6 7Z','#ffbb2a','#bd4e23',1.4);
      path('M1 -2Q-23 8 -31 20Q-19 11 4 4Z','#ffe794');c.restore();
      path('M0 39L58 42L69 57L63 61L0 57L-62 62L-68 55L-57 42Z','#6e202b');
      path('M0 36L56 40L66 54L0 51L-66 56L-57 41Z','#f84728','#ff9954',2);
      path('M46 40L54 40L62 55L52 54ZM-55 41L-46 40L-51 55L-62 56Z',ivory);
      path('M-5 53L-4 12Q0 2 5 11L8 49L4 65L-4 65Z','#bd2429',dark,1.5);
      path('M0 13L3 7L6 46L3 60Z','#ffae59');
      c.restore();
    }
    function backdrop(dx=0,dy=0,zoom=0) {
      if(sky) c.drawImage(sky,dx-w*zoom,dy-h*zoom,w*(1+2*zoom),h*(1+2*zoom));
      else {
        c.fillStyle=gradient(0,0,0,h,pal[0],pal[1],pal[2],pal[5]); c.fillRect(0,0,w,h);
      }
    }
    function vista(t) {
      backdrop();
      const u=unit, drift=sin(t*.24)*u*.01;
      land(2,w*.39,.54*h+drift,.102*u,.39);
      land(2,w*.78,.565*h-drift,.12*u,.45);
      land(0,w*.475,.565*h+drift,.062*u,.45);
      land(1,w*.955,.50*h+drift,.27*u,.92);
      land(2,w*.866,h*.605+drift,.088*u,.72);
      if(portrait) {
        land(0,.03*w,h*.65+drift,.33*u);
        if(banks)c.drawImage(banks,-.36*w,.7*h+drift,1.2*w,.54*w);
        if(banks)c.drawImage(banks,.53*w,.63*h-drift,1.1*w,.5*w);
      } else {
        land(2,.045*w,.578*h+drift,.16*u,.8);
        land(0,w*.085,.832*h+drift,.51*u);
        land(2,w*.34,.854*h+drift,.105*u,.76);
        land(1,w*.913,.755*h-drift,.32*u);
        if(banks)c.drawImage(banks,-.41*u,h-.22*u+drift,1.14*u,.51*u);
        if(banks)c.drawImage(banks,w-.68*u,h-.3*u-drift,1.19*u,.54*u);
      }
      const len=portrait?min(w*.77,h*.49):min(w*.44,h*.86);
      const x=portrait?w*.48-len*.5:w*.485, y=(portrait?.426:.312)*h;
      for(let k=0;k<5;k++) {
        const px=x+len*(.53+((t*.056+k*.21)%1)*.54),py=y+len*(.012+.065*sin(k+t*.5));
        star(px,py,u*.006,'#fffee6');
      }
      whale(x,y+drift,len,t);
      const px=w*(portrait?.55:.602),py=h*(portrait?.61:.722);
      plane(px+drift*1.8,py+sin(t*1.15)*u*.009,portrait?.55*w:min(.32*w,.64*h),-.155+.04*sin(t*.76),.24,t,false,true);
      for(const [a,b,s] of [[.398,.193,.78],[.42,.162,1],[.446,.173,.55],[.835,.526,.84],[.86,.55,.63],[.822,.567,.49],[.389,.712,1.1],[.355,.737,.61]]) {
        gull(a*w+sin(t*.51+b*8)*u*.023,(portrait?.24+b*.5:b)*h+sin(t*1.7+a*7)*3,s*u*.0011,t*3+b*31,b>.6?'#fff':'#1b5575');
      }
      for(const [a,b,d,f] of dust) {
        const q=(a+t*.014*d)%1;
        if(d>.74) star(q*w,b*h+sin(t+f*8)*5,(1+sin(t*2+a*15)*.58)*d*u*.005);
        else oval(q*w,b*h+sin(t+f*8)*14,d*u*.005+1,1.2,'#fffcddad',-.45);
      }
    }
    function ring(x,y,r,t,bonus,front,ready) {
      const edge=bonus?'#41308e':'#9c4d15',light=bonus?'#fff5ff':'#fff9be';
      set(x,y,r/100);
      const inner=bonus?'#e55fff':'#ffbd08',bright=bonus?'#ffa7fe':'#ffdf53';
      const metal=gradient(0,-99,0,100,light,bright,inner,bright,light);
      const arc=(radius,color,width)=>{
        c.beginPath();c.arc(0,0,radius,0,TAU);c.strokeStyle=color;c.lineWidth=width;c.stroke();
      };
      arc(100,inner+'3d',28); arc(100,edge,13); arc(100,metal,10); arc(103,'#fffbdf',2.5);
      arc(91,edge,2.2); arc(90,light,1.3);
      if(front) {
        set(0,0,1,t*.3);
        for(let j=0;j<28;j++) {
          c.rotate(TAU/28);
          if(j%7===0) {
            path('M0 -120L11 -100L0 -80L-11 -100Z',bright,edge,1.4);
            path('M0 -111L4 -100L0 -89L-4 -100Z',light);
          } else path('M-1 -111H1V-106H-1Z',edge);
        }
        c.restore();
        for(let i=0;i<5;i++) {const a=t*.72+1.257*i;star(102*cos(a),102*sin(a),6+5*sin(t*4+i),light);}
        // The central diamond is the perfect-hit zone. The plane's nose is the aiming point.
        if(ready) {
          arc(44,'#fffef1b5',1.6);arc(43,edge+'8f',1);
          glow(0,0,40,inner+'9f',inner+'00');
        }
      }
      if(bonus) {
        path('M0 -31Q4 -5 24 0Q4 5 0 31Q-4 5 -24 0Q-4 -5 0 -31Z','#fff4fa',edge,3.5);
      } else {
        path('M0 -15L10 0L0 15L-10 0Z',bright,edge,2.4);
        star(0,0,9,'#fffff3');
      }
      c.restore();
    }
    function storm(x,y,r,t) {
      set(x,y,r/100);
      glow(0,0,124,'#8d38c8aa','#5e339800');
      const cloud='M-93 5Q-108 -35 -65 -46Q-55 -83 -21 -70Q15 -105 45 -65Q89 -69 87 -26Q120 14 82 43Q73 71 40 67Q7 96 -25 69Q-65 86 -81 52Q-106 37 -93 5Z';
      path(cloud,gradient(0,-73,0,74,'#85598f','#3c3866','#15294c','#422853'),'#ff8196',3.3);
      for(let i=0;i<19;i++) {
        const a=i*TAU/19,tick=t*2.2+i*1.82;
        oval(cos(a)*(76+3*sin(tick)),sin(a)*57,17+6*sin(tick),17,i%2?'#302d5677':'#64538d88');
      }
      path('M-87 -22L-52 -12L-68 2L-18 27M78 -39L53 -27L65 -15L34 6L63 22L36 45',null,'#ff7da6',2+sin(t*10));
      path('M4 -54L34 -54L10 -8L34 -8L-17 59L-6 11L-34 11Z','#ffcf83','#fb5269',6);
      path('M24 -49L5 -49L-26 7L0 6L-10 43L26 -5L3 -5Z','#fff6db');
      c.restore();
    }
    function surroundings(a,g,t) {
      const {u}=g, ratio=clamp(a.finish/2.7), drift=t*.109;
      const dx=-a.x*.038*w, dy=-a.y*.04*h;
      backdrop(dx,dy,.055);
      for(let i=0;i<8;i++) {
        const phase=(drift+i*.125)%1;
        const s=.04+.91*phase**2.35, side=i%2?1:-1;
        const x=w*.5+side*(w*(.08+s*.86))+dx*(1+s);
        const y=h*(.5+.28*s+.075*cos(8*i))+dy*(1+s);
        land(i%3,x,y,s*u,clamp(phase*2.2)*.91);
      }
      const whaleSize=u*(.26+ratio*.61+.032*sin(t*.44));
      const wx=.5*w+.21*w*cos(t*.22)*(1-ratio)-whaleSize*.5+dx;
      whale(wx,h*(.227+ratio*.145)+u*.037*sin(t*.51)+dy,whaleSize,t);
      if(a.stage===2&&ratio>.33) {
        c.save(); c.globalAlpha=clamp((ratio-.33)*2.4);
        whale(wx+whaleSize*.92,h*.586+dy,whaleSize*.44,t+.75,true); c.restore();
      }
      for(let i=0;i<5;i++) gull(wx+(i*.061+.1)*whaleSize,h*(.17+.026*sin(i+t*.7))+dy,u*(.00024+.00012*sin(i*2)),i+t*3,theme===2?'#c3fbff':'#1c576f');
      for(let i=0;cloudlet && i<13;i++) {
        const z=(i*.233+drift*1.45)%1, d=z**2.3, s=u*(.14+d*.92);
        const x=w*.5+w*(i%2?-1:1)*(.06+.63*d)+dx*(1+d);
        const y=h*(.57+.63*d)+dy*(1+d);
        c.save(); c.globalAlpha=clamp(z*2.2)*.88; c.drawImage(cloudlet,x-s*.5,y-s*.14,s,s*.56); c.restore();
      }
      for(const [a1,b,d,f] of dust) {
        const z=(b+t*(.23+f*.15))%1, edge=z*z, angle=TAU*a1;
        const x=cos(angle)*w*.79,y=sin(angle)*h*.8, k=a.song?.19:.055;
        poly([w*.5+edge*x,h*.49+edge*y,w*.5+(edge+edge*k)*x,h*.49+(edge+edge*k)*y],null,a.song?'#fffdbeab':'#fffffba0',(.3+d*1.7)*edge);
      }
    }
    function play(a,g,effects,quiet) {
      const t=a.time, {u,sx,sy,cx,cy}=g;
      const px=cx+sx*a.x,py=cy+sy*a.y;
      c.save();
      if(!quiet && a.hit>0) c.translate(sin(t*67)*a.hit*8,cos(t*38)*a.hit*7);
      surroundings(a,g,t);
      const project=(obj,d)=>{
        const z=1/(1+d*.75), k=d<=.78?1:1/(1+(d-.78)**1.45*.5);
        return [cx+obj.x*sx*k-a.x*(1-k)*sx*.18,cy+obj.y*sy*k-(1-k)*(.06*h+a.y*sy*.18),obj.r*u*z];
      };
      let target;
      for(let i=a.queue.length-1;i>=0;i--) {
        const gate=a.queue[i], d=gate.eta-t;
        if(d>6.4) continue;
        const objects=Flight.targets(a,gate,g), front=i===0;
        c.save(); c.globalAlpha=front?1:clamp((6.4-d)*.29,0,.69);
        for (const obj of objects) {
          const [x,y,r]=project(obj,d);
          if(obj.type==='storm') { if(d<3.7) storm(x,y,r,t); }
          else ring(x,y,r,t,obj.type==='star',front,d<=1.24);
          if(front&&obj.type!=='storm') {
            const error=Math.hypot((obj.x-a.x)*sx,(obj.y-a.y)*sy)/(obj.r*u);
            if(!target||error<target.error)target={x,y,r,d,error};
          }
        }
        c.restore();
      }
      if(target) {
        const {x,y,r,d,error}=target;
        const angle=Math.atan2(y-py,x-px), dist=Math.hypot(x-px,y-py);
        const on=error<=1;
        if(!on&&dist>r+u*.062) {
          set(px,py,1,angle);
          for(let i=1;i<=8;i++) {
            const k=(i*.125+t*.48)%1;
            oval(u*.036+(dist-r-u*.04)*k,0,3.4-k*2,2.3-k,'#fff9cf');
          }
          set(.059*u,0,.00093*u);
          path('M-8 -10L7 0L-8 10L-4 0Z','#fff4a9','#824422',2); c.restore();c.restore();
        }
        if(d<1.22) {
          c.beginPath(); c.arc(x,y,r*1.22,-PI/2,-PI/2+TAU*(1-d/1.22));
          c.strokeStyle=on?'#06c6a5':'#fc8238'; c.lineWidth=max(3,u*.005); c.stroke();
        }
      }
      if(a.song>0) {
        glow(px,py,u*.35,'#bafffb92','#8ffef300');
        for(let j=0;j<3;j++) {
          const k=(t*.75+j/3)%1;
          c.save(); c.globalAlpha=1-k; c.beginPath(); c.ellipse(px,py,(.16+k*.71)*u,(.07+k*.56)*u,0,0,TAU);
          c.strokeStyle='#ebffe8';c.lineWidth=3; c.stroke(); c.restore();
        }
      }
      for(const fx of effects) {
        const k=clamp((t-fx.time)/.92), x=cx+fx.x*sx,y=cy+fx.y*sy;
        if(k>=1) continue;
        c.save(); c.globalAlpha=(1-k)**.75;
        if(!quiet) {
          // Let the last ring rush past the camera instead of vanishing on contact.
          if(fx.ring&&k<.48) {
            const p=k/.48, centre=fx.ring;
            const rx=cx+centre.x*sx,ry=cy+centre.y*sy;
            c.save(); c.globalAlpha=(1-p)**2;
            c.beginPath();c.arc(rx,ry,u*centre.r*(1+6*p*p+1.6*p),0,TAU);
            c.lineWidth=u*(.018+p*.068);c.strokeStyle=fx.color;c.stroke();
            c.lineWidth=2;c.strokeStyle='white';c.stroke();c.restore();
          }
          for(let j=0;j<34;j++) {
            const a=j*2.4, d=u*(.04+(1-(1-k)**3)*(.12+.25*(j%9)/9));
            star(x+cos(a)*d,y+sin(a)*d+.06*u*k*k,(.004+(j%3)*.006)*u,fx.color);
          }
        }
        c.restore();
      }
      plane(px,py,u*(portrait?.28:.245)*(1+a.finish*.045),a.roll,a.pitch,t,a.song>0,false);
      // A consistent, small sight marks the actual collision center even during a steep bank.
      oval(px,py,4.5,4.5,'#63332f');oval(px,py,2.7,2.7,'#fffcdf');
      c.restore();
      if(a.hit>0) {
        c.save();c.globalAlpha=a.hit;
        const v=c.createRadialGradient(px,py,u*.18,px,py,.72*u);v.addColorStop(0,'#fe395400');v.addColorStop(1,'#fa24578f');
        c.fillStyle=v; c.fillRect(0,0,w,h); c.restore();
      }
      for(const fx of effects) {
        const k=clamp((t-fx.time)/1.25);if(k>=1) continue;
        const x=clamp(cx+fx.x*sx,90,w-90),y=max(96,cy+fx.y*sy-.1*u-k*.056*u);
        c.save(); c.globalAlpha=clamp((1-k)*3); c.font=`800 ${roundSize(u)}px 'Avenir Next','PingFang SC','Microsoft YaHei',sans-serif`;
        c.lineWidth=5;c.strokeStyle='#103960';c.fillStyle=fx.color;c.textAlign='center';c.strokeText(fx.text,x,y);c.fillText(fx.text,x,y);c.restore();
      }
    }
    function roundSize(u) { return Math.round(clamp(.038*u,18,32)); }
    return {size,vista,play};
  }
  return {paint};
})();

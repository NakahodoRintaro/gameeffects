// ─────────────────────────────────────────────
// CANVAS
// ─────────────────────────────────────────────
const canvas = document.getElementById('c');
const ctx    = canvas.getContext('2d');
let W, H, cx, cy;
function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
  cx = W/2; cy = H/2;
}
resize();
window.addEventListener('resize', resize);

// ─────────────────────────────────────────────
// AUDIO
// ─────────────────────────────────────────────
let audioCtx, analyser, gainNode;
let freqData = new Uint8Array(1024), timeData = new Uint8Array(1024);

function initAudio(src, toDest=false) {
  gainNode = audioCtx.createGain();
  gainNode.gain.value = parseFloat(document.getElementById('vol').value);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.82;
  src.connect(gainNode); gainNode.connect(analyser);
  if (toDest) gainNode.connect(audioCtx.destination);
  freqData = new Uint8Array(analyser.frequencyBinCount);
  timeData = new Uint8Array(analyser.frequencyBinCount);
}

async function startMic() {
  try {
    audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    initAudio(audioCtx.createMediaStreamSource(stream));
    boot();
  } catch(e) { alert('マイクアクセスを許可してください\n'+e.message); }
}

document.getElementById('fileIn').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  const s = audioCtx.createBufferSource();
  s.buffer = await audioCtx.decodeAudioData(await file.arrayBuffer());
  s.loop = true; initAudio(s, true); s.start(); boot();
});

// ─────────────────────────────────────────────
// ANALYSIS + KICK
// ─────────────────────────────────────────────
let bass=0, mid=0, high=0, energy=0, sBass=0, sEnergy=0, sMid=0;
let kickRaw=0, prevKickRaw=0, kickOnset=0, kickEnergy=0;
let kickDetected=false, kickCool=0, kickFlash=0;
const kickOnsetHistory = new Array(60).fill(0);

function avg(a, s, e) { let x=0; for(let i=s;i<e;i++) x+=a[i]; return x/((e-s)*255); }

function analyze() {
  if (!analyser) return;
  analyser.getByteFrequencyData(freqData);
  analyser.getByteTimeDomainData(timeData);
  bass=avg(freqData,1,6); mid=avg(freqData,6,70); high=avg(freqData,70,350);
  energy=bass*0.55+mid*0.3+high*0.15;
  sBass  +=(bass  -sBass  )*0.18;
  sEnergy+=(energy-sEnergy)*0.14;
  sMid   +=(mid   -sMid   )*0.12;
  kickRaw=avg(freqData,2,7); kickEnergy=kickRaw;
  kickOnset=Math.max(0,kickRaw-prevKickRaw); prevKickRaw=kickRaw;
  kickOnsetHistory.push(kickOnset); kickOnsetHistory.shift();
  const avgO=kickOnsetHistory.reduce((a,b)=>a+b)/kickOnsetHistory.length;
  kickDetected=false;
  if (kickCool<=0&&kickOnset>Math.max(avgO*2.2,0.03)&&kickRaw>0.10) { kickDetected=true; kickCool=8; }
  if (kickCool>0) kickCool--;
}

// ─────────────────────────────────────────────
// MODES CONFIG
// ─────────────────────────────────────────────
const MODES = [
  { id:'SAKURA',   label:'桜', key:'1' },
  { id:'EMBER',    label:'炎', key:'2' },
  { id:'SNOW',     label:'雪', key:'3' },
  { id:'ELECTRIC', label:'電', key:'4' },
  { id:'GALAXY',   label:'宙', key:'5' },
];
let modeIdx = 0;
let mode = MODES[0].id;

const COLORS = {
  SAKURA:   [[350,88,88],[345,82,83],[355,65,93],[338,90,82],[0,45,96],[348,95,80]],
  EMBER:    [[18,100,62],[32,100,68],[10,100,55],[48,100,78],[8,90,48],[55,100,88]],
  SNOW:     [[200,55,94],[210,40,90],[195,48,92],[215,30,96],[0,0,98],[185,65,88]],
  ELECTRIC: [[188,100,72],[200,100,78],[175,90,82],[0,0,96],[210,100,68],[192,80,88]],
  GALAXY:   [[268,80,76],[252,70,72],[285,88,70],[300,58,82],[232,78,74],[258,52,86]],
};

// ─────────────────────────────────────────────
// PARTICLE CLASS
// ─────────────────────────────────────────────
class Particle {
  constructor(scatter=false) {
    this.active=false; this.variant=Math.random();
    this.ci=Math.floor(Math.random()*6);
    if (scatter) this._init(true);
  }

  _init(scatter=false) {
    this.active=true;
    this.ci=Math.floor(Math.random()*COLORS[mode].length);
    this.variant=Math.random();
    this.rot=Math.random()*Math.PI*2;
    this.sway=Math.random()*Math.PI*2;
    this.swayAmp=Math.random()*0.5+0.15;
    this.swaySpd=Math.random()*0.02+0.007;
    this.alpha=0; this.fading=false;
    this.maxAlpha=Math.random()*0.45+0.45;

    switch(mode) {
      case 'SAKURA':
        this.x=Math.random()*W; this.y=scatter?Math.random()*H:-20-Math.random()*60;
        this.vx=(Math.random()-0.5)*0.9; this.vy=Math.random()*1.0+0.4;
        this.rotSpd=(Math.random()-0.5)*0.04; this.scale=Math.random()*0.55+0.35;
        break;
      case 'EMBER':
        this.x=Math.random()*W; this.y=scatter?Math.random()*H:H+15+Math.random()*40;
        this.vx=(Math.random()-0.5)*2.2; this.vy=-(Math.random()*2.8+1.5);
        this.rotSpd=(Math.random()-0.5)*0.12; this.scale=Math.random()*0.5+0.25;
        break;
      case 'SNOW':
        this.x=Math.random()*W; this.y=scatter?Math.random()*H:-20-Math.random()*60;
        this.vx=(Math.random()-0.5)*0.4; this.vy=Math.random()*0.5+0.15;
        this.rotSpd=(Math.random()-0.5)*0.01; this.scale=Math.random()*0.6+0.3;
        break;
      case 'ELECTRIC':
        this.x=Math.random()*W; this.y=Math.random()*H;
        this.vx=(Math.random()-0.5)*8; this.vy=(Math.random()-0.5)*8;
        this.rotSpd=(Math.random()-0.5)*0.25; this.scale=Math.random()*0.45+0.2;
        this.maxAlpha=Math.random()*0.4+0.6;
        break;
      case 'GALAXY': {
        const a=Math.random()*Math.PI*2, r=Math.random()*Math.min(W,H)*0.38+60;
        this.x=cx+Math.cos(a)*r; this.y=cy+Math.sin(a)*r;
        this.vx=-Math.sin(a)*(0.5+Math.random()*0.6);
        this.vy= Math.cos(a)*(0.5+Math.random()*0.6);
        this.rotSpd=(Math.random()-0.5)*0.03; this.scale=Math.random()*0.55+0.3;
        break;
      }
    }
  }

  burst(ox,oy,vx,vy) {
    this.active=true;
    this.ci=Math.floor(Math.random()*COLORS[mode].length);
    this.variant=Math.random();
    this.x=ox+(Math.random()-0.5)*28; this.y=oy+(Math.random()-0.5)*28;
    this.vx=vx+(Math.random()-0.5)*2; this.vy=vy+(Math.random()-0.5)*2;
    this.rot=Math.random()*Math.PI*2; this.rotSpd=(Math.random()-0.5)*0.10;
    this.scale=Math.random()*0.65+0.40; this.alpha=0; this.fading=false;
    this.maxAlpha=Math.random()*0.40+0.55;
    this.sway=Math.random()*Math.PI*2; this.swayAmp=Math.random()*1.0+0.5;
    this.swaySpd=Math.random()*0.028+0.012;
  }

  update(windX, turb) {
    if (!this.active) return;
    switch(mode) {
      case 'SAKURA':
        this.sway+=this.swaySpd+turb*0.012;
        this.x+=this.vx+Math.sin(this.sway)*this.swayAmp+windX;
        this.y+=this.vy; this.vy+=0.016; this.vy=Math.min(this.vy,5); this.vx*=0.993;
        this.rot+=this.rotSpd+turb*0.007;
        if (!this.fading&&this.alpha<this.maxAlpha) this.alpha+=0.030;
        if (this.y>H*0.90) this.fading=true;
        if (this.fading) this.alpha-=0.006;
        if (this.alpha<=0||this.x<-90||this.x>W+90||this.y<-H*0.4) this.active=false;
        break;

      case 'EMBER':
        this.sway+=this.swaySpd+turb*0.03;
        this.x+=this.vx+Math.sin(this.sway)*this.swayAmp*2.0+windX*0.25;
        this.y+=this.vy; this.vy-=0.014; this.vy=Math.max(this.vy,-7); this.vx*=0.975;
        this.rot+=this.rotSpd*3+turb*0.02;
        if (!this.fading&&this.alpha<this.maxAlpha) this.alpha+=0.045;
        if (this.y<H*0.03) this.fading=true;
        if (this.fading) this.alpha-=0.014;
        if (this.alpha<=0||this.x<-50||this.x>W+50||this.y<-40) this.active=false;
        break;

      case 'SNOW':
        this.sway+=this.swaySpd*0.5;
        this.x+=this.vx+Math.sin(this.sway)*this.swayAmp*0.45+windX*0.45;
        this.y+=this.vy; this.vy+=0.005; this.vy=Math.min(this.vy,2); this.vx*=0.997;
        this.rot+=this.rotSpd;
        if (!this.fading&&this.alpha<this.maxAlpha) this.alpha+=0.018;
        if (this.y>H*0.97) this.fading=true;
        if (this.fading) this.alpha-=0.004;
        if (this.alpha<=0||this.x<-50||this.x>W+50) this.active=false;
        break;

      case 'ELECTRIC':
        this.x+=this.vx; this.y+=this.vy;
        this.vx*=0.86; this.vy*=0.86;
        this.vx+=(Math.random()-0.5)*turb*4; this.vy+=(Math.random()-0.5)*turb*4;
        this.rot+=this.rotSpd*6;
        this.alpha=Math.min(this.alpha+0.12, this.maxAlpha);
        this.maxAlpha-=0.022+sEnergy*0.015;
        if (this.maxAlpha<=0) this.fading=true;
        if (this.fading) this.alpha-=0.06;
        if (this.alpha<=0||this.x<-20||this.x>W+20||this.y<-20||this.y>H+20) this.active=false;
        break;

      case 'GALAXY': {
        const dx=this.x-cx, dy=this.y-cy;
        const dist=Math.sqrt(dx*dx+dy*dy)||1;
        this.vx+=(-dy*(0.25/dist));
        this.vy+=( dx*(0.25/dist));
        this.vx*=0.992; this.vy*=0.992;
        this.x+=this.vx; this.y+=this.vy;
        this.rot+=this.rotSpd;
        if (!this.fading&&this.alpha<this.maxAlpha) this.alpha+=0.012;
        if (dist>Math.min(W,H)*0.58) this.fading=true;
        if (this.fading) this.alpha-=0.005;
        if (this.alpha<=0) this.active=false;
        break;
      }
    }
  }

  draw() {
    if (!this.active||this.alpha<=0) return;
    const [h,s,l]=COLORS[mode][this.ci%COLORS[mode].length];
    const sz=11;
    ctx.save();
    ctx.translate(this.x,this.y);
    ctx.rotate(this.rot);
    ctx.scale(this.scale,this.scale);
    ctx.globalAlpha=this.alpha;

    switch(mode) {
      case 'SAKURA': {
        const w=sz*(0.80+this.variant*0.24), tipY=-sz*(0.50+this.variant*0.14);
        ctx.beginPath();
        ctx.moveTo(0,sz*0.42);
        ctx.bezierCurveTo( w, sz*(0.06+this.variant*0.10),  w*(0.66+this.variant*0.12),tipY*0.92,0,tipY);
        ctx.bezierCurveTo(-w*(0.66+this.variant*0.12),tipY*0.92,-w, sz*(0.06+this.variant*0.10),0,sz*0.42);
        ctx.closePath();
        const gr=ctx.createRadialGradient(0,-sz*0.1,0,0,0,sz);
        gr.addColorStop(0,`hsl(${h},${s}%,${Math.min(l+12,99)}%)`);
        gr.addColorStop(0.65,`hsl(${h},${s}%,${l}%)`);
        gr.addColorStop(1,`hsl(${h-8},${s}%,${l-14}%)`);
        ctx.fillStyle=gr;
        if (sEnergy>0.25){ctx.shadowColor=`hsla(${h},90%,80%,0.5)`;ctx.shadowBlur=4+sEnergy*9;}
        ctx.fill(); ctx.shadowBlur=0;
        ctx.beginPath(); ctx.moveTo(0,sz*0.32); ctx.lineTo(0,-sz*0.42);
        ctx.strokeStyle=`hsla(${h},${s}%,${l+18}%,0.22)`; ctx.lineWidth=0.5; ctx.stroke();
        break;
      }
      case 'EMBER': {
        ctx.beginPath();
        ctx.moveTo(0,sz*0.5);
        ctx.bezierCurveTo(sz*0.4,sz*0.1,sz*0.22,-sz*0.72,0,-sz*0.88);
        ctx.bezierCurveTo(-sz*0.22,-sz*0.72,-sz*0.4,sz*0.1,0,sz*0.5);
        ctx.closePath();
        ctx.fillStyle=`hsl(${h},${s}%,${l}%)`;
        ctx.shadowColor=`hsl(${h},100%,${Math.min(l+20,99)}%)`;
        ctx.shadowBlur=10+sEnergy*18;
        ctx.fill(); ctx.shadowBlur=0;
        break;
      }
      case 'SNOW': {
        ctx.strokeStyle=`hsla(${h},${s}%,${l}%,0.88)`;
        ctx.lineWidth=1; ctx.lineCap='round';
        ctx.shadowColor=`hsla(${h},70%,${l+5}%,0.5)`;
        ctx.shadowBlur=3+sBass*5;
        ctx.beginPath();
        for (let i=0;i<6;i++){
          const a=(i/6)*Math.PI*2;
          ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*sz,Math.sin(a)*sz);
          const bx=Math.cos(a)*sz*0.55, by=Math.sin(a)*sz*0.55, bl=sz*0.32;
          ctx.moveTo(bx,by); ctx.lineTo(bx+Math.cos(a+1.1)*bl,by+Math.sin(a+1.1)*bl);
          ctx.moveTo(bx,by); ctx.lineTo(bx+Math.cos(a-1.1)*bl,by+Math.sin(a-1.1)*bl);
        }
        ctx.stroke(); ctx.shadowBlur=0;
        break;
      }
      case 'ELECTRIC': {
        const eLen=sz*(0.45+this.variant*1.4);
        ctx.beginPath(); ctx.ellipse(0,0,sz*0.22,eLen,0,0,Math.PI*2);
        ctx.fillStyle=`hsl(${h},100%,${l}%)`;
        ctx.shadowColor=`hsl(${h},100%,92%)`;
        ctx.shadowBlur=14+sEnergy*22;
        ctx.fill(); ctx.shadowBlur=0;
        break;
      }
      case 'GALAXY': {
        ctx.beginPath();
        for (let i=0;i<8;i++){
          const a=(i/8)*Math.PI*2-Math.PI/2;
          const r=i%2===0?sz*0.88:sz*0.28;
          i===0?ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r):ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
        }
        ctx.closePath();
        ctx.fillStyle=`hsl(${h},${s}%,${l}%)`;
        ctx.shadowColor=`hsl(${h},100%,${Math.min(l+22,99)}%)`;
        ctx.shadowBlur=12+sEnergy*20;
        ctx.fill(); ctx.shadowBlur=0;
        break;
      }
    }
    ctx.restore();
  }
}

// ─────────────────────────────────────────────
// POOL
// ─────────────────────────────────────────────
const POOL = Array.from({length:700}, (_,i) => new Particle(i<80));

function getFree() { for(const p of POOL) if(!p.active) return p; return null; }

function emitAmbient(n) {
  for(let i=0;i<n;i++){ const p=getFree(); if(!p) return; p._init(); }
}

function emitBurst(ox,oy,count,spd,upBias=0.55) {
  for(let i=0;i<count;i++){
    const p=getFree(); if(!p) return;
    const a=Math.random()*Math.PI*2, s=(Math.random()*0.5+0.45)*spd;
    p.burst(ox,oy,Math.cos(a)*s,Math.sin(a)*s-spd*upBias);
  }
}

// ─────────────────────────────────────────────
// BACKGROUNDS
// ─────────────────────────────────────────────
const STARS_SAKURA = Array.from({length:110},()=>({x:Math.random(),y:Math.random()*0.7,r:Math.random()*1.1+0.2,a:Math.random()*0.35+0.08,ph:Math.random()*Math.PI*2,sp:Math.random()*0.025+0.008}));
const STARS_GALAXY = Array.from({length:200},()=>({x:Math.random(),y:Math.random(),r:Math.random()*1.4+0.2,a:Math.random()*0.6+0.1,ph:Math.random()*Math.PI*2,sp:Math.random()*0.02+0.005,h:Math.random()*80+220}));
let lightningFlash=0, lightningTimer=0;

function drawBackground() {
  if (bgVideo && videoOn && bgVideo.readyState >= 2) {
    ctx.save();
    ctx.globalAlpha = videoOpacity;
    ctx.drawImage(bgVideo, 0, 0, W, H);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(0,0,W,H);
  } else {
    const BG = { SAKURA:['#020007','#130420'], EMBER:['#060000','#1e0600'], SNOW:['#010812','#030f2a'], ELECTRIC:['#000006','#06000f'], GALAXY:['#000002','#04000a'] };
    const [top,bot] = BG[mode];
    const gr=ctx.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,top); gr.addColorStop(1,bot);
    ctx.fillStyle=gr; ctx.fillRect(0,0,W,H);
  }

  if (mode==='SAKURA') {
    const mx=W*0.78, my=H*0.17, mr=Math.min(W,H)*0.055;
    const mg=ctx.createRadialGradient(mx,my,0,mx,my,mr*4.5);
    mg.addColorStop(0,'rgba(255,225,235,0.08)'); mg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=mg; ctx.fillRect(0,0,W,H);
    ctx.beginPath(); ctx.arc(mx,my,mr,0,Math.PI*2);
    const mf=ctx.createRadialGradient(mx,my,0,mx,my,mr);
    mf.addColorStop(0,'rgba(255,240,248,0.13)'); mf.addColorStop(1,'rgba(255,215,230,0.04)');
    ctx.fillStyle=mf; ctx.fill();
    for (const s of STARS_SAKURA){
      s.ph+=s.sp; const a=s.a*(0.6+0.4*Math.sin(s.ph));
      ctx.beginPath(); ctx.arc(s.x*W,s.y*H,s.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(255,220,235,${a})`; ctx.fill();
    }
  }

  if (mode==='EMBER') {
    const eg=ctx.createRadialGradient(cx,H*1.05,0,cx,H*1.05,H*0.7);
    eg.addColorStop(0,`rgba(255,70,0,${0.06+sBass*0.14})`);
    eg.addColorStop(0.4,`rgba(200,40,0,${0.03+sBass*0.06})`);
    eg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=eg; ctx.fillRect(0,0,W,H);
  }

  if (mode==='SNOW') {
    const mx=W*0.5, my=H*0.12, mr=Math.min(W,H)*0.06;
    const mg=ctx.createRadialGradient(mx,my,0,mx,my,mr*3);
    mg.addColorStop(0,'rgba(210,235,255,0.10)'); mg.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=mg; ctx.fillRect(0,0,W,H);
  }

  if (mode==='ELECTRIC') {
    lightningTimer--;
    if (lightningTimer<=0 && Math.random()<0.012) {
      lightningFlash=1; lightningTimer=60+Math.floor(Math.random()*120);
    }
    if (kickDetected) lightningFlash=1;
    if (lightningFlash>0) {
      ctx.fillStyle=`rgba(180,130,255,${lightningFlash*0.18})`;
      ctx.fillRect(0,0,W,H);
      lightningFlash-=0.12;
    }
  }

  if (mode==='GALAXY') {
    const NEBS=[{x:0.3,y:0.35,r:0.22,c:'rgba(80,20,160,'},{x:0.7,y:0.55,r:0.18,c:'rgba(0,60,160,'},{x:0.5,y:0.45,r:0.28,c:'rgba(100,0,120,'}];
    for (const n of NEBS){
      const ng=ctx.createRadialGradient(n.x*W,n.y*H,0,n.x*W,n.y*H,n.r*Math.min(W,H));
      ng.addColorStop(0,n.c+(0.04+sEnergy*0.04)+')');
      ng.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=ng; ctx.fillRect(0,0,W,H);
    }
    for (const s of STARS_GALAXY){
      s.ph+=s.sp; const a=s.a*(0.5+0.5*Math.sin(s.ph));
      ctx.beginPath(); ctx.arc(s.x*W,s.y*H,s.r,0,Math.PI*2);
      ctx.fillStyle=`hsla(${s.h},80%,90%,${a})`; ctx.fill();
    }
  }
}

// ─────────────────────────────────────────────
// ELECTRIC CONNECTION LINES
// ─────────────────────────────────────────────
function drawElectricLines() {
  if (mode!=='ELECTRIC') return;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  const active=POOL.filter(p=>p.active);
  for (let i=0;i<active.length;i++){
    const a=active[i];
    for (let j=i+1;j<Math.min(i+6,active.length);j++){
      const b=active[j];
      const d=Math.hypot(a.x-b.x,a.y-b.y);
      if (d<75){
        const [h]=COLORS.ELECTRIC[a.ci%COLORS.ELECTRIC.length];
        ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
        ctx.strokeStyle=`hsla(${h},100%,80%,${(1-d/75)*0.4})`;
        ctx.lineWidth=0.5; ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// ─────────────────────────────────────────────
// LOOP
// ─────────────────────────────────────────────
let t=0, windGust=0;

function loop() {
  requestAnimationFrame(loop);
  t+=0.016;
  analyze();

  const baseWind=Math.sin(t*0.22)*0.30+Math.sin(t*0.065)*0.18;
  windGust*=0.90;
  const turb=sMid*2.5;
  const windX=baseWind+windGust+Math.sin(t*1.1)*turb*0.22;

  const rates = { SAKURA:3.5, EMBER:3.0, SNOW:1.5, ELECTRIC:5.0, GALAXY:1.2 };
  const rate=Math.min(rates[mode], 0.3+sEnergy*rates[mode]*0.8+sBass*1.2);
  if (Math.random()<rate) emitAmbient(Math.ceil(rate));

  if (kickDetected) {
    switch(mode) {
      case 'SAKURA': {
        const spd=12+kickEnergy*22, n=Math.floor(70+kickEnergy*90);
        emitBurst(cx,cy*0.6,n,spd,0.55);
        emitBurst(W*0.25,cy*0.55,Math.floor(n*0.55),spd*0.85,0.55);
        emitBurst(W*0.75,cy*0.55,Math.floor(n*0.55),spd*0.85,0.55);
        windGust=(Math.random()<0.5?1:-1)*(3+kickEnergy*4);
        break;
      }
      case 'EMBER': {
        const spd=14+kickEnergy*24, n=Math.floor(80+kickEnergy*100);
        emitBurst(cx, H*0.85, n, spd, 1.2);
        emitBurst(W*0.3, H*0.9, Math.floor(n*0.5), spd*0.8, 1.0);
        emitBurst(W*0.7, H*0.9, Math.floor(n*0.5), spd*0.8, 1.0);
        break;
      }
      case 'SNOW': {
        const spd=8+kickEnergy*12, n=Math.floor(60+kickEnergy*80);
        emitBurst(cx*0.5+Math.random()*W*0.5, 0, n, spd, -0.3);
        windGust=(Math.random()<0.5?1:-1)*(4+kickEnergy*6);
        break;
      }
      case 'ELECTRIC': {
        const spd=18+kickEnergy*28, n=Math.floor(100+kickEnergy*120);
        emitBurst(cx,cy,n,spd,0);
        emitBurst(cx,cy,Math.floor(n*0.4),spd*1.3,0);
        break;
      }
      case 'GALAXY': {
        const spd=12+kickEnergy*20, n=Math.floor(80+kickEnergy*100);
        emitBurst(cx,cy,n,spd,0);
        for (const p of POOL) {
          if (!p.active) continue;
          const dx=p.x-cx, dy=p.y-cy, dist=Math.sqrt(dx*dx+dy*dy)||1;
          p.vx+=(dx/dist)*(5+kickEnergy*8);
          p.vy+=(dy/dist)*(5+kickEnergy*8);
        }
        break;
      }
    }
    kickFlash=1;
  }

  drawBackground();

  const additive = mode==='ELECTRIC'||mode==='GALAXY'||mode==='EMBER';
  if (additive) ctx.globalCompositeOperation='lighter';
  for (const p of POOL) p.update(windX,turb);
  for (const p of POOL) p.draw();
  ctx.globalCompositeOperation='source-over';

  drawElectricLines();
  updateAppearances();
  drawAppearances();

  if (kickFlash>0){
    const fc={SAKURA:'rgba(255,140,175,',EMBER:'rgba(255,90,10,',SNOW:'rgba(180,220,255,',ELECTRIC:'rgba(180,130,255,',GALAXY:'rgba(140,80,255,'};
    ctx.fillStyle=`${fc[mode]}${kickFlash*0.13})`;
    ctx.fillRect(0,0,W,H); kickFlash-=0.055;
  }
}

// ─────────────────────────────────────────────
// MODE SWITCHING
// ─────────────────────────────────────────────
function setMode(i) {
  modeIdx=i; mode=MODES[i].id;
  for (const p of POOL) p.active=false;
  for (let j=0;j<60;j++){ const p=getFree(); if(p) p._init(true); }
  document.querySelectorAll('.modebt').forEach((b,bi)=>b.classList.toggle('active',bi===i));
  const col={SAKURA:'#ffb7c5',EMBER:'#ff8030',SNOW:'#aaddff',ELECTRIC:'#80ffff',GALAXY:'#cc88ff'};
  document.getElementById('mb'+i).style.color=col[mode];
}

function boot() {
  document.getElementById('splash').classList.add('fade');
  setTimeout(()=>document.getElementById('splash').style.display='none',1100);
}

requestAnimationFrame(loop);

// ─────────────────────────────────────────────
// CONTROLS
// ─────────────────────────────────────────────
let hudOn=true;
const volSlider=document.getElementById('vol');
const volVal=document.getElementById('vol-val');
volSlider.addEventListener('input',()=>{
  const v=parseFloat(volSlider.value);
  if(gainNode)gainNode.gain.value=v;
  volVal.textContent=Math.round(v*100)+'%';
});
function setVolume(d){
  const v=Math.min(2,Math.max(0,parseFloat(volSlider.value)+d));
  volSlider.value=v; volSlider.dispatchEvent(new Event('input'));
}

window.addEventListener('keydown', e=>{
  if (e.key>='1'&&e.key<='5') { setMode(parseInt(e.key)-1); return; }
  switch(e.key){
    case 'f': case 'F': !document.fullscreenElement?canvas.requestFullscreen?.():document.exitFullscreen?.(); break;
    case 'v': case 'V': if (bgVideo) toggleVideo(); else document.getElementById('videoIn').click(); break;
    case 'h': case 'H':
      hudOn=!hudOn;
      document.getElementById('modebar').classList.toggle('hidden',!hudOn);
      document.getElementById('vol-ctrl').style.opacity=hudOn?null:'0';
      break;
    case 'ArrowUp':   e.preventDefault(); setVolume(+0.05); break;
    case 'ArrowDown': e.preventDefault(); setVolume(-0.05); break;
  }
});

canvas.addEventListener('click', e=>{ emitBurst(e.clientX,e.clientY,130,13); kickFlash=0.7; });

// ─────────────────────────────────────────────
// VIDEO BACKGROUND
// ─────────────────────────────────────────────
let bgVideo = null;
let videoOn = false;
let videoOpacity = 0.65;

document.getElementById('videoIn').addEventListener('change', e => {
  const file = e.target.files[0]; if (!file) return;
  const vid = document.getElementById('bgvid');
  if (bgVideo && bgVideo.src) URL.revokeObjectURL(bgVideo.src);
  vid.src = URL.createObjectURL(file);
  vid.play();
  bgVideo = vid;
  videoOn = true;
  document.getElementById('vid-ctrl').style.display = 'flex';
  document.getElementById('vid-toggle').textContent = 'ON';
  e.target.value = '';
});

function toggleVideo() {
  if (!bgVideo) return;
  videoOn = !videoOn;
  if (videoOn) bgVideo.play(); else bgVideo.pause();
  document.getElementById('vid-toggle').textContent = videoOn ? 'ON' : 'OFF';
}

document.getElementById('vid-opacity').addEventListener('input', e => {
  videoOpacity = parseFloat(e.target.value);
});

// ─────────────────────────────────────────────
// CHARACTER APPEARANCES
// ─────────────────────────────────────────────
const charImgs = [];
let appearTimer = 400;
const appearances = [];

class CharAppearance {
  constructor(img) {
    this.img = img;
    this.x = W * (0.15 + Math.random() * 0.70);
    this.y = H * (0.30 + Math.random() * 0.35);
    this.vy = -(0.12 + Math.random() * 0.18);
    this.alpha = 0;
    this.state = 'fadein';
    this.holdTimer = 50 + Math.floor(Math.random() * 100);
    this.life = 0;
    const maxH = Math.min(H * 0.36, 220);
    this.scale = Math.min(maxH / (img.naturalHeight || 220), 1.8);
    this.w = (img.naturalWidth || 220) * this.scale;
    this.h = (img.naturalHeight || 220) * this.scale;
    emitBurst(this.x, this.y, 45, 8, 0.6);
  }
  update() {
    this.life++;
    if (this.state === 'fadeout') this.vy -= 0.008;
    this.y += this.vy;
    if (this.state === 'fadein') {
      this.alpha = Math.min(this.alpha + 0.055, 1);
      if (this.alpha >= 1) this.state = 'hold';
    } else if (this.state === 'hold') {
      this.holdTimer--;
      if (this.holdTimer <= 0) this.state = 'fadeout';
    } else {
      this.alpha -= 0.009;
    }
    if (this.life > 480 || this.alpha < 0) this.alpha = 0;
    return this.alpha > 0;
  }
  draw() {
    if (this.alpha <= 0) return;
    const glowC = {SAKURA:'rgba(255,160,200,',EMBER:'rgba(255,130,40,',SNOW:'rgba(180,220,255,',ELECTRIC:'rgba(100,220,255,',GALAXY:'rgba(190,130,255,'};
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.shadowColor = (glowC[mode] || 'rgba(255,255,255,') + '0.8)';
    ctx.shadowBlur = 22 + sEnergy * 18;
    ctx.drawImage(this.img, this.x - this.w/2, this.y - this.h/2, this.w, this.h);
    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

function spawnChar() {
  const img = charImgs[Math.floor(Math.random() * charImgs.length)];
  appearances.push(new CharAppearance(img));
}

function updateAppearances() {
  if (!charImgs.length) return;
  for (let i = appearances.length - 1; i >= 0; i--) {
    if (!appearances[i].update()) appearances.splice(i, 1);
  }
  appearTimer--;
  if (appearTimer <= 0) {
    appearTimer = 280 + Math.floor(Math.random() * 320);
    if (appearances.length < 2) spawnChar();
  }
  if (kickDetected && Math.random() < 0.25 && appearances.length < 2) {
    spawnChar();
  }
}

function drawAppearances() {
  for (const a of appearances) a.draw();
}

document.getElementById('charFiles').addEventListener('change', e => {
  const thumbs = document.getElementById('char-thumbs');
  for (const file of e.target.files) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      charImgs.push(img);
      const t = document.createElement('img');
      t.src = url; t.className = 'char-thumb'; t.title = file.name;
      t.addEventListener('click', () => { appearances.push(new CharAppearance(img)); });
      thumbs.appendChild(t);
      if (charImgs.length === 1) appearTimer = 60;
    };
    img.src = url;
  }
  e.target.value = '';
});

// ─────────────────────────────────────────────
// BUTTON WIRING
// ─────────────────────────────────────────────
document.getElementById('btn-mic').addEventListener('click', startMic);
document.getElementById('btn-audio-file').addEventListener('click', () => document.getElementById('fileIn').click());
document.getElementById('btn-video-bg').addEventListener('click', () => document.getElementById('videoIn').click());
document.getElementById('mb0').addEventListener('click', () => setMode(0));
document.getElementById('mb1').addEventListener('click', () => setMode(1));
document.getElementById('mb2').addEventListener('click', () => setMode(2));
document.getElementById('mb3').addEventListener('click', () => setMode(3));
document.getElementById('mb4').addEventListener('click', () => setMode(4));
document.getElementById('btn-char-add').addEventListener('click', () => document.getElementById('charFiles').click());
document.getElementById('vid-toggle').addEventListener('click', toggleVideo);
document.getElementById('vid-load-btn').addEventListener('click', () => document.getElementById('videoIn').click());

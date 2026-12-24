import { WALK_NODES, WALK_EDGES, gateRoute } from './g1-walks.js';
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { MAPW, toWX, toWZ, CI, C, CATS, CAT, GLA, TRADING, BUILDINGS, COURTS, ROADS, PAVING, JUNCTIONS, ARROWS, PARKS, TREE_ZONES, PARCELS, PRECINCTS, OFFICES, DECALS, MARKERS, ATMS, ROADNAMES, MAPH, S } from './g1-plan.js';

const options = new URLSearchParams(location.search);
const RM = options.get('motion')==='reduced' ||
  (options.get('motion')!=='full' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const embedded = window.parent !== window;
document.documentElement.classList.toggle('embedded',embedded);
document.documentElement.classList.toggle('reduced',RM);
const send = (type, data={})=>{
  if (embedded) parent.postMessage({type:'newmarket-map-'+type,...data}, location.origin);
};
const mapEntry = entry => ({name:entry.label,unit:entry.badge,kind:entry.kind,entrance:entry.ref?.k || ''});
const stage = document.getElementById('stage');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth<760 ? 1.6 : 2));
renderer.domElement.addEventListener('webglcontextlost',()=>send('unavailable'));
renderer.domElement.setAttribute('aria-label','Mall at Newmarket 3D model. Drag to orbit, pinch to zoom.');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .06;
controls.maxPolarAngle = Math.PI * .49;
controls.minDistance = 6; controls.maxDistance = 100;
controls.autoRotate = true; controls.autoRotateSpeed = .45;
controls.target.set(0, 0, 0.4);

/* lights */
const hemi = new THREE.HemisphereLight(0xffffff, 0xdfe6ee, 1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.15);
sun.position.set(9, 18, 7);
sun.castShadow = true;
const shadowSize = innerWidth<800 ? 1024 : 2048;
sun.shadow.mapSize.set(shadowSize,shadowSize);
// Buildings cast static shadows. A moving car should not repaint the whole atlas.
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
sun.shadow.camera.top = 16;  sun.shadow.camera.bottom = -16;
sun.shadow.camera.far = 60;  sun.shadow.bias = -0.0004; sun.shadow.radius = 8;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xe8f0ff, .55); fill.position.set(-8, 9, -9); scene.add(fill);

/* shadow catcher far below */
const catcher = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.ShadowMaterial({ opacity:.16 }));
catcher.rotation.x = -Math.PI/2; catcher.position.y = -1.15; catcher.receiveShadow = true; scene.add(catcher);

/* ---------- helpers ---------- */
const V2 = (x,y) => new THREE.Vector2(toWX(x), -toWZ(y));   // map -> shape coords (y flipped)
const V3 = (x,y,z=0) => new THREE.Vector3(toWX(x), z, toWZ(y));
const lerpN=(a,b,t)=>a+(b-a)*t, easeIO=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function centroid(poly){ let x=0,y=0; poly.forEach(p=>{x+=p[0];y+=p[1]}); return [x/poly.length, y/poly.length]; }
function bbox(poly){ let a=1e9,b=1e9,c=-1e9,d=-1e9; poly.forEach(p=>{a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])}); return [a,b,c,d]; }
function pip(pt, poly){ let [x,y]=pt, ins=false; for(let i=0,j=poly.length-1;i<poly.length;j=i++){ const [xi,yi]=poly[i],[xj,yj]=poly[j];
  if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi)) ins=!ins; } return ins; }
function distPtPoly(pt, poly){ let m=1e9; for(let i=0,j=poly.length-1;i<poly.length;j=i++){ const a=V2(...poly[j]), b=V2(...poly[i]); const ab=b.clone().sub(a), t=Math.max(0,Math.min(1,ab.clone().normalize().dot(V2(...pt).clone().sub(a))/ (ab.length()||1))); const p=a.clone().add(ab.multiplyScalar(t)); m=Math.min(m, p.distanceTo(V2(...pt))); } return m; }

function shapeFrom(poly){ const s=new THREE.Shape(); poly.forEach((p,i)=> i? s.lineTo(...V2(...p)) : s.moveTo(...V2(...p))); s.closePath(); return s; }

/* canvas texture for an extruded cap: UVs come from raw shape coords,
   so map them through the shape-space bbox (S-scaled) */
function shapeTexture(poly, draw, tpu=88){
  const [a,b,c,d] = bbox(poly), w=c-a, h=d-b;
  tpu = Math.min(tpu, 1150/Math.max(w,h));        /* keep canvas aspect == bbox aspect */
  const W = Math.max(64, Math.round(w*tpu)), H = Math.max(64, Math.round(h*tpu));
  const cv = document.createElement('canvas'); cv.width=W; cv.height=H;
  const ctx = cv.getContext('2d'); const k = W/w;
  ctx.setTransform(k,0,0,k,-a*k,-b*k);      /* draw directly in map coords, y down */
  draw(ctx, k);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1/(S*w), 1/(S*h));
  tex.offset.set(-toWX(a)/(S*w), -(-toWZ(d))/(S*h));
  return tex;
}

/* ---------- board ---------- */
let BOARD_TOP_MAT=null, BOARD_SIDE_MAT=null, SHADOW_PLANE=null;
{
  const r = 1.2, x0 = toWX(-40), x1 = toWX(MAPW+40), y0 = -toWZ(MAPH+40), y1 = -toWZ(-40);
  const s = new THREE.Shape();
  s.moveTo(x0+r, y0); s.lineTo(x1-r, y0);
  s.absarc(x1-r, y0+r, r, -Math.PI/2, 0, false);
  s.lineTo(x1, y1-r);
  s.absarc(x1-r, y1-r, r, 0, Math.PI/2, false);
  s.lineTo(x0+r, y1);
  s.absarc(x0+r, y1-r, r, Math.PI/2, Math.PI, false);
  s.lineTo(x0, y0+r);
  s.absarc(x0+r, y0+r, r, Math.PI, 1.5*Math.PI, false);
  const g = new THREE.ExtrudeGeometry(s, { depth:.55, bevelEnabled:true, bevelThickness:.08, bevelSize:.10, bevelSegments:3 });
  const top = new THREE.MeshBasicMaterial({ color:C.board, side:THREE.DoubleSide, toneMapped:false });   /* unlit — always artwork-white */
  const side = new THREE.MeshBasicMaterial({ color:'#e4e9f0', side:THREE.DoubleSide, toneMapped:false });
  const board = new THREE.Mesh(g, [top, side]);
  board.rotation.x = -Math.PI/2; board.position.y = -.55 - .08;
  board.receiveShadow = false; board.castShadow = false;
  scene.add(board);
  BOARD_TOP_MAT = top; BOARD_SIDE_MAT = side;

  /* shadows land on a dedicated transparent plane just above the board */
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(x1-x0-2.4, y1-y0-2.4),
    new THREE.ShadowMaterial({ opacity:.15, side:THREE.DoubleSide }));
  shadowPlane.rotation.x = -Math.PI/2;
  shadowPlane.position.set((x0+x1)/2, .01, -(y0+y1)/2);
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);
  SHADOW_PLANE = shadowPlane;
}

/* ground-layer materials with their day + night colours (flipped by the night toggle) */
const GROUND_MATS = [];   /* [material, dayColor, nightColor, ...] */

/* ---------- roads ---------- */
const roadMat = new THREE.MeshBasicMaterial({ color:C.road, side:THREE.DoubleSide, toneMapped:false });
const ROAD_CURVES = [];            /* traffic + lamps ride these */
const ENH_TICKS = [];              /* per-frame hooks from enhancement systems */
const BOOT_HOOKS = [];             /* run once after webfonts + first tick */
const EDGE_LINES = [];             /* building outline lines (night styling) */
function ribbon(pts, w){
  const wp = pts.map(p=>V3(p[0], p[1], .07));
  const curve = new THREE.CatmullRomCurve3(wp, false, 'catmullrom', .5);
  ROAD_CURVES.push({ curve, w, pts });
  const N = Math.max(60, pts.length*24), pos=[], idx=[];
  for(let i=0;i<=N;i++){
    const t=i/N, p=curve.getPoint(t), tg=curve.getTangent(t);
    const nx=-tg.z, nz=tg.x, hw=(w*S)/2;
    pos.push(p.x+nx*hw, p.y, p.z+nz*hw, p.x-nx*hw, p.y, p.z-nz*hw);
    if(i<N){ const a=i*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g, roadMat); m.receiveShadow=true; return m;
}
ROADS.forEach(r=>scene.add(ribbon(r.pts, r.w)));

/* junction patches: hide ribbon seams where two roads meet */
JUNCTIONS.forEach(([x,y])=>{
  const j=new THREE.Mesh(new THREE.CircleGeometry(13*S,36), roadMat);
  j.rotation.x=-Math.PI/2; j.position.copy(V3(x,y,.075)); j.receiveShadow=true;
  scene.add(j);
});

/* courtyard paving under the mall island — warm ivory, inked edge */
{
  const shape=new THREE.Shape(PAVING.map(p=>new THREE.Vector2(toWX(p[0]), -toWZ(p[1]))));
  const pavMat=new THREE.MeshBasicMaterial({ color:'#f6f3ea', transparent:true, opacity:.94, toneMapped:false });
  const pav=new THREE.Mesh(new THREE.ShapeGeometry(shape), pavMat);
  GROUND_MATS.push(pavMat, '#f6f3ea', 0x3a4658);
  pav.rotation.x=-Math.PI/2; pav.position.y=.04; pav.receiveShadow=true;
  pav.userData={type:'paving'}; scene.add(pav);
  const edgeMat=new THREE.LineBasicMaterial({ color:'#c9c2ae', transparent:true, opacity:.85, toneMapped:false });
  const edge=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(PAVING.map(p=>V3(p[0],p[1],.042))), edgeMat);
  scene.add(edge);
  GROUND_MATS.push(edgeMat, '#c9c2ae', 0x54679a);
}

/* soft grass mats under every tree copse (from the plan's landscaping) */
TREE_ZONES.forEach(zone=>{
  const shape=new THREE.Shape(zone.map(p=>new THREE.Vector2(toWX(p[0]), -toWZ(p[1]))));
  const grassMat=new THREE.MeshBasicMaterial({ color:'#e0eedd', transparent:true, opacity:.9, toneMapped:false });
  const g=new THREE.Mesh(new THREE.ShapeGeometry(shape), grassMat);
  g.rotation.x=-Math.PI/2; g.position.y=.048; g.receiveShadow=true;
  g.userData={type:'grass'}; scene.add(g);
  GROUND_MATS.push(grassMat, '#e0eedd', 0x2c4038);
});

/* road arrows */
const arrowMat = new THREE.MeshBasicMaterial({ color:C.road, toneMapped:false });
// Several arrows have coordinates but no heading. Derive the heading
// from the closest road segment to avoid NaN mesh vertices.
function roadBearing(x,y) {
  let min=Infinity, bearing=0;
  for(const {pts} of ROADS) for(let i=1;i<pts.length;i++){
    const [a,b]=pts[i-1], dx=pts[i][0]-a, dy=pts[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
    const distance=Math.hypot(a+t*dx-x,b+t*dy-y);
    if(distance<min){ min=distance; bearing=Math.atan2(dy,dx)*180/Math.PI; }
  }
  return bearing;
}
ARROWS.forEach(([x,y,ang=roadBearing(x,y)])=>{
  const a=ang*Math.PI/180, L=10*S, W=7*S, dx=Math.cos(a), dz=Math.sin(a), px=-dz, pz=dx;
  const c=V3(x,y,.09);
  const tip=[c.x+dx*L*.75, c.z+dz*L*.75];
  const b1=[c.x-dx*L*.45+px*W*.55, c.z-dz*L*.45+pz*W*.55];
  const b2=[c.x-dx*L*.45-px*W*.55, c.z-dz*L*.45-pz*W*.55];
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([tip[0],.09,tip[1], b1[0],.09,b1[1], b2[0],.09,b2[1]],3));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, arrowMat));
});

/* road-name decals (dark text on white ground, like the artwork) */
const ROADNAME_MATS = [];
ROADNAMES.forEach(([txt,x,y,ang])=>{
  const cv=document.createElement('canvas'); cv.width=560; cv.height=110;
  const ctx=cv.getContext('2d'); ctx.font='700 44px Manrope'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.lineWidth=12; ctx.lineJoin='round'; ctx.strokeStyle='rgba(255,255,255,.95)';
  ctx.strokeText(txt,280,55);
  ctx.fillStyle='#1c1c1c'; ctx.fillText(txt,280,55);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false });
  const m=new THREE.Mesh(new THREE.PlaneGeometry(250*S,49*S), mat);
  m.userData = { type:'roadname' };
  ROADNAME_MATS.push(mat);
  m.rotation.x=-Math.PI/2; m.rotation.z=-ang*Math.PI/180; m.position.copy(V3(x,y,.1));
  scene.add(m);
});
/* court pills — COURT 1..4 exactly as on the official floorplan */
COURTS.forEach(({n,at})=>{
  const cv=document.createElement('canvas'); cv.width=240; cv.height=88;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#364a59';                                     /* CI Old Navy */
  const r=20; ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(6,10,228,66,r) : ctx.rect(6,10,228,66);
  ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='800 34px Manrope'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('COURT '+n, 120, 44);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false });
  const cm=new THREE.Mesh(new THREE.PlaneGeometry(64*S,23*S), mat);
  cm.userData={type:'court'};
  cm.rotation.x=-Math.PI/2; cm.rotation.z=-8*Math.PI/180; cm.position.copy(V3(at[0],at[1],.12));
  scene.add(cm);
});

/* ---------- parking hatch ---------- */
const parkMat = new THREE.MeshBasicMaterial({ color:'#42536b', transparent:true, opacity:.75, toneMapped:false });
PARKS.forEach(pk=>{
  { /* light asphalt pad under the bay hatch */
    const shape=new THREE.Shape(pk.poly.map(p=>new THREE.Vector2(toWX(p[0]), -toWZ(p[1]))));
    const fillMat=new THREE.MeshBasicMaterial({ color:'#ececec', transparent:true, opacity:.7, toneMapped:false });
    const fill=new THREE.Mesh(new THREE.ShapeGeometry(shape), fillMat);
    GROUND_MATS.push(fillMat, '#ececec', 0x2e3a4c);
    fill.rotation.x=-Math.PI/2; fill.position.y=.055; fill.receiveShadow=true;
    fill.userData={type:'parking'}; scene.add(fill);
  }
  const [a,b,c,d]=bbox(pk.poly), gap=27, bayW=11, len=20;
  const segs=[];
  pk.rows.forEach((row,ri)=>{
    const [cx,cy]=centroid(pk.poly), ang=row.a*Math.PI/180;
    const dx=Math.cos(ang), dz=Math.sin(ang), nx=-dz, nz=dx;
    for(let i=0;i<row.n;i++){
      const off=(i-(row.n-1)/2)*gap;
      const sx=cx+nx*off, sy=cy+nz*off;
      const half=Math.hypot(c-a,d-b)/2+18;
      for(let t=-half;t<half;t+=bayW){
        const px=sx+dx*t, py=sy+dz*t;
        if(!pip([px,py],pk.poly)) continue;
        const qx=px+nx*len, qy=py+nz*len;
        if(!pip([qx,qy],pk.poly)) continue;
        segs.push(toWX(px),.085,toWZ(py), toWX(qx),.085,toWZ(qy));
      }
    }
  });
  const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(segs,3));
  const ls=new THREE.LineSegments(g, parkMat); scene.add(ls);
});

/* ============================================================ BUILDINGS ============================================================ */
const pickables = [];
function shade(hex, amt){
  const n = parseInt(hex.slice(1),16);
  const f = v => Math.max(0, Math.min(255, Math.round(v + amt)));
  return '#' + ((f(n>>16)<<16) | (f((n>>8)&255)<<8) | f(n&255)).toString(16).padStart(6,'0');
}
function hexToRgb(h){ const n=parseInt(h.slice(1),16); return [n>>16,(n>>8)&255,n&255]; }
function rgbToHex(r,g,b){ return '#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0'); }
/* push channels away from their mean — richer, more saturated tone */
function richen(hex, amt){
  const [r,g,b]=hexToRgb(hex), m=(r+g+b)/3;
  const f=v=>Math.max(0,Math.min(255,Math.round(v+(v-m)*amt)));
  return rgbToHex(f(r),f(g),f(b));
}
/* letter-spacing where the browser supports it (canvas Chrome yes) */
function ls(ctx, v){ if('letterSpacing' in ctx) ctx.letterSpacing = v; }
/* soft drop-shadow for roof lettering — embossed, premium */
function dOn(ctx){ ctx.shadowColor='rgba(18,30,46,.30)'; ctx.shadowBlur=3; ctx.shadowOffsetY=2; }
function dOff(ctx){ ctx.shadowColor='transparent'; ctx.shadowBlur=0; ctx.shadowOffsetY=0; }
function rr(ctx,x,y,w,h,r){ ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x,y,w,h,r); else ctx.rect(x,y,w,h); }
function polyArea(poly){ let s=0; for(let i=0;i<poly.length;i++){ const j=(i+1)%poly.length;
  s+=poly[i][0]*poly[j][1]-poly[j][0]*poly[i][1]; } return Math.abs(s)/2; }

/* premium roof finish: lit-from-NW gradient, soft sheen, hairline tray edge */
function paintRoof(ctx, b, a, bb, bw, bh){
  const base = b.color;
  const g = ctx.createLinearGradient(a, bb, a+bw*.42, bb+bh);
  g.addColorStop(0,  shade(base, 18));
  g.addColorStop(.55, base);
  g.addColorStop(1,  shade(richen(base,-.14), -16));
  ctx.fillStyle = g; ctx.fillRect(a-2, bb-2, bw+4, bh+4);
  const rg = ctx.createRadialGradient(a+bw*.30, bb+bh*.20, Math.min(bw,bh)*.06,
                                      a+bw*.30, bb+bh*.20, Math.max(bw,bh)*.78);
  rg.addColorStop(0,'rgba(255,255,255,.22)'); rg.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = rg; ctx.fillRect(a-2, bb-2, bw+4, bh+4);
  /* hairline only on roughly-rectangular roofs so it never crosses an L-shape */
  if(polyArea(b.poly)/(bw*bh) > .84){
    ctx.strokeStyle='rgba(255,255,255,.42)'; ctx.lineWidth=2.2;
    ctx.strokeRect(a+4.5, bb+4.5, bw-9, bh-9);
    ctx.strokeStyle='rgba(0,0,0,.10)'; ctx.lineWidth=1;
    ctx.strokeRect(a+7.5, bb+7.5, bw-15, bh-15);
  }
}

/* --- brand roof art --- */
const BRAND_SIZE = { checkers:[170,140], dischem:[150,84], foodlovers:[112,112], builders:[240,150],
                     active:[115,72], wimpy:[84,44], outdoor:[86,40], decathlon:[84,52],
                     seattle:[120,56], spur:[130,60], goldrush:[200,70], mrphome:[150,56],
                     woolworths:[170,44] };
function drawBrand(ctx, brand, cx, cy, ang, b, bw, bh){
  ctx.save(); ctx.translate(cx,cy); ctx.rotate(ang*Math.PI/180);
  const [W0,H0] = BRAND_SIZE[brand];
  const sf = Math.min(1, .94*bw/W0, .94*bh/H0);
  ctx.scale(sf, sf);
  ctx.fillStyle='#fff'; ctx.strokeStyle='#fff';
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  if(brand==='checkers'){
    dOn(ctx);
    ctx.fillStyle='#00693c';
    ls(ctx,'1.5px');
    ctx.font='800 25px Manrope';       ctx.fillText('Checkers', 0, -34);
    ls(ctx,'0px');
    ctx.font='italic 900 60px Fraunces, serif'; ctx.fillText('Hyper', 0, 10);
    ctx.font='800 20px Manrope';       ctx.fillText(b.num, 0, 58);
    dOff(ctx);
  } else if(brand==='dischem'){
    dOn(ctx);
    ctx.fillStyle='#1b4a7a';
    ctx.font='800 20px Manrope';        ctx.fillText(b.num, 0, -34);
    ctx.font='italic 800 36px Fraunces, serif'; ctx.fillText('Dis-Chem', 0, 0);
    ls(ctx,'2px');
    ctx.font='700 13px Manrope';        ctx.fillText('PHARMACY', 0, 26);
    ls(ctx,'0px');
    dOff(ctx);
  } else if(brand==='foodlovers'){
    dOn(ctx);
    ctx.fillStyle='#00693c';
    ctx.font='900 31px Manrope';  ctx.fillText('FOOD', 0, -36);
    ctx.font='900 31px Manrope';  ctx.fillText("LOVER'S", 0, -4);
    dOff(ctx);
    ctx.lineWidth=2.4; ctx.strokeRect(-52, 10, 104, 26);
    ls(ctx,'3px');
    ctx.font='700 14px Manrope';  ctx.fillText('MARKET', 0, 24);
    ls(ctx,'0px'); dOn(ctx);
    ctx.font='800 20px Manrope';  ctx.fillText(b.num, 0, 62);
    dOff(ctx);
  } else if(brand==='builders'){
    ctx.fillStyle='#175e4c';
    dOff(ctx);
    ctx.lineWidth=3.4; ctx.beginPath();
    ctx.moveTo(-30,-30); ctx.lineTo(0,-52); ctx.lineTo(30,-30); ctx.lineTo(24,-30); ctx.lineTo(24,-14); ctx.lineTo(-24,-14); ctx.lineTo(-24,-30); ctx.closePath(); ctx.stroke();
    dOn(ctx);
    ctx.font='800 27px Manrope'; ctx.fillText('builders', 0, 2);
    ctx.font='800 16px Manrope'; ctx.fillText('warehouse.', 0, 22);
    ls(ctx,'1px');
    ctx.font='700 8px Manrope';  ctx.fillText('HOME IMPROVEMENT A TO Z', 0, 38);
    ls(ctx,'0px');
    ctx.font='800 20px Manrope'; ctx.fillText(b.num, 0, 62);
    dOff(ctx);
  } else if(brand==='active'){
    dOff(ctx);
    ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,-24,15,0,Math.PI*2); ctx.stroke();
    dOn(ctx);
    ctx.font='italic 800 16px Manrope'; ctx.fillText('V', 0, -23);
    ctx.font='italic 800 30px Manrope'; ctx.fillText('ACT!VE', 0, 12);
    ctx.font='800 20px Manrope';        ctx.fillText(b.num, 0, 44);
    dOff(ctx);
  } else if(brand==='wimpy'){
    dOff(ctx);
    ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(0,0,36,17,0,0,Math.PI*2); ctx.stroke();
    dOn(ctx);
    ctx.font='italic 800 21px Fraunces, serif'; ctx.fillText('Wimpy', 0, 1);
    dOff(ctx);
  } else if(brand==='outdoor'){
    dOff(ctx);
    ctx.lineWidth=2.6; ctx.strokeRect(-40,-16,80,32);
    dOn(ctx);
    ls(ctx,'1px');
    ctx.font='800 13px Manrope'; ctx.fillText('OUTDOOR', 0, -5);
    ls(ctx,'3px');
    ctx.font='700 9px Manrope';  ctx.fillText('WAREHOUSE', 0, 8);
    ls(ctx,'0px');
    dOff(ctx);
  } else if(brand==='seattle'){
    dOn(ctx);
    ls(ctx,'1px');
    ctx.font='800 17px Manrope'; ctx.fillText('SEATTLE', 0, -16);
    ctx.font='800 17px Manrope'; ctx.fillText('COFFEE', 0, 2);
    ls(ctx,'3px');
    ctx.font='700 9px Manrope';  ctx.fillText('COMPANY', 0, 18);
    ls(ctx,'0px');
    dOff(ctx);
  } else if(brand==='spur'){
    dOff(ctx);
    ctx.strokeStyle='#fff'; ctx.lineWidth=2.6;
    ctx.beginPath(); ctx.arc(0,-14,13,0,Math.PI*2); ctx.stroke();           /* shield ring */
    ctx.beginPath(); ctx.moveTo(-13,-14); ctx.lineTo(13,-14); ctx.moveTo(0,-27); ctx.lineTo(0,-1); ctx.stroke();
    dOn(ctx);
    ctx.font='italic 900 28px Fraunces, serif'; ctx.fillText('Spur', 0, 16);
    ls(ctx,'2px');
    ctx.font='700 8px Manrope';         ctx.fillText('GRILL & STEAK HOUSE', 0, 34);
    ls(ctx,'0px');
    dOff(ctx);
  } else if(brand==='goldrush'){
    dOn(ctx);
    ctx.fillStyle='#ffd85e';
    ls(ctx,'2px');
    ctx.font='900 24px Manrope'; ctx.fillText('GOLDRUSH', 0, -8);
    ls(ctx,'4px');
    ctx.font='700 12px Manrope'; ctx.fillText('BINGO', 0, 14);
    ls(ctx,'0px');
    ctx.font='800 15px Manrope'; ctx.fillText(b.num, 0, 34);
    dOff(ctx);
  } else if(brand==='mrphome'){
    dOn(ctx);
    ctx.fillStyle='#e4002b';
    ctx.font='900 26px Manrope'; ctx.fillText('mrphome', 0, -6);
    ls(ctx,'2px');
    ctx.font='700 8px Manrope'; ctx.fillText('FURNITURE & DECOR', 0, 14);
    ls(ctx,'0px');
    ctx.fillStyle='#fff'; ctx.font='800 14px Manrope'; ctx.fillText(b.num, 0, 32);
    dOff(ctx);
  } else if(brand==='woolworths'){
    dOn(ctx);
    ctx.fillStyle='#1f3c66';
    ctx.font='italic 700 32px "Playfair Display", serif'; ctx.fillText('Woolworths', 0, -4);
    ls(ctx,'2px');
    ctx.font='600 12px Manrope'; ctx.fillText('FOOD · FASHION · HOME', 0, 18);
    ls(ctx,'0px');
    dOff(ctx);
  }
  ctx.restore();
}

/* auto text angle: direction of the longest footprint edge */
function autoAng(poly){
  let best=0, bestL=-1;
  for(let i=0;i<poly.length;i++){
    const j=(i+1)%poly.length, dx=poly[j][0]-poly[i][0], dy=poly[j][1]-poly[i][1];
    const L=dx*dx+dy*dy;
    if(L>bestL){ bestL=L; best=Math.atan2(dy,dx)*180/Math.PI; }
  }
  while(best<=-90) best+=180;
  while(best>90)  best-=180;
  return best;
}
BUILDINGS.forEach(b=> b.ang = autoAng(b.poly));
OFFICES.forEach(o=> o.ang = autoAng(o.poly));

/* shared roof-texture builder (also re-run after webfonts load) */
function buildingCapTexture(b){
  const [cx,cy] = centroid(b.poly);
  const [a,bb,c,d] = bbox(b.poly);
  const bw=c-a, bh=d-bb;
  const tex = shapeTexture(b.poly, (ctx)=>{
    paintRoof(ctx, b, a, bb, bw, bh);
    if(b.id==='b45'){                            /* navy corner detail from the artwork */
      ctx.fillStyle = C.navy;
      ctx.beginPath(); ctx.moveTo(741,524); ctx.lineTo(754,522); ctx.lineTo(757,533); ctx.lineTo(744,537); ctx.closePath(); ctx.fill();
    }
    if(b.label && b.label.brand) drawBrand(ctx, b.label.brand, cx, cy, b.ang, b, bw, bh);
    else if(b.label && b.label.type==='text'){
      const lines = b.label.text.split('\n');
      ctx.save(); ctx.translate(cx,cy); ctx.rotate(b.ang*Math.PI/180);
      ctx.fillStyle = b.label.color || '#fff';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      const fs = Math.max(8, b.label.size || 13) * Math.min(1, .92*bw/ (b.label.text.length*7+8), .9*bh/(lines.length*(b.label.size||13)+6));
      dOn(ctx); ls(ctx,'1px');
      ctx.font = `${b.label.weight||700} ${fs}px Manrope`;
      lines.forEach((ln,i)=> ctx.fillText(ln, 0, (i-(lines.length-1)/2)*(fs+3)));
      ls(ctx,'0px'); dOff(ctx);
      ctx.restore();
    }
    else {
      ctx.save(); ctx.translate(cx,cy); ctx.rotate(b.ang*Math.PI/180);
      ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
      const minDim = Math.min(bw, bh);
      const cat = CATS.find(c=>c.id===b.cat);
      if(cat && minDim>=34){
        /* premium category chip behind the unit number */
        ctx.font='800 15px Manrope'; ls(ctx,'1px');
        const tw=ctx.measureText(b.num).width+22;
        dOff(ctx);
        ctx.fillStyle='rgba(18,30,46,.20)'; rr(ctx,-tw/2+2,18,tw,24,12); ctx.fill();
        ctx.fillStyle=cat.color;            rr(ctx,-tw/2,16,tw,24,12); ctx.fill();
        ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=1.6; ctx.stroke();
        dOn(ctx);
        ctx.fillStyle='#fff'; ctx.fillText(b.num, 0, 29);
        ls(ctx,'0px'); dOff(ctx);
      } else {
        dOn(ctx);
        ctx.font = `800 ${Math.max(9, Math.min(32, minDim*.5))}px Manrope`;
        ctx.fillText(b.num, 0, 0);
        dOff(ctx);
      }
      ctx.restore();
    }
  });
  tex.anisotropy = 8;
  return tex;
}

BUILDINGS.forEach(b=>{
  const [cx,cy] = centroid(b.poly);
  const capTex = buildingCapTexture(b);
  const geo = new THREE.ExtrudeGeometry(shapeFrom(b.poly), { depth:b.h, bevelEnabled:false });
  const capMat  = new THREE.MeshStandardMaterial({ map:capTex, roughness:.5, metalness:.06 });
  const sideMat = new THREE.MeshStandardMaterial({ color:richen(shade(b.color,-30),.12), roughness:.66, metalness:.04 });
  const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
  mesh.rotation.x = -Math.PI/2;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData = { type:'shop', ref:b };
  scene.add(mesh); pickables.push(mesh);

  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28),
    new THREE.LineBasicMaterial({ color:'#223a5e', transparent:true, opacity:.85 }));
  edge.rotation.x = -Math.PI/2; scene.add(edge); EDGE_LINES.push(edge);

  b._mesh = mesh; b._capMat = capMat; b._sideMat = sideMat; b._pos = [cx,cy]; b._edge = edge;
});

/* ============================================================ OFFICE BUILDINGS ============================================================ */
function officeCapTexture(o){
  return shapeTexture(o.poly, (ctx)=>{
    const [a,bb,c,d]=bbox(o.poly);
    const g=ctx.createLinearGradient(a,bb,a+(c-a)*.45,bb+(d-bb));
    g.addColorStop(0, shade(C.navy,26)); g.addColorStop(.6, C.navy); g.addColorStop(1, shade(C.navy,-24));
    ctx.fillStyle=g; ctx.fillRect(a-2,bb-2,(c-a)+4,(d-bb)+4);
    ctx.strokeStyle='rgba(255,255,255,.34)'; ctx.lineWidth=2;
    ctx.strokeRect(a+4.5, bb+4.5, (c-a)-9, (d-bb)-9);
    const [cx,cy]=centroid(o.poly);
    ctx.save(); ctx.translate(cx,cy); ctx.rotate((o.ang||0)*Math.PI/180);
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    dOn(ctx); ls(ctx,'1.5px');
    ctx.font='800 8px Manrope';  ctx.fillText(o.lines[0][0], 0, (o.lines[0][1]-cy));
    ctx.font='800 10px Manrope'; ctx.fillText(o.lines[1][0], 0, (o.lines[1][1]-cy));
    ls(ctx,'0px'); dOff(ctx);
    ctx.restore();
  });
}
OFFICES.forEach(o=>{
  const capTex = officeCapTexture(o);
  const geo = new THREE.ExtrudeGeometry(shapeFrom(o.poly), { depth:.7, bevelEnabled:false });
  const mesh = new THREE.Mesh(geo, [
    new THREE.MeshStandardMaterial({ map:capTex, roughness:.5, metalness:.06 }),
    new THREE.MeshStandardMaterial({ color:shade(C.navy,-34), roughness:.66 })]);
  mesh.rotation.x = -Math.PI/2; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData = { type:'office', ref:o };
  scene.add(mesh); pickables.push(mesh);
  o._mesh = mesh; o._pos = centroid(o.poly);
});

/* ============================================================ PARCELS & PRECINCTS (flat, dashed) ============================================================ */
function flatArea(it, h=.05){
  const [a,bb,c,d] = bbox(it.shape), w=c-a, hgt=d-bb;
  const cv = document.createElement('canvas');
  const tpu = Math.min(34, 1150/Math.max(w,hgt));
  const W = Math.max(64, Math.round(w*tpu)), H = Math.max(64, Math.round(hgt*tpu));
  cv.width=W; cv.height=H;
  const ctx = cv.getContext('2d'); const k = W/w;
  ctx.setTransform(k,0,0,k,-a*k,-bb*k);
  /* clip to the actual polygon so fills never spill outside the outline */
  ctx.save();
  ctx.beginPath();
  it.shape.forEach((p,i)=> i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
  ctx.closePath(); ctx.clip();
  ctx.fillStyle = it.fill; ctx.fillRect(a-2,bb-2,w+4,hgt+4);
  if(it.crossAt){
    const [px,py]=it.crossAt, A=26, t=9;
    ctx.fillStyle='#fff'; ctx.strokeStyle='#223a5e'; ctx.lineWidth=4; ctx.lineJoin='round';
    ctx.beginPath();
    ctx.moveTo(px-t,py-A); ctx.lineTo(px+t,py-A); ctx.lineTo(px+t,py-t); ctx.lineTo(px+A,py-t); ctx.lineTo(px+A,py+t);
    ctx.lineTo(px+t,py+t); ctx.lineTo(px+t,py+A); ctx.lineTo(px-t,py+A); ctx.lineTo(px-t,py+t); ctx.lineTo(px-A,py+t);
    ctx.lineTo(px-A,py-t); ctx.lineTo(px-t,py-t); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const fitFont = (txt, maxW, px, weight='800')=>{
    ctx.font = `${weight} ${px}px Manrope`;
    const w = ctx.measureText(txt).width;
    if(w > maxW) px = Math.max(6, px * maxW / w);
    ctx.font = `${weight} ${px}px Manrope`;
    return px;
  };
  (it.lines||[]).forEach(ln=>{
    const [txt, ly, fs, alpha] = ln;
    const cxm = it.id==='hospital' ? 1330 : (it.id==='nupay' ? 1412 : (a+c)/2);
    ctx.globalAlpha = alpha==null?1:alpha;
    ctx.fillStyle = it.id==='nupay' ? '#ffffff' : '#1f3d5c';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    fitFont(txt, w*.9, fs||15);
    dOn(ctx); ls(ctx,'2px');
    ctx.fillText(txt, cxm, ly);
    ls(ctx,'0px'); dOff(ctx);
    ctx.globalAlpha = 1;
  });
  if(it.label){
    ctx.fillStyle = it.label.color; ctx.textAlign='center'; ctx.textBaseline='middle';
    const lns = it.label.text.split('\n');
    const basePx = parseFloat(it.label.font.match(/(\d+)px/)[1]);
    dOn(ctx); ls(ctx,'3px');
    lns.forEach((t,i)=>{
      fitFont(t, w*.86, basePx);
      ctx.fillText(t, (a+c)/2, (bb+d)/2 + it.label.dy + i*(basePx+4));
    });
    ls(ctx,'0px'); dOff(ctx);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w*S, hgt*S), new THREE.MeshBasicMaterial({ map:tex, transparent:true, toneMapped:false }));
  mesh.rotation.x = -Math.PI/2;
  mesh.position.set(toWX((a+c)/2), h, toWZ((bb+d)/2));
  mesh.userData = { type: it.id==='hospital'||it.id==='nupay' ? 'precinct' : 'parcel', ref: it };
  scene.add(mesh); pickables.push(mesh);

  /* dashed border */
  const pts = shapeFrom(it.shape).getPoints(80).map(p=>new THREE.Vector3(p.x, h+.012, -p.y));
  const lg = new THREE.BufferGeometry().setFromPoints(pts);
  const dash = new THREE.Line(lg, new THREE.LineDashedMaterial({ color:'#24425f', dashSize:.26, gapSize:.2, transparent:true, opacity:.85 }));
  dash.computeLineDistances(); scene.add(dash);
  it._mesh = mesh; it._pos = centroid(it.shape);
}
PARCELS.forEach(p=>flatArea(p));
PRECINCTS.forEach(p=>flatArea(p));

/* ============================================================ STANDALONE BRAND DECALS ============================================================ */
/* each decal: canvas drawn in design space, plane sized in MAP units (matches artwork) */
const DECAL_SPEC = {
  kfc:      { w:56,  h:56, draw(ctx){                 /* design space 512x512, content 86% */
      ctx.fillStyle='#e31837'; ctx.beginPath(); ctx.arc(0,0,212,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font='800 108px Manrope'; ctx.fillText('KFC', 0, -6);
      ctx.fillStyle='#fff'; ctx.font='700 30px Manrope'; ctx.fillText('FINGER LICKIN\u2019 GOOD', 0, 74); }},
  bk:       { w:52,  h:52, draw(ctx){
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(0,0,214,0,Math.PI*2); ctx.fill();
      ctx.lineWidth=18; ctx.strokeStyle='#205097'; ctx.beginPath(); ctx.arc(0,0,204,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle='#f5a623'; ctx.beginPath(); ctx.ellipse(0,-70,140,54,0,Math.PI,0); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0,74,140,40,0,0,Math.PI); ctx.fill();
      ctx.fillStyle='#205097'; ctx.font='800 66px Manrope'; ctx.fillText('BURGER', 0, -16);
      ctx.fillText('KING', 0, 50); }},
  nandos:   { w:112, h:62, draw(ctx){
      ctx.fillStyle='#dc1f2e'; ctx.beginPath();
      ctx.moveTo(28,-88); ctx.quadraticCurveTo(56,-58,44,-34); ctx.quadraticCurveTo(64,-44,70,-64);
      ctx.quadraticCurveTo(78,-26,52,-12); ctx.quadraticCurveTo(70,-12,82,-26);
      ctx.quadraticCurveTo(70,10,36,6); ctx.quadraticCurveTo(46,18,62,22);
      ctx.quadraticCurveTo(28,34,10,4); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#dc1f2e'; ctx.font='italic 800 96px Manrope'; ctx.fillText("Nando's", 34, 26);
      ctx.fillStyle='#1f3d5c'; ctx.font='800 27px Manrope'; ctx.fillText('P E R I - P E R I   C H I C K E N', 0, 92); }},
  debonairs:{ w:118, h:70, draw(ctx){
      ctx.fillStyle='#101010'; ctx.beginPath(); ctx.roundRect(-160,-52,320,86,14); ctx.fill();
      ctx.strokeStyle='#f2b230'; ctx.lineWidth=6; ctx.stroke();
      ctx.fillStyle='#f2b230'; ctx.font='800 50px Manrope'; ctx.fillText('DEBONAIRS', 0, -6);
      ctx.fillStyle='#e31837'; ctx.beginPath(); ctx.roundRect(-56,40,112,30,7); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font='800 22px Manrope'; ctx.fillText('PIZZA', 0, 57);
      ctx.fillStyle='#101010'; ctx.font='700 26px Manrope'; ctx.fillText("It\u2019s the way you like it.", 0, 108); }},
  steers:   { w:100, h:56, draw(ctx){
      ctx.fillStyle='#101010'; ctx.beginPath(); ctx.roundRect(-170,-96,340,192,26); ctx.fill();
      ctx.fillStyle='#d6222a'; ctx.beginPath(); ctx.ellipse(0,-34,150,44,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font='italic 800 78px Manrope'; ctx.fillText('Steers', 0, -22);
      ctx.fillStyle='#f7b32b'; ctx.font='800 30px Manrope'; ctx.fillText('F L A M E   G R I L L E D', 0, 44); }},
  fishaways:{ w:96, h:54, draw(ctx){
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.roundRect(-150,-90,300,180,20); ctx.fill();
      ctx.strokeStyle='#1c6ea4'; ctx.lineWidth=10; ctx.stroke();
      ctx.fillStyle='#1c6ea4'; ctx.font='800 62px Manrope'; ctx.fillText('Fishaways', 0, -14);
      ctx.fillStyle='#f0a02e'; ctx.font='700 30px Manrope'; ctx.fillText('F I S H   &   C H I P S', 0, 48); }},
  webuycars:{ w:88, h:66, draw(ctx){
      ctx.fillStyle='#f6c544'; ctx.beginPath(); ctx.roundRect(-180,-130,360,260,30); ctx.fill();
      ctx.fillStyle='#101010'; ctx.font='800 66px Manrope'; ctx.fillText('WE BUY', 0, -44);
      ctx.font='800 66px Manrope'; ctx.fillText('CARS', 0, 30);
      ctx.strokeStyle='#101010'; ctx.lineWidth=8; ctx.beginPath(); ctx.moveTo(-120,78); ctx.lineTo(120,78); ctx.stroke();
      ctx.font='700 28px Manrope'; ctx.fillText('P O D', 0, 112); }}
};
DECALS.forEach(d=>{
  const spec = DECAL_SPEC[d.brand];
  const tpu = 6, W = Math.round(spec.w*tpu), H = Math.round(spec.h*tpu);
  const cv = document.createElement('canvas'); cv.width=W; cv.height=H;
  const ctx = cv.getContext('2d');
  const des = d.r ? 512 : (d.brand==='debonairs' ? 660 : 660);
  const desH = d.r ? 512 : (d.brand==='debonairs' ? 400 : 360);
  ctx.translate(W/2, H/2); ctx.scale(W/des, H/desH);
  ctx.textAlign='center'; ctx.textBaseline='middle';
  spec.draw(ctx);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(spec.w*S, spec.h*S), new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false }));
  m.rotation.x = -Math.PI/2; m.rotation.z = d.brand==='nandos' ? -8*Math.PI/180 : 0;
  m.position.set(toWX(d.at[0]), .09, toWZ(d.at[1]));
  m.userData = { type:'decal', ref:d };
  scene.add(m); pickables.push(m);
  d._mesh = m; d._pos = d.at;
});

/* ============================================================ ATMs ============================================================ */
const atmMat = new THREE.MeshStandardMaterial({ color:C.navy, roughness:.6 });
ATMS.forEach(([x,y])=>{
  const m = new THREE.Mesh(new THREE.BoxGeometry(10*S,.16,10*S), atmMat);
  m.position.set(toWX(x), .08, toWZ(y)); m.castShadow = true;
  m.userData = { type:'atm', ref:{ name:'ATM', cat:'Automated teller machine', desc:'Cash machine on the walkway — marked on the 2026 plan with a navy square.' } };
  scene.add(m); pickables.push(m);
  const cv=document.createElement('canvas'); cv.width=128; cv.height=64;
  const ctx=cv.getContext('2d'); ctx.fillStyle='#24425f'; ctx.font='800 34px Manrope'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('ATM',64,32);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const lab=new THREE.Mesh(new THREE.PlaneGeometry(10*S,5*S), new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false }));
  lab.rotation.x=-Math.PI/2; lab.position.set(toWX(x), .1, toWZ(y+11)); scene.add(lab);
});

/* ============================================================ ENTRANCE MARKERS ============================================================ */
const markerGroup = new THREE.Group(); scene.add(markerGroup);
function letterSprite(k){
  const cv=document.createElement('canvas'); cv.width=cv.height=128;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#3e6db4'; ctx.beginPath(); ctx.arc(64,64,56,0,Math.PI*2); ctx.fill();
  ctx.lineWidth=6; ctx.strokeStyle='#fff'; ctx.beginPath(); ctx.arc(64,64,50,0,Math.PI*2); ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font='800 68px Manrope, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(k,64,66);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, depthTest:false, depthWrite:false, toneMapped:false }));
  sp.scale.set(1.28,1.28,1);
  sp.renderOrder=20;
  return sp;
}
MARKERS.forEach(mk=>{
  const g = new THREE.Group();
  const discTexCv = document.createElement('canvas'); discTexCv.width=discTexCv.height=128;
  { const ctx=discTexCv.getContext('2d');
    ctx.fillStyle='#3e6db4'; ctx.fillRect(0,0,128,128);
    ctx.fillStyle='#fff'; ctx.font='800 74px Manrope'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(mk.k,64,68); }
  const discTex=new THREE.CanvasTexture(discTexCv); discTex.colorSpace=THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.05,40), [
    new THREE.MeshStandardMaterial({ color:C.marker, roughness:.6 }),
    new THREE.MeshStandardMaterial({ map:discTex, roughness:.6 }),
    new THREE.MeshStandardMaterial({ color:C.marker }) ]);
  disc.position.y=.028; g.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.4,.47,40), new THREE.MeshBasicMaterial({ color:C.marker, transparent:true, opacity:.5, side:THREE.DoubleSide, toneMapped:false }));
  ring.rotation.x=-Math.PI/2; ring.position.y=.06; g.add(ring);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,1.0,10), new THREE.MeshStandardMaterial({ color:C.marker, roughness:.5 }));
  pole.position.y=.5; g.add(pole);
  const sp = letterSprite(mk.k); sp.position.y=1.18; g.add(sp);
  g.position.copy(V3(mk.at[0], mk.at[1], 0));
  g.userData = { type:'marker', ref:mk, _ring:ring, _sp:sp };
  scene.add(g); pickables.push(disc, sp);
  disc.userData = g.userData; sp.userData = g.userData;
  mk._group = g; mk._pos = mk.at;
});

/* ============================================================ DIRECTORY / ZONES ============================================================ */
const ZONES = { north:'the northern anchor line', row:'the northern retail row', central:'the central court', west:'the western retail row', lone:'the precinct edge' };
function zoneOf(id){
  if(['b11','b9','b8','b2','b1','b1','b9','b8','b2','b3','b4'].includes(id)) return ZONES.north;
  if(['b12','b12a','b12b','b13','b14','b15','b1618','b19','b19b','b20','b20a','b21','b22','b22a','b23','b24','b24a','b24b','b25','b16','b17','b18'].includes(id)) return ZONES.row;
  if(['b55','b56','b21','b22','b30','b31','b31a','b34','b34a','b35'].includes(id)) return ZONES.west;
  if(['b61','b62','b63','b60','bPOD'].includes(id)) return 'the eastern walk';
  return ZONES.central;
}
const DEFAULT_DESC = b => `Store ${b.num} on the illustrated Mall at Newmarket map, part of ${zoneOf(b.id)}. The whole central strip is a single-level open-air mall — stores open directly onto the walkways and parking courts.`;

const DIRECTORY = [];
BUILDINGS.forEach(b=>DIRECTORY.push({ label:b.name, sub:(CAT[b.catId]||{label:b.cat||'Store'}).label, catId:b.catId, badge:b.num, color:b.color, kind:'store', getPos:()=>b._pos, ref:b,
  flyDist: ['b11','b2','b8','b9','b1','b26','b63'].includes(b.id) ? 13 : 9 }));
PARCELS.forEach(p=>DIRECTORY.push({ label:p.name.replace('\n',' '), sub:p.cat, catId:p.catId, badge:'•', color:'#8fa7bd', kind:'site', getPos:()=>p._pos, ref:p, flyDist:9 }));
PRECINCTS.forEach(p=>DIRECTORY.push({ label:p.name, sub:p.cat, catId:p.catId, badge:p.id==='nupay'?'F':'+', color:'#8fa7bd', kind:'precinct', getPos:()=>p._pos, ref:p, flyDist:12 }));
DECALS.forEach(d=>DIRECTORY.push({ label:d.name, sub:d.cat, catId:d.catId, badge:'★', color:'#dc1f2e', kind:'dining', getPos:()=>d._pos, ref:d, flyDist:8 }));
OFFICES.forEach(o=>DIRECTORY.push({ label:o.name, sub:o.cat, catId:o.catId, badge:'▣', color:C.navy, kind:o.catId==='food'?'dining':'office', getPos:()=>o._pos, ref:o, flyDist:7.5 }));
ATMS.forEach(a=>DIRECTORY.push({ label:'ATM', sub:'Automated teller machine', catId:'service', badge:'A', color:C.navy, kind:'service', getPos:()=>a, flyDist:6 }));
MARKERS.forEach(mk=>DIRECTORY.push({ label:mk.name, sub:`Legend marker ${mk.k}`, badge:mk.k, color:C.marker, kind:'entrance', getPos:()=>mk._pos, ref:mk, flyDist:8.5 }));

/* ============================================================ UI ============================================================ */
const card = document.getElementById('card'), tip = document.getElementById('tip');
const cardBadge=document.getElementById('cardBadge'), cardName=document.getElementById('cardName'),
      cardCat=document.getElementById('cardCat'), cardDesc=document.getElementById('cardDesc'), cardChips=document.getElementById('cardChips');
let selected = null, hovered = null, anim = null;

function descFor(entry, ref){
  if(ref && ref.desc) return ref.desc;
  if(entry.kind==='store') return DEFAULT_DESC(ref);
  if(entry.kind==='office') return 'Office building on the precinct edge, numbered exactly as on the 2026 plan (1611 / 1612 stands).';
  if(entry.kind==='service') return ref.desc;
  return '';
}
function chipsFor(entry, ref){
  const chips=[];
  if(entry.kind==='store'){ chips.push('Store ' + ref.num); chips.push(zoneOf(ref.id)); }
  else chips.push(entry.sub);
  chips.push('Tap ✕ or map to explore more');
  return chips;
}
function openCard(entry){
  const ref = entry.ref || {};
  cardBadge.textContent = entry.badge; cardBadge.style.background = entry.color;
  cardName.textContent = entry.label;
  const dotCol = (entry.catId && CAT[entry.catId]) ? CAT[entry.catId].color : entry.color;
  cardCat.innerHTML = `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${dotCol};margin-right:6px"></span>${entry.sub}`;
  cardDesc.textContent = descFor(entry, ref) || entry.sub;
  cardChips.innerHTML = '';
  chipsFor(entry, ref).forEach(c=>{ const el=document.createElement('span'); el.className='chip'; el.textContent=c; cardChips.appendChild(el); });
  card.classList.add('show');
}
let currentEntry=null;
function clearSelected(){
  if(selected?._capMat) selected._capMat.emissiveIntensity=state.night ? .16 : 0;
  selected=null;
  currentEntry=null;
  card.classList.remove('show');
  clearRoute();
  offsetCamera();
}
function closeCard(notify=true){
  if(tourOn) stopTour();
  clearSelected();
  if(notify) send('dismiss');
}
document.getElementById('cardClose').onclick=()=>closeCard();

function moveTo(target,offset,duration){
  introFinished=true;
  controls.autoRotate=false;
  spinBtn.classList.remove('on');
  spinBtn.setAttribute('aria-pressed','false');
  anim={p0:camera.position.clone(),p1:target.clone().add(offset),t0:controls.target.clone(),
    t1:target,start:performance.now(),dur:RM?1:duration};
  invalidate();
}
function flyTo(getPos, dist, dur=.85){
  tip.style.opacity='0';
  const [x,y]=getPos();
  const dir=camera.position.clone().sub(controls.target).normalize();
  dir.y=Math.max(.7,dir.y);
  moveTo(V3(x,y,.32),dir.setLength(dist*Math.max(1,Math.min(1.6,.88/camera.aspect))),dur*1000);
}
function select(entry, source='user'){
  if (!entry) return;
  if(source!=='tour' && tourOn) stopTour();
  clearSelected();
  clearVisitPins();
  currentEntry=entry;
  selected=entry.ref||null;
  if(selected?._capMat) {
    selected._capMat.emissive.set(selected.color);
    selected._capMat.emissiveIntensity=.36;
  }
  if(source!=='tour'){
    openCard(entry);
    routeRow.style.display=entry.kind==='store'?'flex':'none';
    routeSel.value='';
  }
  offsetCamera();
  flyTo(entry.getPos, entry.flyDist||7);
  if(source==='user') send('selection',{entry:mapEntry(entry)});
}

/* ---------- search ---------- */
const searchEl = document.getElementById('search'), resultsEl = document.getElementById('results');
let resItems = [], resIdx = -1;
function renderResults(q){
  q = q.trim().toLowerCase();
  if(!q){ resultsEl.style.display='none'; return; }
  resItems = DIRECTORY.filter(e=>(e.label+' '+e.sub+' '+e.badge).toLowerCase().includes(q)).slice(0,8);
  resIdx = -1;
  resultsEl.innerHTML = '';
  if(!resItems.length){ resultsEl.innerHTML = '<div class="res" style="opacity:.6">No match on this map</div>'; resultsEl.style.display='block'; return; }
  resItems.forEach((e,i)=>{
    const el=document.createElement('div'); el.className='res';
    el.innerHTML = `<span class="n" style="background:${e.color}">${e.badge}</span><span><b>${e.label}</b>&nbsp;&nbsp;<span style="opacity:.55;font-weight:500">${e.sub}</span></span>`;
    el.onclick = ()=>{ select(e); resultsEl.style.display='none'; searchEl.value=''; searchEl.blur(); };
    resultsEl.appendChild(el);
  });
  resultsEl.style.display='block';
}
addEventListener('keydown', ev=>{
  if(ev.key==='Escape'){
    resultsEl.style.display='none';
  }
});
searchEl.addEventListener('input', ()=>renderResults(searchEl.value));
searchEl.addEventListener('keydown', ev=>{
  if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ ev.preventDefault(); resIdx=Math.max(0,Math.min(resItems.length-1,resIdx+(ev.key==='ArrowDown'?1:-1)));
    [...resultsEl.children].forEach((c,i)=>c.classList.toggle('active', i===resIdx)); }
  else if(ev.key==='Enter' && resItems.length){ select(resItems[Math.max(0,resIdx)]); resultsEl.style.display='none'; searchEl.value=''; searchEl.blur(); }
  else if(ev.key==='Escape'){ resultsEl.style.display='none'; searchEl.blur(); }
});
document.addEventListener('pointerdown', ev=>{ if(!ev.target.closest('.searchwrap')) resultsEl.style.display='none'; });

/* ---------- legend: entrances ⇄ categories ---------- */
const legendEl = document.getElementById('legendItems');
let legendMode = 'ent', catHighlight = null;
function highlightCategory(id){
  catHighlight = (catHighlight===id) ? null : id;
  const dimAll = m=>{ m.transparent=true; m.opacity=.13; m.depthWrite=false; };
  const undim  = m=>{ m.transparent=false; m.opacity=1; m.depthWrite=true; };
  BUILDINGS.forEach(b=>{
    const on = !catHighlight || b.catId===catHighlight;
    (on?undim:dimAll)(b._capMat); (on?undim:dimAll)(b._sideMat);
    b._edge.material.opacity = on? .85 : .12;
    if(catHighlight && on){ b._capMat.emissive.set(b.color); b._capMat.emissiveIntensity=.13; }
    else if(selected!==b){ b._capMat.emissiveIntensity=0; }
  });
  OFFICES.forEach(o=>{
    const on = !catHighlight || o.catId===catHighlight;
    o._mesh.material.forEach(m=> (on?undim:dimAll)(m));
  });
  document.getElementById('categories').value=catHighlight||'';
  renderLegend();
  invalidate();
}
function renderLegend(){
  legendEl.innerHTML='';
  if(legendMode==='ent'){
    MARKERS.forEach(mk=>{
      const el=document.createElement('button'); el.className='lg';
      el.innerHTML = `<span class="c">${mk.k}</span><span>${mk.name}</span>`;
      el.onclick = ()=>{ const entry = DIRECTORY.find(e=>e.ref===mk); select(entry); };
      legendEl.appendChild(el);
    });
  } else {
    CATS.forEach(cat=>{
      const n = DIRECTORY.filter(e=>e.catId===cat.id).length;
      const el=document.createElement('button'); el.className='lg'+(catHighlight===cat.id?' on':'');
      el.innerHTML = `<span class="c" style="background:${cat.color}">${n}</span><span>${cat.label}</span>`;
      el.dataset.cat=cat.id;
      el.setAttribute('aria-pressed',String(catHighlight===cat.id));
      el.onclick = ()=>highlightCategory(cat.id);
      legendEl.appendChild(el);
    });
  }
}
document.querySelectorAll('.lseg button').forEach(btn=>{
  btn.onclick = ()=>{
    document.querySelectorAll('.lseg button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    legendMode = btn.dataset.lm;
    if(legendMode==='ent' && catHighlight) highlightCategory(catHighlight);
    renderLegend();
  };
});
renderLegend();

/* stats strip */
document.getElementById('statGLA').textContent = GLA.replace(' m²','') + ' m² GLA';
document.getElementById('statStores').textContent = '52 places · 2026 plan';
document.getElementById('statHours').textContent = 'Mon–Fri 9–6 · Sat 9–5 · Sun 9–3';

/* ---------- view buttons / orbit toggle ---------- */
const spinBtn=document.getElementById('spinBtn');
function showOverview(top=false){
  // Changing the camera preserves the current stop, route or itinerary.
  if (refitRoute) refitRoute(top);
  else {
    const offset=top ? new THREE.Vector3(0,1,.01) : new THREE.Vector3(.26,.97,.88);
    const target=currentEntry ? V3(...currentEntry.getPos(),.32) : V3(750,520,0);
    const distance=currentEntry ? (currentEntry.flyDist||7)*Math.max(1,Math.min(1.6,.88/camera.aspect)) : overviewDistance();
    moveTo(target,offset.setLength(distance),800);
  }
  document.querySelectorAll('#viewSeg button').forEach(btn=>{
    const on=(btn.dataset.view==='top')===top;
    btn.classList.toggle('active',on);
    btn.setAttribute('aria-pressed',String(on));
  });
}
document.querySelectorAll('#viewSeg button').forEach(btn=>btn.onclick=()=>showOverview(btn.dataset.view==='top'));
spinBtn.onclick=()=>{
  controls.autoRotate=!controls.autoRotate;
  spinBtn.classList.toggle('on',controls.autoRotate);
  spinBtn.setAttribute('aria-pressed',String(controls.autoRotate));
  invalidate();
};
controls.addEventListener('start',()=>{
  userTouched=true;
  introFinished=true;
  anim=null;
  if (controls.autoRotate) spinBtn.click();
});

/* ---------- guided tour ---------- */
const TOUR = [
  { id:'b11', t:'Checkers Hyper (11)', d:'The flagship anchor — the biggest supermarket in the mall, right at the Ascot Road entrance (C).' },
  { id:'b9', t:'Dis-Chem Pharmacy (09)', d:'The mall pharmacy, between Checkers Hyper and Food Lover\u2019s Market.' },
  { id:'b8', t:"Food Lover's Market (08)", d:'Fresh-produce theatre at the northern tip, with stores 05–07 tucked under its skirt.' },
  { id:'b2', t:'Builders Warehouse (02)', d:'The DIY giant occupies the largest roofprint on the map, fronting Ring Road West.' },
  { id:'b1', t:'Virgin Active (01)', d:'The health club sits east of Builders — entrance D drops you at its door.' },
  { id:'b26', t:'Goldrush Bingo (26)', d:'The heart of the mall — the big dark hall of Court 1 on the 2026 plan.' },
  { id:'b63', t:'Woolworths (63)', d:'Food, fashion and home — the flagship of the south-eastern court on the 2026 plan.' },
  { id:'b25', t:'Outdoor Warehouse (25)', d:'On the western row with stores 55–57, reached from the Heidelberg Road entrance (B).' },
  { id:'b62', t:'Pick n Pay Clothing (62)', d:'Value fashion on the eastern walk — Mr Price Clothing (61) right beside it.' },
  { id:'nandos', t:'Nando’s', d:'Peri-peri chicken in the 1612 office precinct, inside the eastern ring road.' },
  { id:'nupay', t:'Nupay (F)', d:'A division of Altron occupying the eastern tip of the precinct.' },
  { id:'townsquare', t:'Town Square at Newmarket', d:'The precinct\u2019s newest addition — a 34 500 m² lifestyle centre with 60+ shops, trading since May 2024.' },
  { id:'hospital', t:'Netcare Hospital site', d:'Netcare Alberton Hospital — taking shape next to entrance D along Ring Road East.' },
  { id:'A', t:'Main entrance (A)', d:'Main entrance via Voortrekker Road — where most visits begin.' }
];
const tourBtn=document.getElementById('tourBtn'), tourCard=document.getElementById('tourCard'),
      tourT=document.getElementById('tourT'), tourD=document.getElementById('tourD');
let tourIdx=-1, tourTimer=null, tourOn=false;
function tourStep(step=1){
  clearTimeout(tourTimer);
  if(!tourOn) return;
  tourIdx=Math.max(0,tourIdx+step);
  if(tourIdx>=TOUR.length){ stopTour(); select(currentEntry); return; }
  const st=TOUR[tourIdx];
  const entry=DIRECTORY.find(e=>e.ref?.id===st.id || e.ref?.k===st.id);
  if(!entry) return tourStep();
  tourCard.classList.add('show');
  tourT.textContent=(tourIdx+1)+' / '+TOUR.length+' · '+st.t;
  tourD.textContent=st.d;
  tProg.innerHTML=TOUR.map((_,i)=>'<i class="'+(i===tourIdx?'on':'')+'"></i>').join('');
  select(entry,'tour');
  if(!RM) tourTimer=setTimeout(()=>tourStep(),5500);
}
function stopTour(){
  clearTimeout(tourTimer);
  tourOn=false;
  tourIdx=-1;
  tourCard.classList.remove('show');
  tourBtn.textContent='Tour';
  tourBtn.setAttribute('aria-pressed','false');
  offsetCamera();
}
tourBtn.onclick=()=>{
  if(tourOn){ stopTour(); select(currentEntry); return; }
  tourOn=true;
  tourIdx=-1;
  tourBtn.textContent='Stop';
  tourBtn.setAttribute('aria-pressed','true');
  tourStep();
};
const tProg=document.getElementById('tProg');
document.getElementById('tPrev').onclick=()=>tourStep(-1);
document.getElementById('tNext').onclick=()=>tourStep();

/* ---------- picking ---------- */
const raycaster = new THREE.Raycaster(), mouse = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', ev=>{ downAt=[ev.clientX,ev.clientY]; });
renderer.domElement.addEventListener('pointerup', ev=>{
  if(!downAt) return;
  const moved = Math.hypot(ev.clientX-downAt[0], ev.clientY-downAt[1]);
  downAt=null;
  if(moved>6) return;                       // it was a drag
  const hit = castAt(ev);
  if(hit){ const e=entryOf(hit); if(e) select(e); }
  else if (currentEntry) closeCard();
});
function castAt(ev){
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((ev.clientX-r.left)/r.width)*2-1, -((ev.clientY-r.top)/r.height)*2+1);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  return hits.find(hit=>hit.object.isSprite)?.object ?? hits[0]?.object ?? null;
}
function entryOf(obj){
  const u=obj.userData;
  if(u.type==='shop') return DIRECTORY.find(e=>e.ref===u.ref);
  if(u.type==='marker') return DIRECTORY.find(e=>e.ref===u.ref);
  if(u.type==='parcel'||u.type==='precinct') return DIRECTORY.find(e=>e.ref===u.ref);
  if(u.type==='decal') return DIRECTORY.find(e=>e.ref===u.ref);
  if(u.type==='office') return DIRECTORY.find(e=>e.ref===u.ref);
  if(u.type==='atm') return DIRECTORY.find(e=>e.label==='ATM');
  return null;
}
renderer.domElement.addEventListener('pointermove', ev=>{
  const hit = castAt(ev);
  /* restore previous hover state */
  if(hovered){
    if(hovered._capMat && hovered !== (selected||{})) hovered._capMat.emissiveIntensity = (selected===hovered)? .18 : 0;
    hovered = null;
  }
  if(hit){
    const u = hit.userData;
    if(u.type==='shop') hovered = u.ref;
    else if(u.ref) hovered = u.ref;
    const e = entryOf(hit);
    renderer.domElement.style.cursor = e ? 'pointer' : 'grab';
    if(e){
      tip.style.opacity = 1;
      tip.innerHTML = `<b>${e.badge}</b> ${e.label}<span class="sub">${e.sub}</span>`;
      tip.style.left = ev.clientX+'px'; tip.style.top = ev.clientY+'px';
    } else tip.style.opacity = 0;
  } else { renderer.domElement.style.cursor='grab'; tip.style.opacity=0; }
});

/* ---------- resize / loop ---------- */
let userTouched=false, frame=0, visible=true, started=false;
const clock=new THREE.Clock();
function invalidate(){
  if(started && visible && !document.hidden && !frame) frame=requestAnimationFrame(tick);
}
function overviewDistance(){
  // Leave room for both outer entrances in the narrow embedded viewer.
  return Math.min(92,Math.max(embedded ? 30 : 27,33/camera.aspect));
}
function offsetCamera(){
  const w=stage.clientWidth,h=stage.clientHeight;
  if (!w || !h) return;
  const overlay=tourCard.classList.contains('show') ? tourCard : card.classList.contains('show') ? card : null;
  const shift=overlay && (embedded || w<760) ? Math.min(overlay.offsetHeight*.4,h*.18) : 0;
  camera.setViewOffset(w,h,0,shift,w,h);
  invalidate();
}
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w || !h) return;
  camera.aspect=w/h;
  renderer.setSize(w,h);
  offsetCamera();
  if(!userTouched && !anim && !currentEntry && !visitPins.length){
    camera.position.set(.26,.97,.88).setLength(overviewDistance());
  }
  if (refitRoute && !userTouched) refitRoute();
}
addEventListener('resize',resize);
controls.addEventListener('change',invalidate);
document.addEventListener('visibilitychange',invalidate);
document.addEventListener('click',invalidate);
renderer.domElement.addEventListener('pointermove',invalidate);
if('IntersectionObserver' in window) new IntersectionObserver(([e])=>{
  visible=e.isIntersecting;
  if(visible) invalidate();
}).observe(stage);

function tick(){
  frame=0;
  if (document.hidden || !visible) return;
  const dt=Math.min(clock.getDelta(),.08), t=RM?0:clock.elapsedTime;
  if(anim){
    const k = RM?1:Math.min(1, (performance.now()-anim.start)/anim.dur), e = easeIO(k);
    camera.position.lerpVectors(anim.p0, anim.p1, e);
    controls.target.lerpVectors(anim.t0, anim.t1, e);
    if(k>=1) anim=null;
  }
  controls.update(dt);
  ENH_TICKS.forEach(f=>f(RM?0:dt,t));
  /* markers: bob + pulse */
  MARKERS.forEach((mk,i)=>{
    if(!mk._group) return;
    mk._group.children.forEach(ch=>{ if(ch.isSprite) ch.position.y = 1.18 + Math.sin(t*2+i)*.07; });
    const active = selected && selected===mk;
    const s = 1 + (active? Math.abs(Math.sin(t*3))*.45 : Math.abs(Math.sin(t*1.6+i))*.12);
    mk._group.userData._ring.scale.setScalar(s);
    mk._group.userData._ring.material.opacity = active? .8 : .4;
  });
  /* hover / selected building glow */
  BUILDINGS.forEach(b=>{
    if(!b._mesh) return;
    const tgt = (b===hovered || b===selected) ? 1.09 : 1;
    b._mesh.scale.z = RM?tgt:lerpN(b._mesh.scale.z,tgt,.18);
    b._edge.scale.z=b._mesh.scale.z;
  });
  renderer.render(scene,camera);
  if(visitPins.length) positionVisitPins();
  if(anim || !RM || controls.autoRotate) invalidate();
}

// Make the local fonts available before drawing labels. Repaint only the
// caps that use the display fonts and release the first set of textures.
async function boot(){
  await Promise.allSettled(['800 30px Manrope','700 30px "Open Sans"','900 30px "Playfair Display"','italic 900 30px Fraunces']
    .map(font=>document.fonts.load(font)));
  for(const b of BUILDINGS) {
    b._capMat.map.dispose();
    b._capMat.map=buildingCapTexture(b);
  }
  for(const o of OFFICES) {
    o._mesh.material[0].map.dispose();
    o._mesh.material[0].map=officeCapTexture(o);
  }
  resize();
  if(options.get('theme')==='dark') tbNight.click();
  started=true;
  for (const f of BOOT_HOOKS) f();
  invalidate();
  document.getElementById('loader').classList.add('hide');
  setTimeout(()=>document.getElementById('hint').style.opacity=0,7000);
  send('ready',{entries:DIRECTORY.map(mapEntry)});
}

/* ============================================================ ENHANCEMENTS · WORLD ============================================================ */
const state = { night:false, traffic:!RM, trees:false };

/* ---------- glow sprite texture ---------- */
function glowTexture(color){
  const cv=document.createElement('canvas'); cv.width=cv.height=64;
  const ctx=cv.getContext('2d');
  const g=ctx.createRadialGradient(32,32,2,32,32,30);
  g.addColorStop(0,'rgba(255,255,255,.95)');
  g.addColorStop(.35,color);
  g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t;
}

/* ---------- walkway network (from the 2026 plan data) ---------- */
const WN = WALK_NODES;
const WE = WALK_EDGES;
const walkMat = new THREE.LineDashedMaterial({ color:0x4a6076, dashSize:.22, gapSize:.3, transparent:true, opacity:.45, toneMapped:false });
WE.forEach(([a,b])=>{
  const A=WN[a], B=WN[b];
  const g=new THREE.BufferGeometry().setFromPoints([V3(A[0],A[1],.075), V3(B[0],B[1],.075)]);
  const l=new THREE.Line(g, walkMat); l.computeLineDistances(); scene.add(l);
});

/* ---------- routing overlay ---------- */
let routeObjs=[], routeDots=[], routeCurve=null, routeRing=null;
const routeDotTex = glowTexture('#ffd85e');
function clearRoute(){
  refitRoute=null;
  for(const o of routeObjs){
    scene.remove(o);
    if(!o.isSprite) o.geometry.dispose();
    o.material.dispose();
  }
  routeObjs=[]; routeDots=[]; routeCurve=null; routeRing=null;
  const ri=document.getElementById('routeInfo'); if(ri) ri.textContent='';
}
function drawRoute(pts,minutes){
  clearRoute();
  if(pts.length<2) return;
  const wp=pts.map(p=>V3(p[0],p[1],.13));
  routeCurve=new THREE.CatmullRomCurve3(wp,false,'catmullrom',.3);
  // WebGL line widths are fixed to one pixel on many phones. Layer two
  // thin tubes so the route stays legible above both dark and pale roofs.
  for (const [width,color] of [[.092,0xffffff],[.061,0x105bb6]]) {
    const tube=new THREE.Mesh(new THREE.TubeGeometry(routeCurve,140,width,6,false),
      new THREE.MeshBasicMaterial({color,transparent:true,toneMapped:false}));
    scene.add(tube);
    routeObjs.push(tube);
  }
  const end=wp[wp.length-1];
  routeRing=new THREE.Mesh(new THREE.RingGeometry(.4,.52,40),
    new THREE.MeshBasicMaterial({ color:0xffb02e, transparent:true, opacity:.9, side:THREE.DoubleSide, toneMapped:false }));
  routeRing.rotation.x=-Math.PI/2; routeRing.position.set(end.x,.14,end.z);
  scene.add(routeRing); routeObjs.push(routeRing);
  for(let i=0;i<3;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:routeDotTex, transparent:true, depthWrite:false, toneMapped:false }));
    sp.scale.set(.55,.55,1); scene.add(sp); routeObjs.push(sp); routeDots.push({ sp, t:i/3 });
  }
  if(minutes) document.getElementById('routeInfo').textContent='~'+minutes+' min';
  for (const obj of routeObjs){
    obj.renderOrder=12+routeObjs.indexOf(obj);
    obj.material.depthTest=false;
    obj.material.depthWrite=false;
  }
}
ENH_TICKS.push((dt,t)=>{
  if(routeCurve && routeDots.length){
    routeDots.forEach(d=>{
      d.t=(d.t+dt*.22)%1;
      const p=routeCurve.getPointAt(d.t);
      d.sp.position.set(p.x, .2+Math.sin(t*4+d.t*9)*.05, p.z);
    });
    if(routeRing){ const s=1+Math.abs(Math.sin(t*2.6))*.35; routeRing.scale.setScalar(s); }
  }
});

/* ---------- landscaping ---------- */
const treeGroup=new THREE.Group(); treeGroup.visible=false; scene.add(treeGroup);
const TREE_LEAF=[0x2e7d43,0x388e4d,0x43a357,0x357a4a];
/* TREE_ZONES now comes from part2 (traced from the 2026 plan) */
function nearRoad(px,py,minD){
  return ROADS.some(r=>r.pts.some(pt=>{
    const dx=pt[0]-px, dy=pt[1]-py; return dx*dx+dy*dy < minD*minD;
  }));
}
function insideAnyBuilding(px,py){
  return BUILDINGS.some(b=>pip([px,py],b.poly)) ||
         PARCELS.concat(PRECINCTS).some(p=>pip([px,py],p.shape));
}
TREE_ZONES.forEach(zone=>{
  const zxs=zone.map(q=>q[0]), zys=zone.map(q=>q[1]);
  const zx0=Math.min(...zxs), zx1=Math.max(...zxs), zy0=Math.min(...zys), zy1=Math.max(...zys);
  const zA=Math.abs((zx1-zx0)*(zy1-zy0))||1;
  const nT=Math.max(6, Math.min(26, Math.round(zA/2400)));
  for(let i=0;i<nT*3;i++){
    const u=Math.random(), v=Math.random();
    const px=zx0+(zx1-zx0)*u, py=zy0+(zy1-zy0)*v;
    if(!pip([px,py],zone)) continue;
    if(nearRoad(px,py,26) || insideAnyBuilding(px,py)) continue;
    const sc=.8+Math.random()*.55;
    const tr=new THREE.Group();
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.05*sc,.07*sc,.5*sc,7),
      new THREE.MeshStandardMaterial({ color:0x7a5230, roughness:.9 }));
    trunk.position.y=.25*sc; tr.add(trunk);
    let yy=.55*sc;
    [.3,.24,.17].forEach((r,li)=>{
      const leaf=new THREE.Mesh(new THREE.SphereGeometry(r*sc,9,8),
        new THREE.MeshStandardMaterial({ color:TREE_LEAF[(li+Math.floor(Math.random()*2))%4], roughness:.85, flatShading:true }));
      leaf.position.y=yy; leaf.scale.y=.8; tr.add(leaf); yy+=.34*sc;
    });
    tr.position.set(toWX(px), 0, toWZ(py));
    tr.rotation.y=Math.random()*Math.PI*2;
    tr.userData.phase=Math.random()*10;
    tr.children.forEach(ch=>ch.castShadow=true);
    treeGroup.add(tr);
  }
});
ENH_TICKS.push((dt,t)=>{
  if(!treeGroup.visible) return;
  treeGroup.children.forEach(tr=>{ tr.rotation.z=Math.sin(t*.9+tr.userData.phase)*.015; });
});

/* ---------- street lamps (night) ---------- */
const lampGroup=new THREE.Group(); lampGroup.visible=false; scene.add(lampGroup);
const lampGlowTex=glowTexture('rgba(255,196,110,.85)');
ROAD_CURVES.forEach(({curve,w})=>{
  const lenPx=curve.getLength()/S;
  const n=Math.max(2, Math.round(lenPx/105));
  for(let i=1;i<=n;i++){
    const t=i/(n+1), p=curve.getPointAt(t), tg=curve.getTangentAt(t);
    const side=(i%2? 1:-1)*(w*S*.5+.24);
    const g=new THREE.Group();
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.028,.04,.8,7),
      new THREE.MeshBasicMaterial({ color:0x2a3648, toneMapped:false }));
    pole.position.y=.4; g.add(pole);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),
      new THREE.MeshBasicMaterial({ color:0xffd9a0, toneMapped:false }));
    head.position.y=.82; g.add(head);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({ map:lampGlowTex, transparent:true, opacity:.72, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false }));
    glow.scale.set(1.18,1.18,1); glow.position.y=.84; g.add(glow);
    g.position.set(p.x+(-tg.z)*side, .07, p.z+(tg.x)*side);
    lampGroup.add(g);
  }
});

/* ---------- traffic ---------- */
const carGroup=new THREE.Group(); carGroup.visible=state.traffic; scene.add(carGroup);
const CAR_COLORS=[0xc0392b,0x2980b9,0xf1c40f,0xecf0f1,0x27ae60,0x95a5a6,0xe67e22,0x8e44ad,0x16a085];
const headGlowTex=glowTexture('rgba(255,238,190,.9)');
const tailGlowTex=glowTexture('rgba(255,90,60,.9)');
const cars=[];
{
  ROAD_CURVES.forEach(({curve,w},ri)=>{
    const len=curve.getLength();
    const n=Math.min(5, Math.max(1, Math.round(len/6)));
    for(let k=0;k<n;k++){
      const car=new THREE.Group();
      const col=CAR_COLORS[(ri*7+k)%CAR_COLORS.length];
      const body=new THREE.Mesh(new THREE.BoxGeometry(.5,.15,.26),
        new THREE.MeshStandardMaterial({ color:col, roughness:.4, metalness:.3 }));
      body.position.y=.1; body.castShadow=false; car.add(body);
      const cab=new THREE.Mesh(new THREE.BoxGeometry(.24,.12,.2),
        new THREE.MeshStandardMaterial({ color:0x18293c, roughness:.2, metalness:.5 }));
      cab.position.set(-.04,.21,0); car.add(cab);
      const lights=[];
      [[.27,.09],[.27,-.09]].forEach(([fx,fz])=>{
        const s=new THREE.Sprite(new THREE.SpriteMaterial({ map:headGlowTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false }));
        s.scale.set(.4,.4,1); s.position.set(fx,.13,fz); s.visible=false; car.add(s); lights.push(s);
      });
      [[-.27,.09],[-.27,-.09]].forEach(([fx,fz])=>{
        const s=new THREE.Sprite(new THREE.SpriteMaterial({ map:tailGlowTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false }));
        s.scale.set(.22,.22,1); s.position.set(fx,.13,fz); s.visible=false; car.add(s); lights.push(s);
      });
      car.userData.lights=lights;
      car.userData.drive={ curve, t:k/n+Math.random()*.05, dir:k%2? 1:-1, speed:.5+Math.random()*.45, len, lane:w*S*.5-.15 };
      carGroup.add(car); cars.push(car);
    }
  });
}
ENH_TICKS.push(dt=>{
  if(!state.traffic) return;
  cars.forEach(car=>{
    const d=car.userData.drive;
    d.t+=d.dir*d.speed*dt/d.len;
    let tt=d.t%1; if(tt<0) tt+=1;
    const p=d.curve.getPointAt(tt), tg=d.curve.getTangentAt(tt);
    const dx=tg.x*d.dir, dz=tg.z*d.dir;                 /* travel direction */
    car.position.set(p.x+dz*d.lane, .0, p.z-dx*d.lane);  /* drive on the left (SA) */
    car.rotation.y=Math.atan2(-dz,dx);
  });
});

/* ---------- night mode ---------- */
let NIGHT_TINTS=[];
function collectNightTints(){
  NIGHT_TINTS=[];
  scene.traverse(o=>{
    if(o.isMesh && o.material && !Array.isArray(o.material) &&
       o.material.isMeshBasicMaterial && o.material.map && o.material.toneMapped===false &&
       o.userData.type!=='marker' && o.userData.type!=='roadname'){
      NIGHT_TINTS.push(o.material);
    }
  });
}
function setNight(on){
  state.night=on;
  document.body.classList.toggle('night',on);
  sun.intensity=on? .22:1.15; sun.color.set(on? 0x9db4ff:0xffffff);
  hemi.intensity=on? .4:1.35; hemi.color.set(on? 0x35507e:0xffffff); hemi.groundColor.set(on? 0x0c1220:0xdfe6ee);
  fill.intensity=on? .18:.55;
  BOARD_TOP_MAT.color.set(on? 0x2a3541:0xfdfdfc);
  BOARD_SIDE_MAT.color.set(on? 0x18222e:0xe4e9f0);
  BUILDINGS.forEach(b=>{
    b._capMat.emissive.set(b.color); b._capMat.emissiveIntensity=on? .16:0;
    b._sideMat.emissive.set(shade(b.color,-45)); b._sideMat.emissiveIntensity=on? .14:0;
  });
  OFFICES.forEach(o=>{
    const [c,s]=o._mesh.material;
    c.emissive.set(0x9db4ff); c.emissiveIntensity=on? .12:0;
    s.emissive.set(0x54679a); s.emissiveIntensity=on? .12:0;
  });
  EDGE_LINES.forEach(l=> l.material.color.set(on? 0x7aa7e6:0x223a5e));
  NIGHT_TINTS.forEach(m=> m.color.set(on? 0x4c5a74:0xffffff));
  ROADNAME_MATS.forEach(m=> m.color.set(on? 0x8fa8cc:0xffffff));
  parkMat.color.set(on? 0x9db4d8:0x42536b); parkMat.opacity=on? .85:.75;
  GROUND_MATS.forEach((m,i)=>{ if(i%3===0 && m.color) m.color.set(on? GROUND_MATS[i+2]:GROUND_MATS[i+1]); });
  roadMat.color.set(on? 0x3a4458:0x2d2d2d);
  arrowMat.color.set(on? 0x9db4d8:0x2d2d2d);
  walkMat.color.set(on? 0x6b83b8:0x4a6076); walkMat.opacity=on? .6:.45;
  lampGroup.visible=on;
  carGroup.children.forEach(c=> c.userData.lights.forEach(s=> s.visible=on));
  document.getElementById('tbNight').classList.toggle('on',on);
}

/* ---------- compass ---------- */
const compassNeedle=document.getElementById('compassNeedle');
ENH_TICKS.push(()=>{
  const deg=THREE.MathUtils.radToDeg(controls.getAzimuthalAngle());
  compassNeedle.setAttribute('transform',`rotate(${deg.toFixed(1)} 23 23)`);
});

/* ============================================================ ENHANCEMENTS · UI ============================================================ */
const tbNight=document.getElementById('tbNight'), tbTraffic=document.getElementById('tbTraffic'),
      tbTrees=document.getElementById('tbTrees'), tbPhoto=document.getElementById('tbPhoto'),
      tbFull=document.getElementById('tbFull'), dirBtn=document.getElementById('dirBtn'),
      drawer=document.getElementById('drawer'), dList=document.getElementById('dList'),
      dFilters=document.getElementById('dFilters'), dCount=document.getElementById('dCount'), routeRow=document.getElementById('routeRow'),
      routeSel=document.getElementById('routeSel');

let toastTimer=null;
function toast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'), 2400);
}

/* ---------- toolbar ---------- */
tbNight.onclick=()=>{ collectNightTints(); setNight(!state.night); };
tbTraffic.onclick=()=>{
  state.traffic=!state.traffic; carGroup.visible=state.traffic;
  tbTraffic.classList.toggle('on', state.traffic);
  toast(state.traffic? 'Traffic flowing 🚗':'Traffic hidden');
};
tbTrees.onclick=()=>{
  state.trees=!state.trees; treeGroup.visible=state.trees;
  tbTrees.classList.toggle('on', state.trees);
  toast(state.trees? 'Landscaping planted 🌳':'Landscaping hidden');
};
tbPhoto.onclick=()=>{
  renderer.render(scene, camera);
  const src=renderer.domElement;
  const c=document.createElement('canvas'); c.width=src.width; c.height=src.height;
  const ctx=c.getContext('2d');
  ctx.fillStyle = state.night? '#0d1420' : '#eef2f8';
  ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(src,0,0);
  const a=document.createElement('a');
  a.download='mall-at-newmarket.png';
  a.href=c.toDataURL('image/png');
  a.click();
  toast('Photo saved 📸');
};
tbFull.onclick=()=>{
  if(embedded) return send('expand');
  if(document.fullscreenElement) document.exitFullscreen();
  else if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>toast('Full screen unavailable'));
  else toast('Full screen unavailable');
};

/* ---------- directory drawer ---------- */
const ANCHOR_IDS=new Set(['b11','b2','b8','b9','b1','b26','b63']);
function kindOf(e){
  if(e.kind==='store') return ANCHOR_IDS.has(e.ref.id)? 'anchor':'store';
  if(e.kind==='dining') return e.catId==='food' ? 'dining' : 'service';
  if(e.kind==='site'||e.kind==='precinct'||e.kind==='office') return 'development';
  return e.kind;                                   /* entrance / service */
}
const FILTERS=[['all','All'],['anchor','Anchors'],['store','Stores'],['dining','Dining'],['entrance','Entrances'],['development','Development'],['service','Services']];
let curFilter='all';
const GROUP_LABEL={anchor:'Anchors', dining:'Dining & cafés', store:'Stores', entrance:'Entrances & landmarks', development:'Development & offices', service:'Services'};
function dItemEl(e){
  const el=document.createElement('button'); el.className='dItem';
  el.innerHTML=`<span class="n" style="background:${e.color}">${e.badge}</span>
    <span><div class="nm">${e.label}</div><div class="sb">${e.sub}</div></span>`;
  el.onclick=()=>{ select(e); toggleDrawer(false); };
  return el;
}
function renderDrawer(){
  dList.innerHTML='';
  const items=DIRECTORY.filter(e=> curFilter==='all' || kindOf(e)===curFilter);
  dCount.textContent=items.length+(items.length===1?' place':' places');
  if(curFilter==='all'){
    Object.keys(GROUP_LABEL).forEach(k=>{
      const list=items.filter(e=>kindOf(e)===k);
      if(!list.length) return;
      const sec=document.createElement('div'); sec.className='dSec'; sec.textContent=GROUP_LABEL[k];
      dList.appendChild(sec);
      list.forEach(e=>dList.appendChild(dItemEl(e)));
    });
  } else items.forEach(e=>dList.appendChild(dItemEl(e)));
}
FILTERS.forEach(([k,label])=>{
  const b=document.createElement('button'); b.className='dchip'+(k==='all'?' on':''); b.textContent=label;
  b.setAttribute('aria-pressed',String(k===curFilter));
  b.onclick=()=>{
    curFilter=k;
    for(const option of dFilters.children){
      option.classList.toggle('on',option===b);
      option.setAttribute('aria-pressed',String(option===b));
    }
    renderDrawer();
    dList.scrollTop=0;
  };
  document.getElementById('dFilters').appendChild(b);
});
renderDrawer();
const drawerClose=document.getElementById('dClose');
function toggleDrawer(open){
  drawer.classList.toggle('open',open);
  dirBtn.setAttribute('aria-expanded',String(open));
  (open ? drawerClose : dirBtn).focus({preventScroll:true});
}
dirBtn.onclick=()=>toggleDrawer(!drawer.classList.contains('open'));
drawerClose.onclick=()=>toggleDrawer(false);

function previewRoute(gate,route) {
  routeSel.value=gate;
  clearRoute();
  if(!gate || !currentEntry) return;
  const path=route || gateRoute(gate,currentEntry.getPos());
  if (!path) return;
  drawRoute(path.points, path.minutes);
  fitPath(path.points);
}
routeSel.onchange=()=>{
  if (!currentEntry) return;
  previewRoute(routeSel.value);
  if(!routeSel.value) flyTo(currentEntry.getPos,currentEntry.flyDist);
  send('start',{gate:routeSel.value,entry:mapEntry(currentEntry)});
};

/* ---------- cinematic intro ---------- */
let introFinished=RM || Boolean(location.hash);
function startIntro(){
  if(introFinished) return;
  camera.position.set(-.32,1.15,1.15).setLength(overviewDistance()*1.25);
  controls.target.set(0, 0, 2.2);
  anim={ p0:camera.position.clone(), p1:new THREE.Vector3(.26,.97,.88).setLength(overviewDistance()),
         t0:controls.target.clone(), t1:new THREE.Vector3(0,0,.4),
         start:performance.now(), dur:1650 };
  controls.autoRotate=false;
  const t0=performance.now();
  ENH_TICKS.push(function introTick(){
    if(introFinished) return;
    if(performance.now()-t0>1750){
      introFinished=true;
      if(!userTouched) controls.autoRotate=spinBtn.classList.contains('on');
    }
  });
}
BOOT_HOOKS.push(startIntro);

/* ---------- deep link (#s=26 or #s=A) ---------- */
BOOT_HOOKS.push(()=>{
  const m=location.hash.match(/s=([^&]+)/);
  if(!m) return;
  const key=new URLSearchParams(location.hash.slice(1)).get('s')?.trim().toLowerCase();
  if(!key) return;
  const e=DIRECTORY.find(d=> (d.badge+'').toLowerCase()===key) ||
          DIRECTORY.find(d=> d.ref && d.ref.num && d.ref.num.toLowerCase()===key) ||
          DIRECTORY.find(d=> key.length>2 && d.label.toLowerCase().includes(key));
  if(e) select(e);
});

/* ---------- keyboard shortcuts ---------- */
document.addEventListener('keydown', ev=>{
  const tag=(ev.target.tagName||'').toLowerCase();
  if(ev.ctrlKey || ev.altKey || ev.metaKey || tag==='input'||tag==='select'||tag==='textarea') return;
  if(ev.key==='/'){ ev.preventDefault(); if(embedded) dirBtn.click(); else searchEl.focus(); return; }
  if(ev.key==='Escape'){
    if (!tools.hidden) { toggleTools(false); toolToggle.focus(); }
    else if(drawer.classList.contains('open')) toggleDrawer(false);
    else if(currentEntry) closeCard();
    return;
  }
  const k=ev.key.toLowerCase();
  if(k==='n') tbNight.click();
  else if(k==='c') tbTraffic.click();
  else if(k==='g') tbTrees.click();
  else if(k==='s') tbPhoto.click();
  else if(k==='f') tbFull.click();
  else if(k==='t') tourBtn.click();
  else if(k==='1') document.querySelectorAll('#viewSeg button')[0].click();
  else if(k==='2') document.querySelectorAll('#viewSeg button')[1].click();
});

/* respect reduced-motion: start with orbit off */
if(RM) spinBtn.classList.remove('on'), controls.autoRotate=false;

/* ============================================================
   Deep links + embed API — drop-in for the shopper app
   Routes: #/store/<num>  #/cat/<catId>  #/court/<n>  #/entrance/<K>
   API:    window.Newmarket3D.{ focus, highlight, reset }
   ============================================================ */
function __focusStore(v){
  const q = String(v).toLowerCase();
  const b = BUILDINGS.find(b => String(b.num).toLowerCase()===q ||
    (b.name||'').toLowerCase()===q || b.id.toLowerCase()==='b'+q.replace(/[^a-z0-9]/g,''));
  if(!b) return false;
  const e = DIRECTORY.find(e => e.ref===b);
  if(e) select(e);
  return true;
}
function __applyHash(){
  const h=(location.hash||'').replace(/^#\/?/,'');
  if(!h) return;
  const seg=h.split('/'), k=seg[0], v=seg[1];
  if(k==='store' && v){ try{ __focusStore(decodeURIComponent(v)); }catch{} }
  else if(k==='court' && v){
    const court=COURTS.find(c=>String(c.n)===v);
    if(court) { closeCard(false); flyTo(()=>court.at,9); toast('Court '+court.n); }
  }
  else if(k==='cat' && v && CATS.some(c=>c.id===v)){ highlightCategory(v);
    const segBtn=document.querySelector('.lseg button[data-lm=cat]');
    if(segBtn && !segBtn.classList.contains('on')) segBtn.click();
    renderLegend(); }
  else if(k==='entrance' && v){
    const e=DIRECTORY.find(e => e.kind==='entrance' && (e.ref.k||'').toLowerCase()===v.toLowerCase());
    if(e) select(e); }
}
window.addEventListener('hashchange', __applyHash);
BOOT_HOOKS.push(__applyHash);
window.Newmarket3D = {
  version: '2026.1',
  focus(num){ return __focusStore(num); },
  highlight(catId){
    if(catId==null){ highlightCategory(null); return true; }
    if(!CATS.some(c=>c.id===catId)) return false;
    highlightCategory(catId); return true;
  },
  reset(){ highlightCategory(null); clearVisitPins(); closeCard(); showOverview(); }
};

// My Visit pins are projected in G1 coordinates, including during camera motion.
const visitLayer=document.getElementById('visitMarkers');
let visitPins=[];
const validPoint=pair=>Array.isArray(pair) && pair.length===2 && pair.every((n,i)=>Number.isFinite(n) && n>=0 && n<=(i?MAPH:MAPW));
function clearVisitPins(){
  visitLayer.replaceChildren();
  visitPins=[];
}
function positionVisitPins(){
  const width=stage.clientWidth, height=stage.clientHeight, taken=[];
  const projection=new THREE.Vector3();
  for(const {button,world} of visitPins){
    projection.copy(world).project(camera);
    const x=(1+projection.x)*width/2, y=(1-projection.y)*height/2;
    const hidden=projection.z>1 || projection.z<0 || x<17 || y<18 || x>width-17 || y>height-18 ||
      taken.some(p=>Math.abs(p[0]-x)<40 && Math.abs(p[1]-y)<40);
    button.hidden=hidden;
    if(!hidden){
      button.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
      taken.push([x,y]);
    }
  }
}
function showVisit(visit){
  if (!Array.isArray(visit?.pins) || !visit.pins.length || visit.pins.length>72 ||
      !visit.pins.every(pin=>validPoint(pin?.point) && Number.isInteger(pin.number) &&
        typeof pin.id==='string' && typeof pin.name==='string') ||
      !Array.isArray(visit.points) || visit.points.length>256 || !visit.points.every(validPoint)) return;
  if (tourOn) stopTour();
  clearSelected();
  clearVisitPins();
  const line=visit.points.filter(([x,y],i,points)=>!i || x!==points[i-1][0] || y!==points[i-1][1]);
  if (line.length>1) drawRoute(line);
  function addPin([x,y],label,store){
    const button=document.createElement(store?'button':'span');
    button.textContent=label;
    button.hidden=true;
    if(store){
      button.type='button';
      button.setAttribute('aria-label',`Stop ${store.number}, ${store.name}`);
      button.onclick=()=>parent.postMessage({type:'newmarket-map-visit-stop',id:store.id},location.origin);
    }
    const world=V3(x,y,.85);
    visitLayer.append(button);
    visitPins.push({button,world});

  }
  for(const pin of visit.pins) addPin(pin.point,pin.number,pin);
  if(line.length && /^[A-E]$/.test(visit.gate)) addPin(line[0],visit.gate);
  fitPath([...line,...visit.pins.map(p=>p.point)]);
}


let refitRoute;
function fitPath(points) {
  const bounds=new THREE.Box3().setFromPoints(points.map(([x,y])=>V3(x,y,.4)));
  const centre=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3());
  userTouched=false;
  refitRoute=(top=document.querySelector('#viewSeg .active')?.dataset.view==='top')=>{
    const pad=card.classList.contains('show') ? Math.min(.45,card.offsetHeight/stage.clientHeight) : .08;
    const span=Math.max((size.x+3)/Math.max(.32,camera.aspect),(size.z+3)/(1-pad));
    const distance=Math.max(9,Math.min(98,span/Math.tan(camera.fov*Math.PI/360)*.64));
    moveTo(centre,new THREE.Vector3(0,1,top ? .01 : .39).setLength(distance),680);
  };
  refitRoute();
}

if (embedded) addEventListener('message',event=>{
  if(event.origin!==location.origin || event.source!==parent) return;
  const data=event.data;
  if(data?.type==='newmarket-map-clear'){
    const hadTarget=currentEntry || visitPins.length;
    closeCard(false);
    clearVisitPins();
    if(hadTarget) moveTo(V3(750,520),new THREE.Vector3(.26,.97,.88).setLength(overviewDistance()),620);
    return;
  }
  if(data?.type==='newmarket-map-visit') return showVisit(data.visit);
  if(data?.type!=='newmarket-map-focus') return;
  const entry=DIRECTORY.find(e=>e.label===data.name && e.kind===data.kind &&
    e.badge===data.unit && (e.ref?.k||'')===data.entrance);
  if (!entry) return;
  select(entry,'app');
  if(/^[A-E]$/.test(data.routeStart) && Array.isArray(data.route?.points) &&
     data.route.points.length<=256 && data.route.points.every(validPoint)) {
    previewRoute(data.routeStart,data.route);
  }
});

const tools=document.getElementById('mapTools');
const toolToggle=document.getElementById('toolToggle');
function toggleTools(open){
  tools.hidden=!open;
  toolToggle.setAttribute('aria-expanded',String(open));
}
toolToggle.onclick=()=>toggleTools(tools.hidden);
document.addEventListener('pointerdown',ev=>{
  if (!tools.contains(ev.target) && !toolToggle.contains(ev.target)) toggleTools(false);
});
function reflectTools(){
  for(const [button,on] of [[tbNight,state.night],[tbTrees,state.trees],[tbTraffic,state.traffic],[spinBtn,controls.autoRotate]]){
    button.classList.toggle('on',on);
    button.setAttribute('aria-pressed',String(on));
  }
  dirBtn.setAttribute('aria-expanded',String(drawer.classList.contains('open')));
}
const categories=document.getElementById('categories');
for (const cat of CATS) categories.add(new Option(cat.label,cat.id));
categories.onchange=()=>{
  const id=categories.value||null;
  if (id!==catHighlight) highlightCategory(id);
  toggleTools(false);
};
document.getElementById('closetools').onclick=()=>{toggleTools(false);toolToggle.focus();};
document.addEventListener('click',reflectTools);
document.getElementById('zoomIn').onclick=()=>zoomBy(.76);
document.getElementById('zoomOut').onclick=()=>zoomBy(1.32);
function zoomBy(scale){
  const offset=camera.position.clone().sub(controls.target);
  moveTo(controls.target.clone(),offset.setLength(THREE.MathUtils.clamp(offset.length()*scale,controls.minDistance,controls.maxDistance)),340);
}
if(RM) tbTraffic.disabled=true;
reflectTools();
await boot();

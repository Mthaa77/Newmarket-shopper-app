import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
/* ============================================================
   MALL AT NEWMARKET — traced map data
   Coordinate space: 1500 x 1060 map units, y pointing DOWN
   (matches the original artwork 1:1 for a top-down camera)
   ============================================================ */
const MAPW = 1500, MAPH = 1060, S = 0.0205;            // world scale
const toWX = x => (x - MAPW/2) * S;
const toWZ = y => (y - MAPH/2) * S;

/* palette traced from the artwork */
const C = {
  mint:'#a9dcc3', coral:'#e9837d', teal:'#2f877f', green:'#3fa53e',
  crimson:'#bd1645', red:'#dc1f2e', gold:'#efb03f', lblue:'#7fb4e4',
  navy:'#314f7c', purple:'#9a5c9e', road:'#2d2d2d', line:'#243b57',
  marker:'#3e6db4', board:'#fdfdfc'
};

/* ---------- buildings: id, number, name, category, color, height, footprint, label angle ---------- */
/* label angle = rotation of the number on the roof, degrees */
const BUILDINGS = [
  /* ---- north anchors ---- */
  {id:'b11', num:'11', name:'Checkers Hyper', cat:'Anchor supermarket', color:C.mint, h:2.1, ang:-32,
   label:{type:'brand', brand:'checkers'},
   poly:[[388,428],[438,362],[478,388],[512,350],[562,390],[600,362],[618,398],[596,432],[578,470],[600,500],[470,508],[400,478]]},
  {id:'b09', num:'09', name:'Dis-Chem', cat:'Pharmacy', color:C.coral, h:1.5, ang:-58,
   label:{type:'brand', brand:'dischem'},
   poly:[[600,392],[640,384],[660,418],[652,456],[612,468],[592,430]]},
  {id:'b08', num:'08', name:"Food Lover's Market", cat:'Fresh market anchor', color:C.mint, h:1.5, ang:-38,
   label:{type:'brand', brand:'foodlovers'},
   poly:[[658,394],[706,350],[760,366],[774,414],[752,456],[700,472],[662,442]]},
  {id:'b0507', num:'05-07', name:'Stores 05 – 07', cat:'Specialty stores', color:C.lblue, h:.8, ang:-38,
   poly:[[686,458],[714,454],[722,474],[694,478]]},
  {id:'b02', num:'02', name:'Builders Warehouse', cat:'Home-improvement anchor', color:C.teal, h:2.3, ang:-20,
   label:{type:'brand', brand:'builders'},
   poly:[[818,340],[920,318],[1022,360],[1066,426],[1040,478],[940,500],[840,480],[800,420]]},
  {id:'b01', num:'01', name:'Virgin Active', cat:'Health club', color:C.coral, h:1.2, ang:-16,
   label:{type:'brand', brand:'active'},
   poly:[[1000,446],[1092,432],[1116,470],[1102,506],[1030,512],[996,480]]},
  {id:'b04', num:'04', name:'Store 04', cat:'Specialty store', color:C.purple, h:.9, ang:-38,
   poly:[[745,426],[782,419],[796,455],[760,464]]},
  {id:'b03', num:'03', name:'Store 03', cat:'Specialty store', color:C.green, h:.9, ang:-38,
   poly:[[782,456],[815,451],[830,486],[797,493]]},

  /* ---- northern retail row (Checkers south edge) ---- */
  {id:'b21', num:'21', name:'Store 21', cat:'Specialty store', color:C.gold, h:.85, ang:-32,
   poly:[[405,540],[441,535],[453,562],[418,568]]},
  {id:'b22a', num:'22A', name:'Store 22A', cat:'Specialty store', color:C.green, h:.8, ang:-32,
   poly:[[444,560],[459,557],[464,571],[449,574]]},
  {id:'b19', num:'19', name:'Store 19', cat:'Specialty store', color:C.crimson, h:1.0, ang:-32,
   poly:[[468,540],[546,528],[560,564],[483,577]]},
  {id:'b20a', num:'20A', name:'Store 20A', cat:'Specialty store', color:C.navy, h:.8, ang:-32,
   poly:[[560,565],[574,563],[577,576],[563,578]]},
  {id:'b20', num:'20', name:'Store 20', cat:'Specialty store', color:C.navy, h:.8, ang:-32,
   poly:[[575,558],[601,554],[605,569],[580,573]]},
  {id:'b39a', num:'39A', name:'Store 39A', cat:'Specialty store', color:C.lblue, h:.75, ang:-32,
   poly:[[600,545],[614,543],[616,553],[602,555]]},
  {id:'b39', num:'39', name:'Store 39', cat:'Specialty store', color:C.lblue, h:.75, ang:-32,
   poly:[[604,557],[617,555],[619,565],[606,567]]},
  {id:'b1618', num:'16-18', name:'Stores 16 – 18', cat:'Specialty stores', color:C.green, h:.95, ang:-32,
   poly:[[590,518],[656,508],[669,541],[604,552]]},
  {id:'b15', num:'15', name:'Store 15', cat:'Specialty store', color:C.green, h:.95, ang:-32,
   poly:[[658,505],[713,496],[725,529],[671,539]]},
  {id:'b14', num:'14', name:'Store 14', cat:'Specialty store', color:C.crimson, h:.8, ang:-32,
   poly:[[714,492],[729,490],[732,503],[717,505]]},
  {id:'b12b', num:'12B', name:'Store 12B', cat:'Specialty store', color:C.navy, h:.8, ang:-32,
   poly:[[730,489],[742,487],[745,498],[733,500]]},
  {id:'b12', num:'12', name:'Store 12', cat:'Specialty store', color:C.navy, h:.8, ang:-32,
   poly:[[743,486],[755,484],[758,495],[746,497]]},
  {id:'b12a', num:'12A', name:'Store 12A', cat:'Specialty store', color:C.navy, h:.8, ang:-32,
   poly:[[753,481],[765,479],[768,490],[756,492]]},
  {id:'b13', num:'13', name:'Store 13', cat:'Specialty store', color:C.green, h:.8, ang:-32,
   poly:[[726,504],[737,502],[740,511],[729,513]]},
  {id:'b46', num:'46', name:'Store 46', cat:'Specialty store', color:C.crimson, h:.95, ang:-30,
   poly:[[741,511],[786,504],[797,531],[752,539]]},
  {id:'b48', num:'48', name:'Store 48', cat:'Specialty store', color:C.navy, h:.8, ang:-30,
   poly:[[788,498],[807,495],[811,507],[793,510]]},
  {id:'b49', num:'49', name:'Store 49', cat:'Specialty store', color:C.coral, h:.8, ang:-30,
   poly:[[808,487],[823,485],[826,495],[812,497]]},
  {id:'b50', num:'50', name:'Store 50', cat:'Specialty store', color:C.coral, h:.85, ang:-30,
   poly:[[820,493],[841,490],[845,502],[825,505]]},
  {id:'b51', num:'51', name:'Store 51', cat:'Specialty store', color:C.navy, h:.8, ang:-30,
   poly:[[842,487],[853,485],[856,494],[846,496]]},
  {id:'b52', num:'52', name:'Store 52', cat:'Specialty store', color:C.green, h:.95, ang:-30,
   poly:[[800,513],[851,506],[865,539],[816,547]]},
  {id:'b54', num:'54', name:'Store 54', cat:'Specialty store', color:C.green, h:.95, ang:-26,
   poly:[[808,553],[857,546],[873,581],[825,589]]},

  /* ---- central cluster ---- */
  {id:'b45', num:'45', name:'Store 45', cat:'Specialty store', color:C.gold, h:.9, ang:-32,
   poly:[[700,530],[745,523],[755,553],[711,560]]},
  {id:'b44', num:'44', name:'Store 44', cat:'Specialty store', color:C.gold, h:.9, ang:-32,
   poly:[[690,548],[739,541],[749,569],[701,577]]},
  {id:'b43', num:'43', name:'Store 43', cat:'Specialty store', color:C.lblue, h:.9, ang:-32,
   poly:[[655,556],[713,548],[727,586],[671,595]]},
  {id:'b42', num:'42', name:'Store 42', cat:'Specialty store', color:C.navy, h:1.0, ang:-30,
   poly:[[714,566],[791,555],[807,591],[731,602]]},
  {id:'b41', num:'41', name:'Store 41', cat:'Restaurant — lion-crest logo', color:C.lblue, h:1.0, ang:-30,
   poly:[[700,601],[801,587],[823,637],[723,651]]},
  {id:'b36', num:'36', name:'Store 36', cat:'Specialty store', color:C.lblue, h:.9, ang:-32,
   poly:[[640,561],[689,554],[701,586],[653,593]]},
  {id:'b35', num:'35', name:'Store 35', cat:'Specialty store', color:C.gold, h:.75, ang:-32,
   poly:[[628,569],[641,567],[644,578],[631,580]]},
  {id:'b37', num:'37', name:'Yuppiechef', cat:'Kitchenware & homeware', color:C.navy, h:.95, ang:-30,
   poly:[[690,597],[746,589],[759,621],[704,629]]},
  {id:'b38', num:'38', name:'Store 38', cat:'Specialty store', color:C.lblue, h:.9, ang:-28,
   poly:[[752,625],[807,618],[821,651],[767,659]]},
  {id:'b34', num:'34', name:'Store 34', cat:'Specialty store', color:C.gold, h:1.0, ang:-30,
   poly:[[588,586],[661,576],[677,615],[605,626]]},
  {id:'b33', num:'33', name:'Store 33', cat:'Specialty store', color:C.navy, h:.8, ang:-30,
   poly:[[575,597],[591,595],[595,609],[579,611]]},
  {id:'b32', num:'32', name:'Store 32', cat:'Specialty store', color:C.navy, h:.8, ang:-30,
   poly:[[590,587],[607,585],[611,597],[595,599]]},
  {id:'b31a', num:'31A', name:'Store 31A', cat:'Specialty store', color:C.green, h:.75, ang:-30,
   poly:[[578,607],[597,605],[600,616],[582,618]]},
  {id:'b31', num:'31', name:'Store 31', cat:'Specialty store', color:C.green, h:.8, ang:-30,
   poly:[[576,617],[607,613],[612,629],[582,633]]},
  {id:'b26', num:'26', name:'Store 26', cat:'Large anchor store — central court', color:C.navy, h:1.35, ang:-30,
   poly:[[596,617],[701,603],[723,653],[619,669]]},
  {id:'b30', num:'30', name:'Wimpy', cat:'Family restaurant', color:C.navy, h:1.0, ang:-30,
   label:{type:'brand', brand:'wimpy'},
   poly:[[566,631],[607,626],[615,653],[575,658]]},
  {id:'b29', num:'29', name:'Store 29', cat:'Specialty store', color:C.lblue, h:.8, ang:-28,
   poly:[[610,649],[637,646],[641,661],[615,664]]},
  {id:'b28', num:'28', name:'Store 28', cat:'Specialty store', color:C.lblue, h:.85, ang:-26,
   poly:[[640,651],[701,643],[713,673],[653,681]]},

  /* ---- western row ---- */
  {id:'b23', num:'23', name:'Store 23', cat:'Specialty store', color:C.crimson, h:1.0, ang:-32,
   poly:[[398,557],[466,547],[479,583],[412,593]]},
  {id:'b24', num:'24', name:'Store 24', cat:'Specialty store', color:C.green, h:.75, ang:-32,
   poly:[[430,593],[445,591],[447,599],[432,601]]},
  {id:'b24b', num:'24B', name:'Store 24B', cat:'Specialty store', color:C.green, h:.75, ang:-32,
   poly:[[434,601],[449,599],[451,607],[436,609]]},
  {id:'b24a', num:'24A', name:'Store 24A', cat:'Specialty store', color:C.navy, h:.75, ang:-32,
   poly:[[436,609],[453,607],[455,615],[438,617]]},
  {id:'b25', num:'25', name:'Outdoor Warehouse', cat:'Outdoor gear store', color:C.red, h:1.15, ang:-30,
   label:{type:'brand', brand:'outdoor'},
   poly:[[350,589],[431,577],[447,623],[367,635]]},
  {id:'b55', num:'55', name:'Store 55', cat:'Specialty store', color:C.crimson, h:1.0, ang:-32,
   poly:[[330,613],[369,607],[383,647],[345,653]]},
  {id:'b56', num:'56', name:'Store 56', cat:'Specialty store', color:C.purple, h:1.0, ang:-32,
   poly:[[334,653],[367,648],[379,683],[347,689]]},
  {id:'b57', num:'57', name:'Store 57', cat:'Specialty store', color:C.green, h:1.0, ang:-32,
   poly:[[318,689],[359,683],[373,717],[333,723]]},

  {id:'b59', num:'59', name:'Mr Price Home', cat:'Homeware & furnishings', color:C.lblue, h:1.25, ang:24,
   poly:[[952,692],[1034,668],[1086,727],[1004,750]]}
];

/* ---------- flat "parcel" areas drawn on the ground with dashed borders + labels ---------- */
const PARCELS = [
  {id:'makro', name:'Makro', cat:'Standalone store',
   desc:'Standalone Makro on Heidelberg Road in Newmarket Park. The outline is a reference footprint.',
   shape:[[30,565],[118,565],[118,625],[30,625]], fill:'#ffffff', dash:true,
   label:{text:'makro', font:'800 30px "Open Sans"', color:'#101010', dy:2}},
  {id:'pegasus', name:'PEGASUS', cat:'Planned development stand',
   desc:'A reserved development stand, named Pegasus, between the makro site and Ascot Road.',
   shape:[[225,565],[292,565],[282,620],[228,620]], fill:'#ffffff', dash:true,
   label:{text:'P E G A S U S', font:'700 13px "Open Sans"', color:'#1f4b76', dy:2}},
  {id:'lot2', name:'Development stand', cat:'Future development',
   desc:'An additional reserved stand next to makro, kept open for future development.',
   shape:[[128,563],[200,563],[200,625],[128,625]], fill:'#ffffff', dash:true, label:null},
  {id:'carwash', name:'CAR WASH', cat:'On-site facility',
   desc:'Drive-in car wash on the southern loop road, right where the ring road sweeps past the lower parking court.',
   shape:[[296,760],[400,758],[338,818]], fill:'#ffffff', dash:true,
   label:{text:'CAR\nWASH', font:'800 16px "Open Sans"', color:'#101010', dy:-4}}
];

/* ---------- hospital + Nupay precincts ---------- */
const PRECINCTS = [
  {id:'hospital', name:'Newmarket New Union Netcare Hospital', cat:'Healthcare · Historical plan reference',
   desc:'This outline represents the hospital precinct on the reference plan.',
   shape:[[1095,330],[1170,266],[1340,258],[1460,296],[1458,410],[1195,414]], fill:'#ffffff', dash:true, crossAt:[1330,312],
   lines:[['NEWMARKET  NEW UNION',352],['NETCARE HOSPITAL',372],['(Historical plan reference)',396]]},
  {id:'nupay', name:'NUPAY', cat:'F · A division of Altron',
   desc:'The Nupay campus sits inside the ring of roads at the eastern tip of the precinct — a division of Altron.',
   shape:[[1350,592],[1455,582],[1478,700],[1392,738],[1345,660]], fill:'#c7c7c7', dash:true,
   lines:[['NUPAY',702,26,1],['A DIVISION OF ALTRON',726,9,.7]]}
];

/* ---------- small navy office buildings ---------- */
const OFFICES = [
  {id:'o1611a', name:'Building 1611 / 0001', cat:'Office building', poly:[[243,420],[277,416],[285,454],[251,458]], ang:80, lines:[['BUILDING',430,7],['1611 / 0001',442,9]]},
  {id:'o1611b', name:'Building 1611 / 0002', cat:'Office building', poly:[[178,398],[212,394],[220,432],[186,436]], ang:80, lines:[['BUILDING',408,7],['1611 / 0002',420,9]]},
  {id:'o1612a', name:'Building 1612 / 0001', cat:'Office building', poly:[[1215,545],[1272,538],[1288,580],[1231,588]], ang:-12, lines:[['BUILDING',560,7],['1612 / 0001',572,9]]},
  {id:'o1612b', name:'Building 1612 / 0002', cat:'Office building', poly:[[1148,600],[1205,592],[1221,634],[1164,642]], ang:-12, lines:[['BUILDING',615,7],['1612 / 0002',627,9]]}
];

/* ---------- standalone brand landmarks (flat decals) ---------- */
const DECALS = [
  {id:'kfc',  name:'KFC',  cat:'Fast food · Voortrekker Rd corner', at:[243,382], r:20, brand:'kfc'},
  {id:'bk',   name:'Burger King', cat:'Fast food · Heidelberg Rd side', at:[214,472], r:22, brand:'bk'},
  {id:'nandos', name:"Nando's", cat:'Peri-peri chicken · 1612 precinct', at:[1297,607], r:0, brand:'nandos'},
  {id:'debonairs', name:'Debonairs Pizza', cat:'Pizza · ring-road precinct', at:[1178,723], r:0, brand:'debonairs'}
];

/* ---------- roads (polylines) ---------- */
const ROADS = [
  {pts:[[-40,398],[120,372],[255,343],[400,330],[577,304],[700,282],[830,258],[887,252],[930,240],[958,110],[968,-40]], w:13,
   name:'Heidelberg Road → road to Netcare Clinton Hospital (G)'},
  {pts:[[293,-40],[290,160],[272,290],[262,343],[278,372],[300,405],[322,428],[335,465],[345,510],[350,550],[352,590],[348,635],[332,672],[308,704],[285,735],[272,762],[278,790],[300,812],[340,828],[400,840],[470,848],[550,850],[630,848],[710,842],[790,832],[860,820],[930,806],[985,795],[1035,789]], w:13,
   name:'Voortrekker Road (A) & the southern ring loop'},
  {pts:[[-40,524],[60,512],[114,508],[185,510],[250,522],[300,545],[340,572]], w:11,
   name:'Entrance via Heidelberg Road (B)'},
  {pts:[[300,545],[262,605],[222,672],[168,745],[100,838],[20,912],[-40,952]], w:11,
   name:'Voortrekker Road heading south-west'},
  {pts:[[887,252],[954,292],[1030,368],[1100,424],[1150,452],[1240,474],[1320,505],[1367,517],[1470,556],[1540,580]], w:12,
   name:'Ring Road West (E/H) → Ring Road East (D)'},
  {pts:[[1035,370],[1095,320],[1155,255],[1190,205],[1204,-40]], w:10,
   name:'Road to Alberton Hospital development (H)'},
  {pts:[[1240,474],[1195,500],[1155,565],[1130,635],[1120,700],[1100,748],[1060,778],[1010,790]], w:11,
   name:'Main entrance via Ring Road East (A)'},
  {pts:[[1445,548],[1420,620],[1385,690],[1345,745],[1300,782],[1240,800],[1180,805],[1120,798],[1060,792],[1010,790]], w:10,
   name:'Ring road around the 1612 precinct'}
];

/* direction arrows painted on roads: [x, y, angleDeg] */
const ARROWS = [[60,510,0],[296,590,-118],[480,846,4],[640,848,4],[820,830,10],[1150,556,247],[1113,716,257],[1000,794,187],[1428,600,257],[1330,762,237],[1160,803,187]];

/* ---------- parking areas ---------- */
const PARKS = [
  {id:'p1', poly:[[700,430],[780,455],[860,500],[930,555],[990,615],[1030,670],[1040,720],[1000,755],[930,770],[840,765],[760,745],[690,715],[640,670],[615,610],[615,550],[640,495],[670,455]],
   rows:[{a:-38,n:7},{a:-20,n:8},{a:0,n:6}]},
  {id:'p2', poly:[[370,660],[560,660],[610,700],[620,745],[590,790],[520,815],[450,815],[400,790],[370,750],[355,700]],
   rows:[{a:-6,n:6},{a:-6,n:5}]},
  {id:'p3', poly:[[800,468],[1060,500],[1052,526],[798,494]], rows:[{a:-13,n:2}]},
  {id:'p4', poly:[[770,440],[815,432],[825,462],[780,470]], rows:[{a:-80,n:2}]},
  {id:'p7', poly:[[1040,600],[1100,585],[1125,655],[1065,672]], rows:[{a:15,n:3}]}
];

/* ---------- entrances & markers ---------- */
const MARKERS = [
  {k:'A', at:[1195,500], name:'Main entrance via Voortrekker Road', desc:'The main vehicle entrance. Traffic comes off Voortrekker Road and sweeps straight into the eastern parking field.'},
  {k:'B', at:[115,508], name:'Entrance via Heidelberg Road', desc:'Western access from Heidelberg Road, feeding the makro side and the covered walkway to stores 55 – 57.'},
  {k:'C', at:[327,407], name:'Entrance via Ascot Road', desc:'Northern access via Ascot Road, dropping you beside Checkers Hyper and the Dis-Chem court.'},
  {k:'D', at:[1367,517], name:'Entrance via Ring Road East', desc:'Access from Ring Road East on the north-eastern side, near Virgin Active and the hospital precinct.'},
  {k:'E', at:[887,265], name:'Entrance via Ring Road West', desc:'Northern access from Ring Road West, between Food Lover\u2019s Market and Builders Warehouse.'},
  {k:'F', at:[1412,650], name:'Nupay', desc:'The Nupay campus — a division of Altron — inside the eastern ring of roads.'},
  {k:'G', at:[577,304], name:'Road to Netcare Clinton Hospital', desc:'This road leads north-east to Netcare Clinton Hospital — useful for visitors combining a mall trip with a hospital visit.'},
  {k:'H', at:[954,292], name:'Alberton Hospital (Development)', desc:'Marks the planned Alberton Hospital development on Ring Road West.'}
];

/* ---------- ATMs ---------- */
const ATMS = [[770,468],[808,471],[547,637],[795,638]];

/* road-name decals: [text, x, y, angle] */
const ROADNAMES = [['Heidelberg Rd',95,352,-9],['Voortrekker Rd',252,248,84],['Ring Rd East',1180,438,20]];

/* search directory (built at runtime from data) */
/* ============================================================ SCENE ============================================================ */
const stage = document.getElementById('stage');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true }); }
catch (error) {
  document.querySelector('#loader .lt').textContent = '3D view unavailable';
  document.querySelector('#loader .ls').textContent = 'Use the original 2D plan to find your way.';
  document.querySelector('#loader .ring').hidden = true;
  if (parent !== window) parent.postMessage({type:'newmarket-map-unavailable'},location.origin);
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const compactDevice = matchMedia('(pointer: coarse)').matches;
renderer.shadowMap.enabled = !compactDevice;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

renderer.domElement.addEventListener('webglcontextlost',()=>{
  if (parent !== window) parent.postMessage({type:'newmarket-map-unavailable'},location.origin);
});
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .06;
controls.maxPolarAngle = Math.PI * .49;
controls.minDistance = 6; controls.maxDistance = 68;
controls.autoRotate = false; controls.autoRotateSpeed = .45;
controls.target.set(0, 0, 0.4);

/* lights */
const hemi = new THREE.HemisphereLight(0xffffff, 0xdfe6ee, 1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.15);
sun.position.set(9, 18, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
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
const lerp=(a,b,t)=>a+(b-a)*t, easeIO=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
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

/* road arrows */
const arrowMat = new THREE.MeshBasicMaterial({ color:C.road, toneMapped:false });
ARROWS.forEach(([x,y,ang])=>{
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
  const ctx=cv.getContext('2d'); ctx.font='700 44px "Open Sans"'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillStyle='#1c1c1c'; ctx.fillText(txt,280,55);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({ map:tex, transparent:true, depthWrite:false, toneMapped:false });
  const m=new THREE.Mesh(new THREE.PlaneGeometry(250*S,49*S), mat);
  m.userData = { type:'roadname' };
  ROADNAME_MATS.push(mat);
  m.rotation.x=-Math.PI/2; m.rotation.z=-ang*Math.PI/180; m.position.copy(V3(x,y,.1));
  scene.add(m);
});

/* ---------- parking hatch ---------- */
const parkMat = new THREE.MeshBasicMaterial({ color:'#42536b', transparent:true, opacity:.75, toneMapped:false });
PARKS.forEach(pk=>{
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

/* --- brand roof art --- */
const BRAND_SIZE = { checkers:[170,140], dischem:[150,84], foodlovers:[112,112], builders:[240,150],
                     active:[115,72], wimpy:[84,44], outdoor:[86,40] };
function drawBrand(ctx, brand, cx, cy, ang, b, bw, bh){
  ctx.save(); ctx.translate(cx,cy); ctx.rotate(ang*Math.PI/180);
  const [W0,H0] = BRAND_SIZE[brand];
  const sf = Math.min(1, .94*bw/W0, .94*bh/H0);
  ctx.scale(sf, sf);
  ctx.fillStyle='#fff'; ctx.strokeStyle='#fff';
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  if(brand==='checkers'){
    ctx.font='700 26px "Open Sans"';       ctx.fillText('Checkers', 0, -34);
    ctx.font='italic 800 58px "Open Sans"'; ctx.fillText('Hyper', 0, 10);
    ctx.font='800 22px "Open Sans"';       ctx.fillText(b.num, 0, 58);
  } else if(brand==='dischem'){
    ctx.font='800 20px "Open Sans"';        ctx.fillText(b.num, 0, -34);
    ctx.font='italic 800 34px "Open Sans"'; ctx.fillText('Dis-Chem', 0, 0);
    ctx.font='700 13px "Open Sans"';        ctx.fillText('P H A R M A C Y', 0, 26);
  } else if(brand==='foodlovers'){
    ctx.font='800 30px "Open Sans"';  ctx.fillText('FOOD', 0, -36);
    ctx.font='800 30px "Open Sans"';  ctx.fillText("LOVER'S", 0, -4);
    ctx.lineWidth=2.4; ctx.strokeRect(-52, 10, 104, 26);
    ctx.font='700 14px "Open Sans"';  ctx.fillText('M A R K E T', 0, 24);
    ctx.font='800 20px "Open Sans"';  ctx.fillText(b.num, 0, 62);
  } else if(brand==='builders'){
    ctx.lineWidth=3.4; ctx.beginPath();
    ctx.moveTo(-30,-30); ctx.lineTo(0,-52); ctx.lineTo(30,-30); ctx.lineTo(24,-30); ctx.lineTo(24,-14); ctx.lineTo(-24,-14); ctx.lineTo(-24,-30); ctx.closePath(); ctx.stroke();
    ctx.font='800 27px "Open Sans"'; ctx.fillText('builders', 0, 2);
    ctx.font='800 16px "Open Sans"'; ctx.fillText('warehouse.', 0, 22);
    ctx.font='700 8px "Open Sans"';  ctx.fillText('H O M E   I M P R O V E M E N T   A   T O   Z', 0, 38);
    ctx.font='800 20px "Open Sans"'; ctx.fillText(b.num, 0, 62);
  } else if(brand==='active'){
    ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,-24,15,0,Math.PI*2); ctx.stroke();
    ctx.font='italic 800 16px "Open Sans"'; ctx.fillText('V', 0, -23);
    ctx.font='italic 800 30px "Open Sans"'; ctx.fillText('ACT!VE', 0, 12);
    ctx.font='800 20px "Open Sans"';        ctx.fillText(b.num, 0, 44);
  } else if(brand==='wimpy'){
    ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(0,0,36,17,0,0,Math.PI*2); ctx.stroke();
    ctx.font='italic 800 19px "Open Sans"'; ctx.fillText('Wimpy', 0, 1);
  } else if(brand==='outdoor'){
    ctx.lineWidth=2.6; ctx.strokeRect(-40,-16,80,32);
    ctx.font='800 13px "Open Sans"'; ctx.fillText('OUTDOOR', 0, -5);
    ctx.font='700 9px "Open Sans"';  ctx.fillText('W A R E H O U S E', 0, 8);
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
  return shapeTexture(b.poly, (ctx)=>{
    ctx.fillStyle = b.color;
    ctx.fillRect(a-2, bb-2, bw+4, bh+4);
    if(b.id==='b45'){                            /* navy corner detail from the artwork */
      ctx.fillStyle = C.navy;
      ctx.beginPath(); ctx.moveTo(741,524); ctx.lineTo(754,522); ctx.lineTo(757,533); ctx.lineTo(744,537); ctx.closePath(); ctx.fill();
    }
    if(b.label && b.label.brand) drawBrand(ctx, b.label.brand, cx, cy, b.ang, b, bw, bh);
    else {
      ctx.save(); ctx.translate(cx,cy); ctx.rotate(b.ang*Math.PI/180);
      ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
      const minDim = Math.min(bw, bh);
      ctx.font = `800 ${Math.max(9, Math.min(32, minDim*.5))}px "Open Sans"`;
      ctx.fillText(b.num, 0, 0);
      ctx.restore();
    }
  });
}

BUILDINGS.forEach(b=>{
  const [cx,cy] = centroid(b.poly);
  const capTex = buildingCapTexture(b);
  const geo = new THREE.ExtrudeGeometry(shapeFrom(b.poly), { depth:b.h, bevelEnabled:false });
  const capMat  = new THREE.MeshStandardMaterial({ map:capTex, roughness:.62, metalness:.02 });
  const sideMat = new THREE.MeshStandardMaterial({ color:shade(b.color,-26), roughness:.72, metalness:.02 });
  const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
  mesh.rotation.x = -Math.PI/2;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData = { type:'shop', ref:b };
  scene.add(mesh); pickables.push(mesh);

  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28),
    new THREE.LineBasicMaterial({ color:'#223a5e', transparent:true, opacity:.85 }));
  edge.rotation.x = -Math.PI/2; scene.add(edge); EDGE_LINES.push(edge);

  b._mesh = mesh; b._capMat = capMat; b._sideMat = sideMat; b._pos = [cx,cy];
});

/* ============================================================ OFFICE BUILDINGS ============================================================ */
OFFICES.forEach(o=>{
  const capTex = shapeTexture(o.poly, (ctx)=>{
    ctx.fillStyle = C.navy; const [a,bb,c,d]=bbox(o.poly);
    ctx.fillRect(a-2,bb-2,(c-a)+4,(d-bb)+4);
    const [cx,cy]=centroid(o.poly);
    ctx.save(); ctx.translate(cx,cy); ctx.rotate((o.ang||0)*Math.PI/180);
    ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='800 8px "Open Sans"';  ctx.fillText(o.lines[0][0], 0, (o.lines[0][1]-cy));
    ctx.font='800 10px "Open Sans"'; ctx.fillText(o.lines[1][0], 0, (o.lines[1][1]-cy));
    ctx.restore();
  });
  const geo = new THREE.ExtrudeGeometry(shapeFrom(o.poly), { depth:.7, bevelEnabled:false });
  const mesh = new THREE.Mesh(geo, [
    new THREE.MeshStandardMaterial({ map:capTex, roughness:.62 }),
    new THREE.MeshStandardMaterial({ color:shade(C.navy,-26), roughness:.72 })]);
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
    ctx.font = `${weight} ${px}px "Open Sans"`;
    const w = ctx.measureText(txt).width;
    if(w > maxW) px = Math.max(6, px * maxW / w);
    ctx.font = `${weight} ${px}px "Open Sans"`;
    return px;
  };
  (it.lines||[]).forEach(ln=>{
    const [txt, ly, fs, alpha] = ln;
    const cxm = it.id==='hospital' ? 1330 : (it.id==='nupay' ? 1412 : (a+c)/2);
    ctx.globalAlpha = alpha==null?1:alpha;
    ctx.fillStyle = it.id==='nupay' ? '#ffffff' : '#1f3d5c';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    fitFont(txt, w*.9, fs||15);
    ctx.fillText(txt, cxm, ly);
    ctx.globalAlpha = 1;
  });
  if(it.label){
    ctx.fillStyle = it.label.color; ctx.textAlign='center'; ctx.textBaseline='middle';
    const lns = it.label.text.split('\n');
    const basePx = parseFloat(it.label.font.match(/(\d+)px/)[1]);
    lns.forEach((t,i)=>{
      fitFont(t, w*.86, basePx);
      ctx.fillText(t, (a+c)/2, (bb+d)/2 + it.label.dy + i*(basePx+4));
    });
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
      ctx.fillStyle='#fff'; ctx.font='800 108px "Open Sans"'; ctx.fillText('KFC', 0, -6);
      ctx.fillStyle='#fff'; ctx.font='700 30px "Open Sans"'; ctx.fillText('FINGER LICKIN\u2019 GOOD', 0, 74); }},
  bk:       { w:52,  h:52, draw(ctx){
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(0,0,214,0,Math.PI*2); ctx.fill();
      ctx.lineWidth=18; ctx.strokeStyle='#205097'; ctx.beginPath(); ctx.arc(0,0,204,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle='#f5a623'; ctx.beginPath(); ctx.ellipse(0,-70,140,54,0,Math.PI,0); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0,74,140,40,0,0,Math.PI); ctx.fill();
      ctx.fillStyle='#205097'; ctx.font='800 66px "Open Sans"'; ctx.fillText('BURGER', 0, -16);
      ctx.fillText('KING', 0, 50); }},
  nandos:   { w:112, h:62, draw(ctx){
      ctx.fillStyle='#dc1f2e'; ctx.beginPath();
      ctx.moveTo(28,-88); ctx.quadraticCurveTo(56,-58,44,-34); ctx.quadraticCurveTo(64,-44,70,-64);
      ctx.quadraticCurveTo(78,-26,52,-12); ctx.quadraticCurveTo(70,-12,82,-26);
      ctx.quadraticCurveTo(70,10,36,6); ctx.quadraticCurveTo(46,18,62,22);
      ctx.quadraticCurveTo(28,34,10,4); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#dc1f2e'; ctx.font='italic 800 96px "Open Sans"'; ctx.fillText("Nando's", 34, 26);
      ctx.fillStyle='#1f3d5c'; ctx.font='800 27px "Open Sans"'; ctx.fillText('P E R I - P E R I   C H I C K E N', 0, 92); }},
  debonairs:{ w:118, h:70, draw(ctx){
      ctx.fillStyle='#101010'; ctx.beginPath(); ctx.roundRect(-160,-52,320,86,14); ctx.fill();
      ctx.strokeStyle='#f2b230'; ctx.lineWidth=6; ctx.stroke();
      ctx.fillStyle='#f2b230'; ctx.font='800 50px "Open Sans"'; ctx.fillText('DEBONAIRS', 0, -6);
      ctx.fillStyle='#e31837'; ctx.beginPath(); ctx.roundRect(-56,40,112,30,7); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font='800 22px "Open Sans"'; ctx.fillText('PIZZA', 0, 57);
      ctx.fillStyle='#101010'; ctx.font='700 26px "Open Sans"'; ctx.fillText("It\u2019s the way you like it.", 0, 108); }}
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
  m.userData = { type:'atm', ref:{ name:'ATM', cat:'Automated teller machine', desc:'Cash machine on the walkway — marked on the official map with a navy square.' } };
  scene.add(m); pickables.push(m);
  const cv=document.createElement('canvas'); cv.width=128; cv.height=64;
  const ctx=cv.getContext('2d'); ctx.fillStyle='#24425f'; ctx.font='800 34px "Open Sans"'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('ATM',64,32);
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
  ctx.fillStyle='#fff'; ctx.font='800 62px "Open Sans"'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(k,64,66);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, depthTest:true, toneMapped:false }));
  sp.scale.set(1.15,1.15,1); return sp;
}
MARKERS.forEach(mk=>{
  const g = new THREE.Group();
  const discTexCv = document.createElement('canvas'); discTexCv.width=discTexCv.height=128;
  { const ctx=discTexCv.getContext('2d');
    ctx.fillStyle='#3e6db4'; ctx.fillRect(0,0,128,128);
    ctx.fillStyle='#fff'; ctx.font='800 74px "Open Sans"'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(mk.k,64,68); }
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
  const head = new THREE.Mesh(new THREE.SphereGeometry(.16,18,14), new THREE.MeshStandardMaterial({ color:C.marker, roughness:.35 }));
  head.position.y=1.05; head.castShadow=true; g.add(head);
  const sp = letterSprite(mk.k); sp.position.y=1.05; g.add(sp);
  g.position.copy(V3(mk.at[0], mk.at[1], 0));
  g.userData = { type:'marker', ref:mk, _ring:ring, _sp:sp };
  scene.add(g); pickables.push(disc, head);
  disc.userData = g.userData; head.userData = g.userData;
  mk._group = g; mk._pos = mk.at;
});

/* ============================================================ DIRECTORY / ZONES ============================================================ */
const ZONES = { north:'the northern anchor line', row:'the northern retail row', central:'the central court', west:'the western retail row', lone:'the precinct edge' };
function zoneOf(id){
  if(['b11','b09','b08','b02','b01','b0507','b04','b03'].includes(id)) return ZONES.north;
  if(['b15','b1618','b19','b20','b20a','b21','b22a','b39','b39a','b12','b12a','b12b','b13','b14','b46','b48','b49','b50','b51','b52','b54','b45','b44','b43'].includes(id)) return ZONES.row;
  if(['b23','b24','b24a','b24b','b25','b55','b56','b57'].includes(id)) return ZONES.west;
  if(['b59'].includes(id)) return 'the southern frontage';
  return ZONES.central;
}
const DEFAULT_DESC = b => `Unit ${b.num} on the reference plan, near ${zoneOf(b.id)}. Check the current store directory before visiting.`;;

const DIRECTORY = [];
BUILDINGS.forEach(b=>DIRECTORY.push({ label:b.name, sub:b.cat, badge:b.num, color:b.color, kind:'store', getPos:()=>b._pos, ref:b,
  flyDist: ['b11','b02','b08','b09','b01','b59','b26'].includes(b.id) ? 13 : 9 }));
PARCELS.forEach(p=>DIRECTORY.push({ label:p.name.replace('\n',' '), sub:p.cat, badge:'•', color:'#8fa7bd', kind:'site', getPos:()=>p._pos, ref:p, flyDist:9 }));
PRECINCTS.forEach(p=>DIRECTORY.push({ label:p.name, sub:p.cat, badge:p.id==='nupay'?'F':'+', color:'#8fa7bd', kind:'precinct', getPos:()=>p._pos, ref:p, flyDist:12 }));
DECALS.forEach(d=>DIRECTORY.push({ label:d.name, sub:d.cat, badge:'★', color:'#dc1f2e', kind:'dining', getPos:()=>d._pos, ref:d, flyDist:8 }));
OFFICES.forEach(o=>DIRECTORY.push({ label:o.name, sub:o.cat, badge:'▣', color:C.navy, kind:'office', getPos:()=>o._pos, ref:o, flyDist:7.5 }));
ATMS.forEach(a=>DIRECTORY.push({ label:'ATM', sub:'Automated teller machine', badge:'A', color:C.navy, kind:'service', getPos:()=>a, flyDist:6 }));
MARKERS.forEach(mk=>DIRECTORY.push({ label:mk.name, sub:`Legend marker ${mk.k}`, badge:mk.k, color:C.marker, kind:'entrance', getPos:()=>mk._pos, ref:mk, flyDist:8.5 }));

/* ============================================================ UI ============================================================ */
const card = document.getElementById('card'), tip = document.getElementById('tip');
const cardBadge=document.getElementById('cardBadge'), cardName=document.getElementById('cardName'),
      cardCat=document.getElementById('cardCat'), cardDesc=document.getElementById('cardDesc'), cardChips=document.getElementById('cardChips');
let selected = null, hovered = null, anim = null;

function descFor(entry, ref){
  if(ref && ref.desc) return ref.desc;
  if(entry.kind==='store') return DEFAULT_DESC(ref);
  if(entry.kind==='office') return 'Office building on the precinct edge, numbered exactly as on the official map (1611 / 1612 stands).';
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
const cardToggle = document.getElementById('cardToggle');
function expandCard(expanded) {
  card.classList.toggle('compact', !expanded);
  cardToggle.setAttribute('aria-expanded',String(expanded));
  cardToggle.setAttribute('aria-label',expanded?'Collapse location details':'Show location and route details');
}
cardToggle.onclick = () => expandCard(card.classList.contains('compact'));
function openCard(entry){
  if (parent !== window && !fromApp) expandCard(false);
  const ref = entry.ref || {};
  cardBadge.textContent = entry.badge; cardBadge.style.background = entry.color;
  cardName.textContent = entry.label; cardCat.textContent = entry.sub;
  cardDesc.textContent = descFor(entry, ref) || entry.sub;
  cardChips.innerHTML = '';
  chipsFor(entry, ref).forEach(c=>{ const el=document.createElement('span'); el.className='chip'; el.textContent=c; cardChips.appendChild(el); });
  card.classList.add('show');
}
function closeCard(){ card.classList.remove('show'); }
function dismissSelection(notify=false) {
  closeCard();
  if (selected?._capMat) selected._capMat.emissiveIntensity=0;
  selected=null;
  if (notify && parent!==window) parent.postMessage({type:'newmarket-map-dismiss'},location.origin);
}
document.getElementById('cardClose').onclick=()=>dismissSelection(true);

function flyTo(getPos, dist, dur=1.25){
  tip.style.opacity = 0;
  const p = getPos();
  const target = new THREE.Vector3(toWX(p[0]), 0, toWZ(p[1]));
  const dir = camera.position.clone().sub(controls.target).normalize();
  if(dir.y < .35) dir.y = .55; dir.normalize();
  const endPos = target.clone().add(dir.multiplyScalar(dist));
  anim = { p0:camera.position.clone(), p1:endPos, t0:controls.target.clone(), t1:target, start:performance.now(), dur:RM ? 1 : dur*1000 };
  controls.autoRotate = false;
}
function select(entry){
  openCard(entry); flyTo(entry.getPos, entry.flyDist || 7);
  if(selected && selected._capMat) selected._capMat.emissiveIntensity = 0;
  selected = entry.ref || null;
  if(selected && selected._capMat){ selected._capMat.emissive = new THREE.Color(selected.color); selected._capMat.emissiveIntensity = .18; }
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
    const el=document.createElement('button'); el.type='button'; el.className='res';
    el.innerHTML = `<span class="n" style="background:${e.color}">${e.badge}</span><span><b>${e.label}</b>&nbsp;&nbsp;<span style="opacity:.55;font-weight:500">${e.sub}</span></span>`;
    el.onclick = ()=>{ select(e); resultsEl.style.display='none'; searchEl.value=''; searchEl.blur(); };
    resultsEl.appendChild(el);
  });
  resultsEl.style.display='block';
}
searchEl.addEventListener('input', ()=>renderResults(searchEl.value));
searchEl.addEventListener('keydown', ev=>{
  if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ ev.preventDefault(); resIdx=Math.max(0,Math.min(resItems.length-1,resIdx+(ev.key==='ArrowDown'?1:-1)));
    [...resultsEl.children].forEach((c,i)=>c.classList.toggle('active', i===resIdx)); }
  else if(ev.key==='Enter' && resItems.length){ select(resItems[Math.max(0,resIdx)]); resultsEl.style.display='none'; searchEl.value=''; searchEl.blur(); }
  else if(ev.key==='Escape'){ resultsEl.style.display='none'; searchEl.blur(); }
});
document.addEventListener('pointerdown', ev=>{ if(!ev.target.closest('.searchwrap')) resultsEl.style.display='none'; });

/* ---------- legend ---------- */
const legendEl = document.getElementById('legendItems');
MARKERS.forEach(mk=>{
  const el=document.createElement('div'); el.className='lg';
  el.innerHTML = `<span class="c">${mk.k}</span><span>${mk.name}</span>`;
  el.onclick = ()=>{ const entry = DIRECTORY.find(e=>e.ref===mk); select(entry); };
  legendEl.appendChild(el);
});

/* ---------- view buttons / orbit toggle ---------- */
document.querySelectorAll('#viewSeg button').forEach(btn=>{
  btn.onclick = ()=>{
    document.querySelectorAll('#viewSeg button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    if(btn.dataset.view==='top'){ anim={ p0:camera.position.clone(), p1:new THREE.Vector3(0,33,.85), t0:controls.target.clone(), t1:new THREE.Vector3(0,0,.7), start:performance.now(), dur:RM ? 1 : 1300 }; controls.autoRotate=false; }
    else flyTo(()=>[MAPW/2, MAPH/2], 26.5, 1.3);
  };
});
const spinBtn = document.getElementById('spinBtn');
spinBtn.onclick = ()=>{ spinBtn.classList.toggle('on'); controls.autoRotate = spinBtn.classList.contains('on'); };
let idleTimer = null;
controls.addEventListener('start', ()=>{ controls.autoRotate=false; clearTimeout(idleTimer); });
controls.addEventListener('end', ()=>{ clearTimeout(idleTimer); idleTimer=setTimeout(()=>{ if(spinBtn.classList.contains('on')) controls.autoRotate=true; }, 9000); });

/* ---------- guided tour ---------- */
const TOUR = [
  { id:'b11', t:'Checkers Hyper (11)', d:'The flagship anchor — the biggest supermarket in the mall, right at the Ascot Road entrance (C).' },
  { id:'b09', t:'Dis-Chem Pharmacy (09)', d:'The mall pharmacy, between Checkers Hyper and Food Lover\u2019s Market.' },
  { id:'b08', t:"Food Lover's Market (08)", d:'Fresh-produce theatre at the northern tip, with stores 05–07 tucked under its skirt.' },
  { id:'b02', t:'Builders Warehouse (02)', d:'The DIY giant occupies the largest roofprint on the map, fronting Ring Road West.' },
  { id:'b01', t:'Virgin Active (01)', d:'The health club sits east of Builders — entrance D drops you at its door.' },
  { id:'b26', t:'Central court (stores 26–42)', d:'The heart of the mall: a cluster of specialty stores wrapped around the covered central court.' },
  { id:'b25', t:'Outdoor Warehouse (25)', d:'On the western row with stores 55–57, reached from the Heidelberg Road entrance (B).' },
  { id:'nandos', t:'Nando’s', d:'Peri-peri chicken in the 1612 office precinct, inside the eastern ring road.' },
  { id:'nupay', t:'Nupay (F)', d:'A division of Altron occupying the eastern tip of the precinct.' },
  { id:'hospital', t:'Netcare Hospital site', d:'Hospital precinct as shown by the reference plan, near entrance D.' },
  { id:'A', t:'Main entrance (A)', d:'Main entrance via Voortrekker Road — where most visits begin.' }
];
const tourBtn=document.getElementById('tourBtn'), tourCard=document.getElementById('tourCard'),
      tourT=document.getElementById('tourT'), tourD=document.getElementById('tourD');
let tourIdx=-1, tourTimer=null, tourOn=false;
function tourStep(){
  tourIdx++;
  if(tourIdx>=TOUR.length){ stopTour(); return; }
  const st=TOUR[tourIdx];
  const entry = DIRECTORY.find(e=> (e.ref && e.ref.id===st.id) || (e.badge===st.id) || (e.ref && e.ref.k===st.id));
  if(entry) select(entry);
  tourT.textContent = `${tourIdx+1}/${TOUR.length} · ${st.t}`;
  tourD.textContent = st.d;
  tourCard.classList.add('show');
  tourTimer = setTimeout(tourStep, 4200);
}
function stopTour(){ tourOn=false; tourIdx=-1; clearTimeout(tourTimer); tourCard.classList.remove('show'); tourBtn.innerHTML='▶ Guided tour'; }
tourBtn.onclick = ()=>{
  if(tourOn){ stopTour(); return; }
  tourOn=true; tourIdx=-1; tourBtn.innerHTML='■ Stop tour';
  flyTo(()=>[MAPW/2,MAPH/2], 26.5, 1.2);
  tourTimer = setTimeout(tourStep, RM ? 0 : 1400);
};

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
  else if (currentEntry) dismissSelection(true);
});
function castAt(ev){
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((ev.clientX-r.left)/r.width)*2-1, -((ev.clientY-r.top)/r.height)*2+1);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  return hits.length ? hits[0].object : null;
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
let userTouched = false;
controls.addEventListener('start', ()=>{ userTouched = true; });
let awakeUntil = performance.now()+2400;
function wakeScene(){ awakeUntil=performance.now()+(RM ? 360 : 2400); }
for(const type of ['pointerdown','pointerup','pointermove','wheel','keydown','resize','message','click','focus']) {
  addEventListener(type,wakeScene,{passive:true});
}
controls.addEventListener('change',wakeScene);
let refitRoute=null;
function resize(){
  const w=stage.clientWidth, h=stage.clientHeight;
  if(!w || !h) return;
  camera.aspect=w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h);
  if (refitRoute) { refitRoute(); return; }
  /* portrait screens: pull the camera back so the diorama still fits */
  if(!userTouched && !anim && !selected && camera.aspect < .95){
    camera.position.setLength(32 * Math.min(2.08, Math.max(1, .95/camera.aspect)));
  }
}
camera.position.set(9.5, 15.5, 16.5);
addEventListener('resize', resize); resize();

let inView = true, lastFrame = 0;
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry])=>{ inView = entry.isIntersecting; if(inView) wakeScene(); }).observe(stage);
}
const clock = new THREE.Clock();
function tick(){
  requestAnimationFrame(tick);
  const now = performance.now();
  if (document.hidden || !inView || now - lastFrame < (compactDevice ? 32 : 22)) return;
  // A stationary view shouldn't keep a phone GPU busy. Gestures, resizing,
  // keyboard actions and messages from the shopper app all resume rendering.
  if ((RM || compactDevice) && !anim && !controls.autoRotate && !tourOn && now > awakeUntil) return;
  lastFrame = now;
  const dt = Math.min(clock.getDelta(),.05), t = RM ? 0 : clock.elapsedTime;
  if(anim){
    const k = Math.min(1, (performance.now()-anim.start)/anim.dur), e = easeIO(k);
    camera.position.lerpVectors(anim.p0, anim.p1, e);
    controls.target.lerpVectors(anim.t0, anim.t1, e);
    if(k>=1) anim=null;
  }
  controls.update();
  ENH_TICKS.forEach(f=>f(RM ? 0 : dt,t));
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
    b._mesh.scale.z = lerp(b._mesh.scale.z, tgt, .18);
  });
  renderer.render(scene, camera);
  if (visitPins.length) positionVisitPins();
}

/* ---------- boot ---------- */
Promise.all([
  document.fonts.load('800 30px "Open Sans"'),
  document.fonts.load('700 30px "Open Sans"'),
  document.fonts.load('italic 800 30px "Open Sans"'),
  document.fonts.load('700 30px "Playfair Display"'),
]).catch(()=>{}).finally(()=>{
  /* rebuild every canvas texture now that fonts are ready */
  rebuildTextures();
  wakeScene();
  tick();
  resize();
  BOOT_HOOKS.forEach(f=>f());
  document.getElementById('loader').classList.add('hide');
  setTimeout(()=>{ document.getElementById('hint').style.opacity = 0; }, 9000);
});

function rebuildTextures(){
  BUILDINGS.forEach(b=>{
    b._capMat.map = buildingCapTexture(b); b._capMat.needsUpdate = true;
  });
  OFFICES.forEach(o=>{ /* redraw caps */ const capTex = shapeTexture(o.poly,(ctx)=>{
      ctx.fillStyle=C.navy; const [a,bb,c,d]=bbox(o.poly); ctx.fillRect(a-2,bb-2,(c-a)+4,(d-bb)+4);
      const [cx,cy]=centroid(o.poly);
      ctx.save(); ctx.translate(cx,cy); ctx.rotate((o.ang||0)*Math.PI/180);
      ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='800 8px "Open Sans"';  ctx.fillText(o.lines[0][0],0,o.lines[0][1]-cy);
      ctx.font='800 10px "Open Sans"'; ctx.fillText(o.lines[1][0],0,o.lines[1][1]-cy);
      ctx.restore(); });
    o._mesh.material[0].map = capTex; o._mesh.material[0].needsUpdate = true; });
}



/* ============================================================ ENHANCEMENTS · WORLD ============================================================ */
const RM = new URLSearchParams(location.search).get('motion') === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { night:false, traffic:!RM && !compactDevice, trees:false };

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

/* ---------- walkway network (the dotted paths on the artwork) ---------- */
const WN = {
  eA:[1195,500], eB:[114,508], eC:[327,407], eD:[1367,517], eE:[887,265],
  aA1:[1140,555], aA2:[1090,625], aA3:[1045,700],
  d1:[1300,600], d2:[1230,650],
  k1:[1060,580], k2:[990,630], k3:[920,700], k4:[850,745], k5:[750,775], k6:[650,760], k7:[560,730], k8:[480,700], k9:[420,660],
  n1:[700,487], n2:[620,500], n3:[540,515], n4:[470,540], n5:[400,570],
  cB1:[350,440], cB2:[370,478],
  eE1:[845,300], eE2:[790,380], eE3:[780,445],
  m1:[500,620],
  b1:[180,555], b2:[240,585],
  wc1:[170,570], wc2:[230,620], wc3:[280,680], wc4:[320,730],
  s1:[470,695], s2:[560,700], s3:[660,700], s4:[760,700], s5:[850,720]
};
const WE = [
  ['eA','aA1'],['aA1','aA2'],['aA2','aA3'],['aA3','k3'],
  ['eD','d1'],['d1','d2'],['d2','aA2'],
  ['k1','k2'],['k2','k3'],['k3','k4'],['k4','k5'],['k5','k6'],['k6','k7'],['k7','k8'],['k8','k9'],
  ['k1','aA1'],['aA3','k4'],
  ['s1','s2'],['s2','s3'],['s3','s4'],['s4','s5'],['k3','s5'],['k9','s1'],
  ['n1','n2'],['n2','n3'],['n3','n4'],['n4','n5'],
  ['n1','k1'],
  ['n5','m1'],['m1','k9'],['m1','k8'],
  ['eB','b1'],['b1','b2'],['b2','n5'],
  ['eB','wc1'],['wc1','wc2'],['wc2','wc3'],['wc3','wc4'],['wc4','s1'],
  ['eC','cB1'],['cB1','cB2'],['cB2','n4'],
  ['eE','eE1'],['eE1','eE2'],['eE2','eE3'],['eE3','n1']
];
const walkMat = new THREE.LineDashedMaterial({ color:0x4a6076, dashSize:.22, gapSize:.3, transparent:true, opacity:.45, toneMapped:false });
WE.forEach(([a,b])=>{
  const A=WN[a], B=WN[b];
  const g=new THREE.BufferGeometry().setFromPoints([V3(A[0],A[1],.075), V3(B[0],B[1],.075)]);
  const l=new THREE.Line(g, walkMat); l.computeLineDistances(); scene.add(l);
});

function routePath(fromKey, toPos){
  const adj={}; WE.forEach(([a,b])=>{ (adj[a]=adj[a]||[]).push(b); (adj[b]=adj[b]||[]).push(a); });
  const dist={}, prev={}, Q=new Set(Object.keys(WN));
  Object.keys(WN).forEach(k=>dist[k]=1e9); dist[fromKey]=0;
  while(Q.size){
    let u=null; Q.forEach(k=>{ if(u===null||dist[k]<dist[u]) u=k; });
    Q.delete(u);
    (adj[u]||[]).forEach(v=>{
      if(!Q.has(v)) return;
      const d=dist[u]+Math.hypot(WN[v][0]-WN[u][0], WN[v][1]-WN[u][1]);
      if(d<dist[v]){ dist[v]=d; prev[v]=u; }
    });
  }
  let best=null, bd=1e9;
  Object.keys(WN).forEach(k=>{
    const hop=Math.hypot(WN[k][0]-toPos[0], WN[k][1]-toPos[1]);
    if(dist[k]<1e8 && dist[k]+hop*1.15<bd){ bd=dist[k]+hop*1.15; best=k; }
  });
  const path=[]; let k=best;
  while(k){ path.unshift(WN[k]); k=prev[k]; }
  path.push(toPos);
  return path;
}

/* ---------- routing overlay ---------- */
let routeObjs=[], routeDots=[], routeCurve=null, routeRing=null, routeMat=null, routeCenter=null, routeLen=0;
const routeDotTex = glowTexture('#ffd85e');
function clearRoute(){
  refitRoute=null;
  routeObjs.forEach(o=>{
    scene.remove(o);
    if (!o.isSprite) o.geometry?.dispose();
    o.material?.dispose();
  }); routeObjs=[]; routeDots=[]; routeCurve=null; routeRing=null; routeMat=null; routeCenter=null; routeLen=0;
  const ri=document.getElementById('routeInfo'); if(ri) ri.textContent='';
}
function drawRoute(fromKey, entry, shared){
  clearRoute();
  const aligned = Array.isArray(shared?.points) && shared.points.length >= 2 && shared.points.length <= 256 &&
    shared.points.every(validPoint);
  const pts=aligned ? shared.points.map(([x,y])=>[x*MAPW,y*MAPH]) : routePath(fromKey, entry.getPos());
  const wp=pts.map(p=>V3(p[0],p[1],.11));
  routeCurve=new THREE.CatmullRomCurve3(wp,false,'catmullrom',.3);
  // The line is a schematic overlay, like the one on the reference plan.
  // Give it a contrasting edge so it remains visible over parking and roofs.
  for (const [width,color,order] of [[.125,0xffffff,9],[.08,0x086b64,10]]) {
    const geometry = new THREE.TubeGeometry(routeCurve,Math.max(64,pts.length*6),width,6,false);
    const material = new THREE.MeshBasicMaterial({color,transparent:true,opacity:.96,depthTest:false,depthWrite:false,toneMapped:false});
    const line = new THREE.Mesh(geometry,material);
    line.renderOrder=order;
    scene.add(line); routeObjs.push(line);
    if (order===10) routeMat=material;
  }
  const end=wp[wp.length-1];
  routeRing=new THREE.Mesh(new THREE.RingGeometry(.4,.52,40),
    new THREE.MeshBasicMaterial({ color:0xe68900, transparent:true, opacity:1, depthTest:false, depthWrite:false, side:THREE.DoubleSide, toneMapped:false }));
  routeRing.renderOrder=11;
  routeRing.rotation.x=-Math.PI/2; routeRing.position.set(end.x,.14,end.z);
  scene.add(routeRing); routeObjs.push(routeRing);
  for(let i=0;i<3;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:routeDotTex, transparent:true, depthTest:false, depthWrite:false, toneMapped:false }));
    sp.renderOrder=12;
    sp.scale.set(.46,.46,1); scene.add(sp); routeObjs.push(sp); routeDots.push({ sp, t:i/3 });
  }
  routeLen=routeCurve.getLength();
  let ax=0, ay=0; pts.forEach(p=>{ ax+=p[0]; ay+=p[1]; });
  routeCenter=[ax/pts.length, ay/pts.length];
  const lenM = routeLen/S*.25;                        /* ≈0.25 m per map pixel */
  const mins = aligned && Number.isFinite(shared.minutes) ? shared.minutes : Math.max(1, Math.round(lenM/80));
  const ri=document.getElementById('routeInfo');
  if(ri) ri.textContent = `≈ ${mins} min walk`;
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
const TREE_ZONES=[
  [[380,140],[880,150],[880,205],[380,215]],
  [[1478,120],[1534,120],[1534,470],[1478,470]],
  [[350,880],[1020,880],[1020,1050],[350,1050]],
  [[950,815],[1090,815],[1090,872],[950,872]],
  [[30,540],[150,540],[150,700],[30,700]],
  [[1490,600],[1534,600],[1534,780],[1490,780]]
];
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
  for(let i=0;i<16;i++){
    const u=Math.random(), v=Math.random();
    const px=zone[0][0]+(zone[1][0]-zone[0][0])*u;
    const py=zone[0][1]+(zone[3][1]-zone[0][1])*v;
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
if(!RM){
  ROAD_CURVES.forEach(({curve,w},ri)=>{
    const len=curve.getLength();
    const n=Math.min(5, Math.max(1, Math.round(len/6)));
    for(let k=0;k<n;k++){
      const car=new THREE.Group();
      const col=CAR_COLORS[(ri*7+k)%CAR_COLORS.length];
      const body=new THREE.Mesh(new THREE.BoxGeometry(.5,.15,.26),
        new THREE.MeshStandardMaterial({ color:col, roughness:.4, metalness:.3 }));
      body.position.y=.1; body.castShadow=true; car.add(body);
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
  BOARD_TOP_MAT.color.set(on? 0x232c3a:0xfdfdfc);
  BOARD_SIDE_MAT.color.set(on? 0x141b28:0xe4e9f0);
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
  roadMat.color.set(on? 0x3a4458:0x2d2d2d);
  arrowMat.color.set(on? 0x9db4d8:0x2d2d2d);
  walkMat.color.set(on? 0x6b83b8:0x4a6076); walkMat.opacity=on? .6:.45;
  lampGroup.visible=on;
  carGroup.children.forEach(c=> c.userData.lights.forEach(s=> s.visible=on));
  document.getElementById('tbNight').classList.toggle('on',on);
  document.getElementById('tbNight').setAttribute('aria-pressed',String(on));
}

/* ---------- compass ---------- */
const compassNeedle=document.getElementById('compassNeedle');
ENH_TICKS.push(()=>{
  const deg=THREE.MathUtils.radToDeg(controls.getAzimuthalAngle());
  compassNeedle.setAttribute('transform',`rotate(${deg.toFixed(1)} 23 23)`);
});
/* ============================================================ ENHANCEMENTS · UI ============================================================ */
document.getElementById('tbTraffic').classList.toggle('on',state.traffic);
const tbNight=document.getElementById('tbNight'), tbTraffic=document.getElementById('tbTraffic'),
      tbTrees=document.getElementById('tbTrees'), tbPhoto=document.getElementById('tbPhoto'),
      tbFull=document.getElementById('tbFull'), dirBtn=document.getElementById('dirBtn'),
      drawer=document.getElementById('drawer'), dList=document.getElementById('dList'),
      dCount=document.getElementById('dCount'), routeRow=document.getElementById('routeRow'),
      routeSel=document.getElementById('routeSel');

let toastTimer=null;
function toast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'), 2400);
}

/* ---------- toolbar ---------- */
const mapTheme = matchMedia('(prefers-color-scheme: dark)');
function followMapTheme() {
  const theme = new URLSearchParams(location.search).get('theme');
  const night = theme ? theme === 'dark' : mapTheme.matches;
  if (state.night === night) return;
  collectNightTints();
  setNight(night);
}
BOOT_HOOKS.push(followMapTheme);
mapTheme.addEventListener('change', followMapTheme);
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
  if(document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.()?.catch(()=>{});
};

/* ---------- directory drawer ---------- */
const ANCHOR_IDS=new Set(['b11','b02','b08','b09','b01','b59','b26']);
function kindOf(e){
  if(e.kind==='store') return ANCHOR_IDS.has(e.ref.id)? 'anchor':'store';
  if(e.kind==='site'||e.kind==='precinct'||e.kind==='office') return 'development';
  return e.kind;                                   /* dining / entrance / service */
}
const FILTERS=[['all','All'],['anchor','Anchors'],['store','Stores'],['dining','Dining'],['entrance','Entrances'],['development','Development'],['service','Services']];
let curFilter='all';
const GROUP_LABEL={anchor:'Anchors', dining:'Dining & cafés', store:'Stores', entrance:'Entrances & landmarks', development:'Development & offices', service:'Services'};
function dItemEl(e){
  const el=document.createElement('button'); el.type='button'; el.className='dItem';
  el.innerHTML=`<span class="n" style="background:${e.color}">${e.badge}</span>
    <span><div class="nm">${e.label}</div><div class="sb">${e.sub}</div></span>`;
  el.onclick=()=>{ select(e); drawer.classList.remove('open'); };
  return el;
}
function renderDrawer(){
  dList.innerHTML='';
  const items=DIRECTORY.filter(e=> curFilter==='all' || kindOf(e)===curFilter);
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
  b.onclick=()=>{ curFilter=k; [...dFilters.children].forEach(c=>c.classList.remove('on')); b.classList.add('on'); renderDrawer(); };
  document.getElementById('dFilters').appendChild(b);
});
dCount.textContent=`${DIRECTORY.length} places`;
renderDrawer();
dirBtn.onclick=()=>{ drawer.classList.toggle('open'); };
document.getElementById('dClose').onclick=()=>{ drawer.classList.remove('open'); };

/* ---------- card: route from entrance ---------- */
let currentEntry=null;
const _select=select;
select=function(entry){
  clearVisitPins();
  _select(entry); currentEntry=entry;
  if (!fromApp && !tourOn && parent !== window) {
    parent.postMessage({type:'newmarket-map-selection', entry:mapEntry(entry)},location.origin);
  }
  clearRoute();
  const routable=entry && ['store','site','precinct','dining','office'].includes(entry.kind);
  routeRow.style.display=routable? 'flex':'none';
  if(!routable){ clearRoute(); }
  else { routeSel.value=''; document.getElementById('routeInfo').textContent=''; }
};
const _closeCard=closeCard;
closeCard=function(){ _closeCard(); clearRoute(); currentEntry=null; };
function previewRoute(shared) {
  const k=routeSel.value;
  if(!k||!currentEntry){ clearRoute(); return; }
  drawRoute('e'+k, currentEntry, shared);
  if(routeCenter){
    refitRoute=()=>{
      const d = Math.max(10, routeLen * 1.65 + 4) * Math.max(1, .96/camera.aspect);
      flyTo(()=>routeCenter, Math.min(65,d), .68);
    };
    refitRoute();
  }
  if (!fromApp) toast(`Estimated route from Entrance ${k}`);
}
routeSel.onchange=()=>{
  if (parent !== window && currentEntry) {
    parent.postMessage({type:'newmarket-map-start',gate:routeSel.value,entry:mapEntry(currentEntry)},location.origin);
    expandCard(false);
  }
  previewRoute();
};

/* ---------- guided tour: progress dots + prev/next ---------- */
const tProg=document.getElementById('tProg');
const _tourStep=tourStep;
tourStep=function(){ _tourStep(); tProg.innerHTML=TOUR.map((_,i)=>`<i class="${i===tourIdx?'on':''}"></i>`).join(''); };
document.getElementById('tPrev').onclick=()=>{ if(!tourOn) return; tourIdx-=2; if(tourIdx<-1) tourIdx=-1; tourStep(); };
document.getElementById('tNext').onclick=()=>{ if(tourOn) tourStep(); };

/* ---------- cinematic intro ---------- */
let introFinished=RM || !!location.hash.match(/s=/);
function startIntro(){
  if(introFinished || parent !== window) return;
  camera.position.set(-21, 26, 28);
  controls.target.set(0, 0, 2.2);
  anim={ p0:camera.position.clone(), p1:new THREE.Vector3(9.5,15.5,16.5),
         t0:controls.target.clone(), t1:new THREE.Vector3(0,0,.4),
         start:performance.now(), dur:3400 };
  controls.autoRotate=false;
  const t0=performance.now();
  ENH_TICKS.push(function introTick(){
    if(introFinished) return;
    if(performance.now()-t0>3700){
      introFinished=true;
      if(!userTouched) controls.autoRotate=spinBtn.classList.contains('on');
    }
  });
}
controls.addEventListener('start', ()=>{ if(!introFinished){ introFinished=true; anim=null; } });
BOOT_HOOKS.push(startIntro);

/* ---------- deep link (#s=26 or #s=A) ---------- */
BOOT_HOOKS.push(()=>{
  const m=location.hash.match(/s=([^&]+)/);
  if(!m) return;
  const key=decodeURIComponent(m[1]).trim().toLowerCase();
  const e=DIRECTORY.find(d=> (d.badge+'').toLowerCase()===key) ||
          DIRECTORY.find(d=> d.ref && d.ref.num && d.ref.num.toLowerCase()===key) ||
          DIRECTORY.find(d=> key.length>2 && d.label.toLowerCase().includes(key));
  if(e) setTimeout(()=>select(e), 700);
});

/* ---------- keyboard shortcuts ---------- */
document.addEventListener('keydown', ev=>{
  const tag=(ev.target.tagName||'').toLowerCase();
  if(tag==='input'||tag==='select'||tag==='textarea') return;
  if(ev.key==='/'){ ev.preventDefault(); searchEl.focus(); return; }
  if(ev.key==='Escape'){ closeCard(); drawer.classList.remove('open'); return; }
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

// The parent sends only normalized public plan coordinates and store labels.
// Keep each stop aligned with its reference point even as the shopper orbits.
const visitLayer=document.getElementById('visitMarkers');
let visitPins=[];
const validPoint=pair=>Array.isArray(pair) && pair.length===2 && pair.every(n=>Number.isFinite(n) && n>=0 && n<=1);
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
  dismissSelection();
  clearVisitPins();
  const line=visit.points.filter(([x,y],i,points)=>!i || x!==points[i-1][0] || y!==points[i-1][1]);
  if (line.length>1) drawRoute(null,null,{points:line});
  const points=[];
  function addPin([x,y],label,store){
    const button=document.createElement(store?'button':'span');
    button.textContent=label;
    button.hidden=true;
    if(store){
      button.type='button';
      button.setAttribute('aria-label',`Stop ${store.number}, ${store.name}`);
      button.onclick=()=>parent.postMessage({type:'newmarket-map-visit-stop',id:store.id},location.origin);
    }
    const world=V3(x*MAPW,y*MAPH,.18);
    visitLayer.append(button);
    visitPins.push({button,world});
    points.push(world);
  }
  for(const pin of visit.pins) addPin(pin.point,pin.number,pin);
  if(line.length && /^[A-E]$/.test(visit.gate)) addPin(line[0],visit.gate);
  const bounds=new THREE.Box3().setFromPoints([...points,...line.map(([x,y])=>V3(x*MAPW,y*MAPH,.11))]);
  const centre=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3());
  refitRoute=()=>{
    const span=Math.max((size.x+2.2)/Math.max(.35,camera.aspect),size.z+3);
    const distance=Math.max(8,Math.min(66,span/Math.tan(camera.fov*Math.PI/360)*.71));
    const offset=new THREE.Vector3(.12,1,.56).setLength(distance);
    controls.autoRotate=false;
    spinBtn.classList.remove('on');
    anim={p0:camera.position.clone(),p1:centre.clone().add(offset),t0:controls.target.clone(),t1:centre,start:performance.now(),dur:RM?1:640};
  };
  refitRoute();
}
const mapEntry = entry => ({name:entry.label, unit:entry.badge, kind:entry.kind, entrance:entry.ref?.k || ''});
let fromApp = false;
if (parent !== window) {
  document.documentElement.classList.add('embedded');
  addEventListener('message', event => {
    if (event.source !== parent || event.origin !== location.origin) return;
    const message = event.data;
    if (message?.type === 'newmarket-map-clear') {
      dismissSelection();
      clearVisitPins();
      return;
    }
    if (message?.type === 'newmarket-map-visit') return showVisit(message.visit);
    if (message?.type !== 'newmarket-map-focus') return;
    const entry = DIRECTORY.find(item => item.label === message.name && item.badge === message.unit &&
      item.kind === message.kind && (item.ref?.k || '') === message.entrance);
    if (!entry) return;
    if (tourOn) stopTour();
    fromApp = true;
    try {
      select(entry);
      if (['store','site','precinct','dining','office'].includes(entry.kind) &&
          ['A','B','C','D','E'].includes(message.routeStart)) {
        routeSel.value = message.routeStart;
        previewRoute(message.route);
      }
    } finally { fromApp = false; }
  });
  BOOT_HOOKS.push(() => parent.postMessage({type:'newmarket-map-ready', entries:DIRECTORY.map(mapEntry)},location.origin));
}
if (RM) document.documentElement.classList.add('reduced-motion');

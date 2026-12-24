import { DECALS, MAKRO } from './g1-landmarks.js';

/* ============================================================
   MALL AT NEWMARKET — geometry rebuilt 1:1 from the official
   2026 store plan (mall-at-newmarket-shopper.vercel.app, svg
   .site-drawing, "52 places on the 2026 plan").
   Coordinate space: 1500 x 1060 map units, y pointing DOWN.
   Transform: X=(x-936.5)*1.4+750  Y=(y-270)*1.4+500
   ============================================================ */
const MAPW = 1500, MAPH = 1060, S = 0.0205;            // world scale
const toWX = x => (x - MAPW/2) * S;
const toWZ = y => (y - MAPH/2) * S;

/* official brand colours — CI Brand Guide 2023 (Pantone-accurate) */
const CI = { navy:'#364a59', teal:'#42c0bb', coral:'#f2634b', tan:'#d5c296', grey:'#afb2b3' };

/* palette (plot zoning colours from the 2026 plan) */
const C = {
  mint:'#a9dcc3', coral:'#e9837d', teal:'#2f877f', green:'#3fa53e',
  crimson:'#bd1645', red:'#dc1f2e', gold:'#efb03f', lblue:'#7fb4e4',
  navy:'#314f7c', purple:'#9a5c9e', road:'#2d2d2d', line:'#243b57',
  marker:'#3e6db4', board:'#fdfdfc'
};

/* ---------- the 16 official store categories (Building Brochure) ---------- */
const CATS = [
  {'id':'grocery',  label:'Groceries & Department',  color:'#3fa53e'},
  {'id':'food',     label:'Food & Restaurants',      color:'#f2634b'},
  {'id':'cloth',    label:'Clothing & Shoes',        color:'#2aa8a3'},
  {'id':'beauty',   label:'Health & Beauty',         color:'#c04f8c'},
  {'id':'bank',     label:'Banks & Financial',       color:'#364a59'},
  {'id':'elec',     label:'Electronic & Cellular',   color:'#7a5cc6'},
  {'id':'home',     label:'Home & Furniture',        color:'#5b6ec9'},
  {'id':'sport',    label:'Sports & Outdoor',        color:'#3d9bd1'},
  {'id':'hard',     label:'Hardware',                color:'#a9803e'},
  {'id':'books',    label:'Books & Stationery',      color:'#d99a2b'},
  {'id':'spec',     label:'Speciality',              color:'#efb03f'},
  {'id':'specfood', 'label':'Speciality Food',         color:'#7d9435'},
  {'id':'fashion',  label:'Fashion & Jewellery',     color:'#d16a9e'},
  {'id':'liquor',   label:'Liquor',                  color:'#8f2d3c'},
  {'id':'auto',     label:'Cars & Tyres',            color:'#647079'},
  {'id':'service',  label:'Service & Vacant',        color:'#8a97a3'}
];
const CAT = Object.fromEntries(CATS.map(c=>[c.id,c]));

/* mall facts (official) */
const GLA = '43 776,65 m²';
const TRADING = [
  ['Monday – Friday','9:00 – 18:00'],
  ['Saturday','9:00 – 17:00'],
  ['Sunday & Public Holidays','9:00 – 15:00']
];

/* ---------- buildings: traced 1:1 from the 2026 store plan ---------- */
const BUILDINGS = [
  {'id':'b1', num:'1', 'name':"Virgin Active", 'catId':'beauty', 'color':'#e9837d', h:1.35, 'ang':-8,
   label:{type:'brand', 'brand':'active'},
   desc:"Health club at the eastern end of the northern line, with the main parking field (A) right at its door.",
   poly:[[1191.7, 459.4],[1293.9, 504.2],[1305.1, 476.2],[1313.5, 480.4],[1321.9, 460.8],[1313.5, 458.0],[1324.7, 431.4],[1222.5, 388.0]]},
  {'id':'b9', num:'9', 'name':"Dis-Chem", 'catId':'beauty', 'color':'#9fc2ea', h:1.6, 'ang':-55,
   label:{type:'brand', 'brand':'dischem'},
   desc:"Pharmacy and health-market anchor on the north-western walk.",
   poly:[[677.9, 446.8],[659.7, 456.6],[612.1, 442.6],[574.3, 372.6],[577.1, 371.2],[574.3, 367.0],[592.5, 358.6],[591.1, 355.8],[633.1, 333.4],[683.5, 427.2]]},
  {'id':'b8', num:'8', 'name':"Food Lover's Market", 'catId':'grocery', 'color':'#b7ddc6', h:2.2, 'ang':-35,
   label:{type:'brand', 'brand':'foodlovers'},
   desc:"Fresh-market anchor with produce, deli and bakery halls at the north-western corner of the retail core.",
   poly:[[784.3, 441.2],[738.1, 465.0],[677.9, 446.8],[683.5, 427.2],[640.1, 347.4],[735.3, 295.6],[798.3, 410.4]]},
  {'id':'b8B', num:'8B', 'name':"Store 8B", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Annexe unit of the Food Lover\u2019s Market block.",
   poly:[[718.5, 452.4],[719.9, 444.0],[735.3, 435.6],[747.9, 460.8],[738.1, 465.0],[711.5, 458.0],[714.3, 451.0]]},
  {'id':'b3', num:'3', 'name':"PEP", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'PEP', 'color':'#ffffff', size:18, weight:800},
   desc:"Value fashion and homeware at the eastern end of the central court.",
   poly:[[848.7, 397.8],[844.5, 400.6],[822.1, 453.8],[862.7, 470.6],[883.7, 462.2]]},
  {'id':'b2', num:'2', 'name':"Builders Warehouse", 'catId':'hard', 'color':'#b7ddc6', h:2.2, 'ang':-12,
   label:{type:'brand', 'brand':'builders'},
   desc:"The home-improvement anchor \u2014 \u201cHome improvement A to Z\u201d \u2014 filling the entire north-eastern wing with hardware, build and garden.",
   poly:[[925.7, 442.6],[1120.3, 523.8],[1176.3, 500.0],[1223.9, 385.2],[920.1, 255.0],[868.3, 369.8],[841.7, 385.2],[883.7, 462.2]]},
  {'id':'b4', num:'4', 'name':"Rochester", 'catId':'home', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Rochester', 'color':'#ffffff', size:14, weight:700},
   desc:"Furniture and d\u00e9cor showroom beside the Checkers court.",
   poly:[[844.5, 400.6],[823.5, 362.8],[789.9, 381.0],[805.3, 409.0],[791.3, 441.2],[822.1, 453.8]]},
  {'id':'bPOD', num:'POD', 'name':"WeBuyCars Pod", 'catId':'auto', 'color':'#a9c8e8', h:1.05, 'ang':-20,
   label:{type:'text', 'text':'WE BUY\nCARS', 'color':'#101010', size:11, weight:800},
   desc:"Car-buying pod in the eastern parking field \u2014 sell your car without leaving the mall.",
   poly:[[927.1, 523.8],[942.5, 551.8],[973.3, 535.0],[959.3, 507.0]]},
  {'id':'b12A', num:'12A', 'name':"Refinery", 'catId':'cloth', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Refinery', 'color':'#ffffff', size:10, weight:700},
   desc:"Fashion retailer \u2014 the compact unit at the heart of the northern strip.",
   poly:[[620.5, 481.8],[610.7, 487.4],[605.1, 474.8],[607.9, 463.6],[619.1, 466.4],[623.3, 473.4]]},
  {'id':'b13', num:'13', 'name':"Verimark", 'catId':'spec', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Verimark', 'color':'#ffffff', size:10, weight:700},
   desc:"Gadgets and as-seen-on-TV specialist (store 13).",
   poly:[[596.7, 493.0],[610.7, 487.4],[605.1, 474.8],[591.1, 483.2]]},
  {'id':'b12', num:'12', 'name':"Jamal's Moroccan Barber", 'catId':'beauty', 'color':'#bdd0e8', h:0.8, 'ang':-27,
   label:{type:'text', 'text':'Jamal\'s', 'color':'#ffffff', size:10, weight:700},
   desc:"Barber shop on the northern strip (store 12).",
   poly:[[578.5, 460.8],[584.1, 470.6],[593.9, 466.4],[595.3, 459.4],[586.9, 456.6]]},
  {'id':'b12B', num:'12B', 'name':"African Bank", 'catId':'bank', 'color':'#bdd0e8', h:0.8, 'ang':-30,
   label:{type:'text', 'text':'African Bank', 'color':'#ffffff', size:10, weight:700},
   desc:"African Bank branch on the Checkers-side retail strip.",
   poly:[[607.9, 463.6],[595.3, 459.4],[593.9, 466.4],[584.1, 470.6],[591.1, 483.2],[605.1, 474.8]]},
  {'id':'b4142', num:'41-42', 'name':"Stores 41 \u2013 42", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Large vacant restaurant block on Court 2 \u2014 kept numbered on the official 2026 plan.",
   poly:[[669.5, 602.2],[637.3, 543.4],[577.1, 577.0],[607.9, 635.8]]},
  {'id':'b43', num:'43', 'name':"Panarottis", 'catId':'food', 'color':'#e9837d', h:0.95, 'ang':-30,
   label:{type:'text', 'text':'Panarottis', 'color':'#c8102e', size:13, weight:800},
   desc:"Italian pasta and pizza place \u2014 store 43 on the dining terrace.",
   poly:[[578.5, 521.0],[572.9, 523.8],[570.1, 529.4],[560.3, 535.0],[565.9, 544.8],[561.7, 547.6],[577.1, 577.0],[609.3, 558.8],[607.9, 554.6],[603.7, 556.0],[586.9, 526.6],[582.7, 529.4]]},
  {'id':'b', num:'', 'name':"Vacant unit", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-24,
   desc:"Vacant unit within the mall podium, shown grey on the official 2026 plan.",
   poly:[[550.5, 551.8],[546.3, 543.4],[549.1, 535.0],[571.5, 522.4],[572.9, 523.8],[570.1, 529.4],[560.3, 535.0],[565.9, 544.8]]},
  {'id':'b', num:'', 'name':"Vacant unit", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Vacant unit within the mall podium, shown grey on the official 2026 plan.",
   poly:[[540.7, 554.6],[532.3, 558.8],[526.7, 549.0],[526.7, 546.2],[533.7, 542.0]]},
  {'id':'b36', num:'36', 'name':"Mugg & Bean", 'catId':'food', 'color':'#e9837d', h:0.95, 'ang':-30,
   label:{type:'text', 'text':'Mugg & Bean', 'color':'#5c3a21', size:12, weight:800},
   desc:"All-day caf\u00e9-restaurant famous for giant muffins (store 36).",
   poly:[[535.1, 574.2],[532.3, 567.2],[515.5, 551.8],[479.1, 571.4],[483.3, 581.2],[474.9, 585.4],[479.1, 595.2],[470.7, 600.8],[476.3, 612.0],[495.9, 600.8],[498.7, 606.4],[526.7, 591.0],[518.3, 582.6]]},
  {'id':'b45', num:'45', 'name':"MTN", 'catId':'elec', 'color':'#c6e4d2', h:0.85, 'ang':-22,
   label:{type:'text', 'text':'MTN', 'color':'#1f4b76', size:15, weight:800},
   desc:"MTN store in the heart of the central courts (store 45).",
   poly:[[605.1, 508.4],[617.7, 532.2],[631.7, 525.2],[619.1, 502.8]]},
  {'id':'b44', num:'44', 'name':"Eagle Clothing", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Eagle Clothing', 'color':'#ffffff', size:12, weight:800},
   desc:"Value clothing retailer (store 44).",
   poly:[[600.9, 550.4],[614.9, 543.4],[616.3, 544.8],[627.5, 539.2],[628.9, 540.6],[633.1, 537.8],[634.5, 539.2],[638.7, 537.8],[631.7, 525.2],[617.7, 532.2],[605.1, 508.4],[582.7, 518.2]]},
  {'id':'bBW', num:'BW', 'name':"Baywash Car Wash", 'catId':'service', 'color':'#9fc2ea', h:1.2, 'ang':-18,
   label:{type:'text', 'text':'Bay Wash', 'color':'#1b4a7a', size:13, weight:800},
   desc:"Drive-in car wash on the western edge of the mall, right off the Voortrekker loop.",
   poly:[[253.7, 476.2],[281.7, 529.4],[355.9, 490.2],[327.9, 435.6]]},
  {'id':'b62', num:'62', 'name':"Pick n Pay Clothing", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'pcknPay', 'color':'#0069b4', size:12, weight:800},
   desc:"Value clothing and footwear (store 62).",
   poly:[[619.1, 717.0],[605.1, 690.4],[592.5, 686.2],[589.7, 682.0],[532.3, 714.2],[543.5, 736.6],[570.1, 743.6]]},
  {'id':'b63', num:'63', 'name':"Woolworths", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-20,
   label:{type:'brand', 'brand':'woolworths'},
   desc:"Woolworths \u2014 food, fashion and home (store 63), the flagship of the south-eastern court.",
   poly:[[574.3, 654.0],[589.7, 683.4],[532.3, 714.2],[521.1, 694.6],[540.7, 684.8],[535.1, 675.0]]},
  {'id':'b37', num:'37', 'name':"Yuppiechef", 'catId':'spec', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'yuppiechef', 'color':'#ffffff', size:12, weight:800},
   desc:"Kitchen and homeware specialist (store 37).",
   poly:[[564.5, 621.8],[546.3, 586.8],[505.7, 607.8],[521.1, 638.6],[536.5, 630.2],[539.3, 634.4]]},
  {'id':'b38', num:'38', 'name':"Mr Price Sport", 'catId':'sport', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'mrp sport', 'color':'#e4002b', size:12, weight:800},
   desc:"Sportswear and footwear (store 38).",
   poly:[[579.9, 649.8],[564.5, 621.8],[539.3, 634.4],[536.5, 630.2],[521.1, 638.6],[522.5, 641.4],[518.3, 642.8],[535.1, 675.0]]},
  {'id':'b26', num:'26', 'name':"Goldrush Bingo", 'catId':'spec', 'color':'#314f7c', h:1.5, 'ang':-22,
   label:{type:'brand', 'brand':'goldrush'},
   desc:"Goldrush Bingo arena \u2014 the big dark hall of Court 1, right in the heart of the mall.",
   poly:[[530.9, 677.8],[511.3, 641.4],[508.5, 642.8],[501.5, 630.2],[484.7, 638.6],[479.1, 630.2],[476.3, 631.6],[474.9, 628.8],[477.7, 626.0],[473.5, 619.0],[416.1, 649.8],[428.7, 675.0],[432.9, 672.2],[486.1, 687.6],[491.7, 697.4]]},
  {'id':'b34A', num:'34A', 'name':"Sheet Street", 'catId':'home', 'color':'#c6e4d2', h:0.85, 'ang':-27,
   label:{type:'text', 'text':'Sheet Street', 'color':'#f08020', size:11, weight:800},
   desc:"Homeware from the Mr Price group (store 34A).",
   poly:[[446.9, 627.4],[432.9, 600.8],[462.3, 585.4],[474.9, 609.2],[470.7, 610.6],[472.1, 614.8]]},
  {'id':'b34', num:'34', 'name':"Miladys", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Miladys', 'color':'#1c1c1c', size:13, weight:800},
   desc:"Womenswear (store 34).",
   poly:[[409.1, 630.2],[420.3, 624.6],[413.3, 612.0],[432.9, 600.8],[446.9, 627.4],[445.5, 628.8],[448.3, 633.0],[418.9, 648.4]]},
  {'id':'b31A', num:'31A', 'name':"Bruchs Biltong", 'catId':'specfood', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Bruchs', 'color':'#6b4226', size:10, weight:700},
   desc:"Biltong and dried meats (store 31A).",
   poly:[[399.3, 649.8],[400.7, 645.6],[392.3, 631.6],[382.5, 637.2],[379.7, 644.2]]},
  {'id':'b30', num:'30', 'name':"Wimpy", 'catId':'food', 'color':'#e9837d', h:0.95, 'ang':-22,
   label:{type:'brand', 'brand':'wimpy'},
   desc:"Family diner (store 30) on the south-western walk.",
   poly:[[428.7, 675.0],[423.1, 693.2],[375.5, 679.2],[382.5, 659.6],[406.3, 666.6],[410.5, 654.0],[416.1, 649.8]]},
  {'id':'b31', num:'31', 'name':"Osman's Optical", 'catId':'beauty', 'color':'#bdd0e8', h:0.8, 'ang':-16,
   label:{type:'text', 'text':'Osman\'s', 'color':'#4e5d7c', size:10, weight:700},
   desc:"Optometry practice (store 31).",
   poly:[[376.9, 655.4],[379.7, 644.2],[410.5, 654.0],[406.3, 666.6],[382.5, 659.6],[382.5, 656.8]]},
  {'id':'b29', num:'29', 'name':"Romans Pizza", 'catId':'food', 'color':'#e9837d', h:0.95, 'ang':-30,
   label:{type:'text', 'text':'Romans', 'color':'#c8102e', size:11, weight:800},
   desc:"Take-away pizza (store 29).",
   poly:[[442.7, 698.8],[423.1, 693.2],[428.7, 675.0],[432.9, 672.2],[449.7, 676.4]]},
  {'id':'b28', num:'28', 'name':"RocoMamas", 'catId':'food', 'color':'#e9837d', h:0.95, 'ang':-16,
   label:{type:'text', 'text':'RocoMamas', 'color':'#1c1c1c', size:11, weight:800},
   desc:"Smash burgers and ribs \u2014 the trendy grill of the southern walk (store 28).",
   poly:[[445.5, 700.2],[452.5, 677.8],[486.1, 687.6],[491.7, 697.4],[473.5, 708.6]]},
  {'id':'b35', num:'35', 'name':"Flour & Faith Home Industry", 'catId':'specfood', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Flour & Faith', 'color':'#7d9435', size:10, weight:700},
   desc:"Home-industry bakery with treats (store 35).",
   poly:[[480.5, 574.2],[462.3, 585.4],[470.7, 600.8],[479.1, 595.2],[474.9, 585.4],[483.3, 581.2]]},
  {'id':'b22', num:'22', 'name':"Absolutely Water", 'catId':'specfood', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Absolutely\nWater', 'color':'#1b5faa', size:10, weight:700},
   desc:"Bottled water and water-dispensing specialist on the western strip.",
   poly:[[390.9, 584.0],[393.7, 574.2],[388.1, 564.4],[378.3, 570.0],[383.9, 582.6]]},
  {'id':'b22A', num:'22A', 'name':"Telkom", 'catId':'elec', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Telkom', 'color':'#0090d4', size:10, weight:700},
   desc:"Telkom store on the western strip.",
   poly:[[386.7, 593.8],[375.5, 589.6],[369.9, 577.0],[372.7, 575.6],[371.3, 574.2],[378.3, 570.0],[383.9, 582.6],[390.9, 584.0]]},
  {'id':'b23', num:'23', 'name':"Nedbank", 'catId':'bank', 'color':'#a9c8e8', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Nedbank', 'color':'#ffffff', size:14, weight:800},
   desc:"Nedbank branch with ATMs \u2014 the western-row bank (store 23).",
   poly:[[378.3, 623.2],[374.1, 626.0],[372.7, 624.6],[350.3, 617.6],[343.3, 619.0],[339.1, 635.8],[333.5, 638.6],[315.3, 606.4],[318.1, 603.6],[365.7, 577.0],[369.9, 577.0],[375.5, 589.6],[386.7, 593.8]]},
  {'id':'b24A', num:'24A', 'name':"Bag Square", 'catId':'fashion', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Bag Square', 'color':'#1a1a1a', size:10, weight:700},
   desc:"Handbags and accessories (store 24A).",
   poly:[[355.9, 665.2],[346.1, 662.4],[333.5, 638.6],[339.1, 635.8],[362.9, 642.8]]},
  {'id':'b24', num:'24', 'name':"IV Bar", 'catId':'beauty', 'color':'#bdd0e8', h:0.8, 'ang':-30,
   label:{type:'text', 'text':'IV Bar', 'color':'#259da4', size:10, weight:700},
   desc:"IV vitamin-drip wellness bar (store 24).",
   poly:[[365.7, 633.0],[341.9, 626.0],[343.3, 619.0],[350.3, 616.2],[372.7, 624.6],[374.1, 626.0],[365.7, 630.2]]},
  {'id':'b25', num:'25', 'name':"Outdoor Warehouse", 'catId':'sport', 'color':'#a9dcc3', h:1.05, 'ang':-15,
   label:{type:'brand', 'brand':'outdoor'},
   desc:"Outdoor gear anchor of the western row \u2014 camping, hiking and adventure (store 25).",
   poly:[[346.1, 662.4],[291.5, 691.8],[260.7, 633.0],[304.1, 610.6],[305.5, 613.4],[316.7, 607.8]]},
  {'id':'b24B', num:'24B', 'name':"Store 24B", 'catId':'service', 'color':'#dedede', h:0.65, 'ang':-30,
   desc:"Vacant unit on the western walk \u2014 shown numbered on the official plan.",
   poly:[[362.9, 642.8],[365.7, 633.0],[341.9, 626.0],[339.1, 635.8]]},
  {'id':'b55', num:'55', 'name':"Standard Bank", 'catId':'bank', 'color':'#a9c8e8', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Standard\nBank', 'color':'#ffffff', size:12, weight:800},
   desc:"Standard Bank branch (store 55) by the western walkway.",
   poly:[[291.5, 691.8],[262.1, 708.6],[255.1, 694.6],[229.9, 687.6],[238.3, 656.8],[266.3, 642.8]]},
  {'id':'b56', num:'56', 'name':"Volpes", 'catId':'home', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Volpes', 'color':'#ffffff', size:13, weight:800},
   desc:"Home textiles and bedding (store 56).",
   poly:[[249.5, 799.6],[264.9, 747.8],[255.1, 731.0],[262.1, 708.6],[255.1, 694.6],[229.9, 687.6],[215.9, 733.8],[208.9, 731.0],[200.5, 763.2],[215.9, 789.8]]},
  {'id':'b21', num:'21', 'name':"Checkers Liquor", 'catId':'liquor', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Checkers Liquor', 'color':'#007749', size:11, weight:800},
   desc:"Liquor store on the south-western walk, facing the parking court.",
   poly:[[404.9, 549.0],[393.7, 529.4],[364.3, 546.2],[361.5, 540.6],[351.7, 546.2],[365.7, 570.0]]},
  {'id':'b11', num:'11', 'name':"Checkers Hyper", 'catId':'grocery', 'color':'#b7ddc6', h:2.2, 'ang':-18,
   label:{type:'brand', 'brand':'checkers'},
   desc:"The flagship anchor \u2014 the biggest supermarket in the mall, at the Ascot Road entrance (C). Checkers Medirite pharmacy trades inside the same store.",
   poly:[[372.7, 511.2],[381.1, 505.6],[329.3, 410.4],[301.3, 425.8],[299.9, 423.0],[294.3, 388.0],[420.3, 320.8],[414.7, 311.0],[444.1, 295.6],[469.3, 340.4],[532.3, 305.4],[595.3, 424.4],[581.3, 453.8],[404.9, 549.0],[393.7, 529.4],[385.3, 535.0]]},
  {'id':'b15', num:'15', 'name':"Store 15", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Vacant unit \u2014 kept numbered on the official 2026 plan.",
   poly:[[574.3, 504.2],[556.1, 472.0],[525.3, 488.8],[542.1, 519.6]]},
  {'id':'b1618', num:'16-18', 'name':"Incredible Connection", 'catId':'elec', 'color':'#c6e4d2', h:0.85, 'ang':-29,
   label:{type:'text', 'text':'Incredible\nConnection', 'color':'#ffffff', size:11, weight:800},
   desc:"Tech and gaming superstore \u2014 computers, consoles and connectivity (stores 16 \u2013 18).",
   poly:[[494.5, 546.2],[476.3, 511.2],[497.3, 498.6],[498.7, 502.8],[521.1, 491.6],[522.5, 493.0],[525.3, 491.6],[542.1, 519.6]]},
  {'id':'b19B', num:'19B', 'name':"Store 19B", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-28,
   desc:"Vacant unit next to FNB \u2014 shown numbered on the official plan.",
   poly:[[473.5, 557.4],[458.1, 528.0],[451.1, 530.8],[448.3, 525.2],[476.3, 511.2],[494.5, 546.2]]},
  {'id':'b20', num:'20', 'name':"RE/MAX", 'catId':'service', 'color':'#bdd0e8', h:0.8, 'ang':-23,
   label:{type:'text', 'text':'RE/MAX', 'color':'#c8102e', size:11, weight:800},
   desc:"RE/MAX estate agency office on the northern walk.",
   poly:[[434.3, 579.8],[425.9, 564.4],[427.3, 557.4],[435.7, 560.2],[444.1, 575.6]]},
  {'id':'b20A', num:'20A', 'name':"Cell C", 'catId':'elec', 'color':'#c6e4d2', h:0.85, 'ang':-27,
   label:{type:'text', 'text':'Cell C', 'color':'#e4002b', size:10, weight:700},
   desc:"Cell C mobile kiosk next to RE/MAX.",
   poly:[[425.9, 584.0],[423.1, 584.0],[416.1, 570.0],[420.3, 556.0],[427.3, 557.4],[425.9, 564.4],[434.3, 579.8]]},
  {'id':'b19', num:'19', 'name':"FNB", 'catId':'bank', 'color':'#a9c8e8', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'FNB', 'color':'#ffffff', size:16, weight:800},
   desc:"First National Bank branch with ATMs \u2014 store 19 on the northern walk.",
   poly:[[473.5, 557.4],[444.1, 575.6],[435.7, 560.2],[420.3, 556.0],[424.5, 546.2],[434.3, 542.0],[431.5, 535.0],[448.3, 525.2],[451.1, 530.8],[458.1, 528.0]]},
  {'id':'b14', num:'14', 'name':"Capitec Bank", 'catId':'bank', 'color':'#a9c8e8', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'Capitec', 'color':'#ffffff', size:10, weight:700},
   desc:"Capitec branch with ATM on the northern strip.",
   poly:[[596.7, 493.0],[574.3, 504.2],[556.1, 472.0],[564.5, 467.8],[565.9, 470.6],[571.5, 466.4],[570.1, 465.0],[572.9, 463.6],[574.3, 466.4],[581.3, 463.6]]},
  {'id':'b3233', num:'32-33', 'name':"Vodacom Repair Store", 'catId':'elec', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Vodacom', 'color':'#e60000', size:11, weight:800},
   desc:"Phone repairs and Vodacom service \u2014 stores 32 \u2013 33.",
   poly:[[418.9, 648.4],[409.1, 630.2],[420.3, 624.6],[413.3, 612.0],[395.1, 621.8],[390.9, 630.2],[400.7, 645.6],[399.3, 649.8],[410.5, 654.0]]},
  {'id':'b', num:'', 'name':"Vacant unit", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Vacant unit within the mall podium, shown grey on the official 2026 plan.",
   poly:[[326.5, 571.4],[336.3, 591.0],[361.5, 578.4],[350.3, 557.4]]},
  {'id':'b61', num:'61', 'name':"Mr Price Clothing", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'mrp', 'color':'#e4002b', size:16, weight:800},
   desc:"Value fashion (store 61) on the eastern walk of Court 4.",
   poly:[[673.7, 687.6],[637.3, 707.2],[621.9, 680.6],[626.1, 668.0],[682.1, 637.2],[680.7, 634.4],[684.9, 631.6],[689.1, 638.6]]},
  {'id':'b60', num:'60', 'name':"UNIQ", 'catId':'cloth', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'UNIQ', 'color':'#1f1f1f', size:12, weight:800},
   desc:"Contemporary South African fashion brand (store 60).",
   poly:[[669.5, 602.2],[607.9, 635.8],[626.1, 668.0],[682.1, 637.2],[680.7, 634.4],[684.9, 631.6]]},
  {'id':'b53', num:'53', 'name':"Store 53", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-27,
   desc:"Vacant unit \u2014 shown numbered on the official plan.",
   poly:[[676.5, 598.0],[651.3, 549.0],[679.3, 533.6],[682.1, 537.8],[704.5, 544.8],[690.5, 591.0]]},
  {'id':'b52', num:'52', 'name':"Cat Box Hyper", 'catId':'spec', 'color':'#a9dcc3', h:1.05, 'ang':-30,
   label:{type:'text', 'text':'CAT BOX\nHYPER', 'color':'#ffffff', size:11, weight:800},
   desc:"Pet superstore \u2014 everything for cats and their humans (store 52).",
   poly:[[714.3, 511.2],[704.5, 544.8],[682.1, 537.8],[665.3, 507.0],[690.5, 493.0],[696.1, 504.2]]},
  {'id':'b48', num:'48', 'name':"Bargain Books", 'catId':'books', 'color':'#c6e4d2', h:0.85, 'ang':-30,
   label:{type:'text', 'text':'Bargain Books', 'color':'#ffffff', size:10, weight:700},
   desc:"Bookstore on the upper walk of the central courts.",
   poly:[[656.9, 480.4],[675.1, 470.6],[680.7, 472.0],[676.5, 481.8],[684.9, 495.8],[670.9, 504.2]]},
  {'id':'b51', num:'51', 'name':"Icare Optometrist", 'catId':'beauty', 'color':'#bdd0e8', h:0.8, 'ang':-30,
   label:{type:'text', 'text':'icare', 'color':'#f47b20', size:10, weight:700},
   desc:"Optometry practice (store 51).",
   poly:[[714.3, 511.2],[722.7, 484.6],[712.9, 481.8],[704.5, 507.0]]},
  {'id':'b50', num:'50', 'name':"Store 50", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Vacant unit \u2014 shown numbered on the official plan.",
   poly:[[690.5, 493.0],[687.7, 488.8],[691.9, 474.8],[712.9, 481.8],[704.5, 507.0],[696.1, 504.2]]},
  {'id':'b49', num:'49', 'name':"Store 49", 'catId':'service', 'color':'#d9dbd6', h:0.7, 'ang':-30,
   desc:"Vacant unit \u2014 shown numbered on the official plan.",
   poly:[[680.7, 472.0],[691.9, 474.8],[687.7, 488.8],[690.5, 493.0],[684.9, 495.8],[676.5, 481.8]]},
  {'id':'b46', num:'46', 'name':"ABSA", 'catId':'bank', 'color':'#a9c8e8', h:1.05, 'ang':-29,
   desc:"ABSA branch with ATMs \u2014 stores 46 \u2013 47, the bank of the central court.",
   poly:[[651.3, 549.0],[641.5, 532.2],[637.3, 535.0],[620.5, 505.6],[623.3, 504.2],[621.9, 501.4],[624.7, 500.0],[624.7, 497.2],[644.3, 486.0],[648.5, 493.0],[658.3, 487.4],[655.5, 481.8],[658.3, 480.4],[670.9, 504.2],[665.3, 507.0],[679.3, 533.6]]}
];

/* ---------- court labels (the pedestrian squares on the floorplan) ---------- */
const COURTS = [{n:1, at:[399.3, 595.2]}, {n:2, at:[631.7, 483.2]}, {n:3, at:[550.5, 570.0]}, {n:4, at:[603.7, 665.2]}];

/* ---------- roads: centre-lines from the 2026 plan drawing ---------- */
const ROADS = [
  {pts:[[-260.1, 477.6],[152.9, 491.6],[169.7, 493.0],[184.8, 496.4],[198.1, 501.8],[209.5, 509.0],[219.2, 518.2],[227.1, 529.4],[238.3, 512.6]], w:13, 'name':"Heidelberg Road (B) \u2014 western access"},
  {pts:[[112.3, 150.0],[214.5, 378.2],[238.3, 512.6],[238.2, 524.3],[236.1, 537.0],[232.0, 550.8],[225.9, 565.5],[217.7, 581.2],[207.5, 598.0],[112.3, 764.6],[291.5, 837.4],[488.9, 850.0],[824.9, 680.6],[1004.1, 759.0],[1268.7, 679.2],[1383.5, 522.4],[1527.7, 605.0]], w:13, 'name':"Voortrekker Road (A) & the southern ring loop"},
  {pts:[[-241.9, 416.0],[239.7, 330.6],[932.7, 186.4],[964.3, 184.6],[1001.5, 189.1],[1044.3, 200.0],[1092.6, 217.3],[1146.5, 241.0],[1206.0, 271.1],[1271.1, 307.5],[1341.7, 350.4],[1417.9, 399.6],[1499.7, 455.2],[1383.5, 522.4]], w:12, 'name':"Ring Road West (E) \u2192 Ring Road East (D)"}
];

/* courtyard paving under the mall island (from the plan outline) */
const PAVING = [[183.7, 798.2],[173.1, 780.0],[169.4, 755.4],[172.5, 724.4],[182.5, 686.8],[199.3, 642.8],[222.9, 592.4],[243.9, 560.2],[217.3, 399.2],[467.9, 281.6],[801.1, 220.0],[1034.9, 224.2],[1342.9, 351.6],[1358.3, 498.6],[1270.1, 655.4],[950.9, 733.8],[802.5, 658.2],[662.5, 749.2],[425.9, 796.8]];

/* junction patches where two road ribbons meet */
const JUNCTIONS = [[238.3, 512.6], [1383.5, 522.4]];

/* direction arrows painted on roads: [x, y, angleDeg] */
const ARROWS = [[-71.1, 480.4], [166.9, 290.0], [348.9, 841.6], [768.9, 735.2], [1188.9, 670.8], [1342.9, 542.0], [1048.9, 180.8]];

/* ---------- parking bays (polygons from the plan, bays at -28°) ---------- */
const PARKS = [
  {'id':'pk1', 'poly':[[397.9, 715.6],[521.1, 753.4],[420.3, 782.8],[312.5, 749.2],[315.3, 715.6]], rows:[{a:-28,n:4}]},
  {'id':'pk2', 'poly':[[735.3, 516.8],[806.7, 467.8],[908.9, 487.4],[957.9, 602.2],[809.5, 640.0],[710.1, 603.6]], rows:[{a:-28,n:5}]},
  {'id':'pk3', 'poly':[[990.1, 546.2],[1148.3, 522.4],[1188.9, 473.4],[1296.7, 525.2],[1263.1, 612.0],[1058.7, 680.6]], rows:[{a:-28,n:6}]}
];

/* ---------- landscaping zones (tree copses from the plan) ---------- */
const TREE_ZONES = [
  [[95.5, 747.8],[134.7, 655.4],[197.7, 684.8],[171.1, 792.6]],
  [[241.1, 351.6],[263.5, 280.2],[523.9, 249.4],[516.9, 273.2]],
  [[711.5, 659.6],[771.7, 631.6],[806.7, 666.6],[747.9, 710.0]],
  [[894.9, 262.0],[980.3, 214.4],[1033.5, 248.0]],
  [[950.9, 700.2],[1072.7, 708.6],[995.7, 739.4]]
];

/* ---------- pedestrian walkway graph ---------- */
/* ---------- flat "parcel" areas drawn on the ground with dashed borders ---------- */
const PARCELS = [
  MAKRO,
  {'id':'pegasus', 'name':'PEGASUS', 'catId':'hard', 'cat':"Design quarter \u00b7 Heidelberg Ave & Ascot Rd", 'desc':"The upmarket design quarter at the Ascot Road corner \u2014 home to Tile Africa, Zebbies Lighting, Heritage Paints, Gelmar, Bathroom Bizarre and Tiger Wheel & Tyre.", 'shape':[[240, 470],[330, 464],[324, 548],[236, 552]], 'fill':'#ffffff', 'dash':true, 'label':{'text':"P E G A S U S", 'font':'700 13px Manrope', 'color':'#1f4b76', 'dy':2}},
  {'id':'townsquare', 'name':'Town Square at Newmarket', 'catId':'service', 'cat':"Lifestyle centre \u00b7 opened May 2024", 'desc':"The newest piece of the precinct \u2014 a 34 500 m\u00b2 open-air lifestyle centre with 60+ shops, restaurants and services, trading since May 2024 on the southern side of the ring road.", 'shape':[[700, 905],[990, 893],[1140, 958],[1060, 1022],[790, 1028],[675, 972]], 'fill':'#ffffff', 'dash':true, 'label':{'text':"T O W N   S Q U A R E", 'font':'800 22px Manrope', 'color':'#54718f', 'dy':0}}
];

/* ---------- hospital + Nupay precincts ---------- */
const PRECINCTS = [
  {'id':'hospital', 'name':'Netcare Alberton Hospital', 'catId':'service', 'cat':"Healthcare \u00b7 New development", 'desc':"A private Netcare hospital is taking shape on the north-eastern side of the precinct along Ring Road East. The dashed outline marks the development site.", 'shape':[[1150, 120],[1300, 60],[1420, 80],[1440, 180],[1290, 215],[1160, 195]], 'fill':'#ffffff', 'dash':true, 'crossAt':[1258.9, 311.0], 'lines':[["NEWMARKET  NEW UNION", 150], ["NETCARE HOSPITAL", 170], ["(New development coming soon)", 194]]},
  {'id':'nupay', 'name':'NUPAY', 'catId':'service', 'cat':"F \u00b7 A division of Altron", 'desc':"The Nupay campus sits inside the ring of roads at the eastern tip of the precinct \u2014 a division of Altron.", 'shape':[[1408, 470],[1478, 458],[1492, 548],[1424, 566]], 'fill':'#c7c7c7', 'dash':true, 'crossAt':null, 'lines':[["NUPAY", 530, 26, 1], ["A DIVISION OF ALTRON", 552, 9, 0.7]]}
];

/* ---------- standalone brand buildings at the precinct edge ---------- */
const OFFICES = [
  {'id':'o1611a', 'name':"KFC \u00b7 Building 1611 / 0001", 'catId':'food', 'cat':"Fast food \u00b7 Voortrekker Rd corner", 'desc':"Standalone KFC drive-through at the Voortrekker Road corner of the precinct.", 'poly':[[300, 330],[345, 325],[353, 378],[308, 383]], 'ang':80, 'lines':[["BUILDING", 344.0], ["1611 / 0001", 356.0]]},
  {'id':'o1611b', 'name':"Burger King \u00b7 Building 1611 / 0002", 'catId':'food', 'cat':"Fast food \u00b7 Heidelberg Rd side", 'desc':"Standalone Burger King on the Heidelberg Road side, facing the mall\u2019s western entrance.", 'poly':[[178, 288],[223, 283],[231, 336],[186, 341]], 'ang':80, 'lines':[["BUILDING", 302.0], ["1611 / 0002", 314.0]]},
  {'id':'o1612a', 'name':"Nando's \u00b7 Building 1612 / 0001", 'catId':'food', 'cat':"Peri-peri chicken \u00b7 ring-road precinct", 'desc':"Standalone Nando\u2019s grill on the ring-road precinct east of the mall.", 'poly':[[1330, 585],[1388, 576],[1403, 618],[1345, 627]], 'ang':-14, 'lines':[["BUILDING", 591.5], ["1612 / 0001", 603.5]]},
  {'id':'o1612b', 'name':"Steers \u00b7 Fishaways \u00b7 Debonairs \u00b7 Building 1612 / 0002", 'catId':'food', 'cat':"Take-aways \u00b7 ring-road precinct", 'desc':"The precinct take-away trio \u2014 Steers, Fishaways and Debonairs Pizza share Building 1612 / 0002 on the ring road.", 'poly':[[1315, 650],[1373, 641],[1388, 683],[1330, 692]], 'ang':-14, 'lines':[["BUILDING", 656.5], ["1612 / 0002", 668.5]]}
];

/* ---------- standalone brand landmarks (flat decals) ---------- */


/* ---------- entrances & markers ---------- */
const MARKERS = [
  {'k':'A', 'at':[1090, 858], 'name':"Main entrance via Voortrekker Road", 'desc':"The main vehicle entrance. Traffic comes off Voortrekker Road and sweeps straight into the southern parking field."},
  {'k':'B', 'at':[218, 623], 'name':"Entrance via Heidelberg Road", 'desc':"Western access from Heidelberg Road, feeding the makro side and the walkway to Standard Bank and Volpes."},
  {'k':'C', 'at':[628, 464], 'name':"Entrance via Ascot Road", 'desc':"Northern access via Ascot Road, dropping you beside Checkers Hyper and the Dis-Chem court."},
  {'k':'D', 'at':[1382, 430], 'name':"Entrance via Ring Road East", 'desc':"Access from Ring Road East on the north-eastern side, near Virgin Active and the Netcare hospital site."},
  {'k':'E', 'at':[1240, 236], 'name':"Entrance via Ring Road West", 'desc':"Northern access from Ring Road West, between Food Lover\u2019s Market and Builders Warehouse."},
  {'k':'F', 'at':[1466, 548], 'name':"Nupay", 'desc':"The Nupay campus \u2014 a division of Altron \u2014 inside the eastern ring of roads."},
  {'k':'G', 'at':[1100, 168], 'name':"Road to Netcare Clinton Hospital", 'desc':"This road leads north-east to Netcare Clinton Hospital \u2014 useful for visitors combining a mall trip with a hospital visit."},
  {'k':'H', 'at':[1206, 300], 'name':"Alberton Hospital (Development)", 'desc':"Marks the Netcare Alberton hospital development site on Ring Road West."}
];

/* ---------- ATMs ---------- */
const ATMS = [[418.9, 584.0], [631.7, 469.2], [551.9, 584.0], [600.9, 675.0]];

/* road-name decals: [text, x, y, angle] */
const ROADNAMES = [
  ["ASCOT RD", 124.9, 351.6, -10],
  ["HEIDELBERG RD", 96.9, 472.0, 2],
  ["VOORTREKKER RD", 192.1, 278.8, 66],
  ["RING RD WEST", 642.9, 255.0, -12],
  ["RING RD EAST", 1415.7, 516.8, 30]
];

export { MAPW, toWX, toWZ, CI, C, CATS, CAT, GLA, TRADING, BUILDINGS, COURTS, ROADS, PAVING, JUNCTIONS, ARROWS, PARKS, TREE_ZONES, PARCELS, PRECINCTS, OFFICES, DECALS, MARKERS, ATMS, ROADNAMES, MAPH, S };

// Catalogue des foils.
//
// PUBLIÉ   : surface, envergure (et corde quand elle est donnée), relevées sur des pages
//            revendeurs / constructeurs (champ `src`), décembre 2026.
// ESTIMÉ   : profil (épaisseur, cambrure), flèche, dièdre. Les marques ne les publient pas ;
//            ils viennent du type d'aile (SHAPES ci-dessous).
// CONTOUR   : relevé sur photo ou plan quand il en existe un exploitable (outlines.js), sinon générique.
// est:true : au moins une dimension (surface ou envergure) est elle-même estimée.
//
// Ajouter une aile = ajouter une ligne [nom, surface cm², envergure mm, corde max mm ou null].

// tc = épaisseur/corde, camber = cambrure/corde, sweep = recul du saumon / demi-envergure,
// drop = abaissement du saumon / demi-envergure, n = forme en plan (2 = ellipse, plus = plus rectangulaire)
import { OUTLINES } from './outlines.js';
import { FINISH, JOINTS } from './physics.js';

export const SHAPES = {
  surf:     { label: 'Surf / carving',       tc: 0.120, camber: 0.024, sweep: 0.20, drop: 0.12, n: 2.2 },
  allround: { label: 'Polyvalent',           tc: 0.120, camber: 0.026, sweep: 0.14, drop: 0.09, n: 2.3 },
  glide:    { label: 'Glisse haut allongement', tc: 0.115, camber: 0.027, sweep: 0.09, drop: 0.06, n: 2.4 },
  race:     { label: 'Vitesse',              tc: 0.095, camber: 0.018, sweep: 0.08, drop: 0.05, n: 2.3 },
  lift:     { label: 'Portance / débutant',  tc: 0.135, camber: 0.034, sweep: 0.16, drop: 0.09, n: 2.6 },
};
// Épaisseur / corde calculée depuis des cotes publiées (épaisseur max et corde d'emplanture).
// near : cotes de la génération suivante du même modèle, faute de mieux.
const T_C = {
  'AFS|Enduro': { tc: 0.119 }, 'Sabfoil|Leviathan': { tc: 0.135 }, 'Sabfoil|Medusa|669': { tc: 0.118 }, 'Sabfoil|Medusa|769': { tc: 0.118 }, 'Sabfoil|Medusa|869': { tc: 0.118 },
  'Sabfoil|Balz Pro': { tc: 0.106 }, 'Sabfoil|Razor': { tc: 0.138, near: true }, 'Sabfoil|Razor Pro': { tc: 0.141 }, 'Sabfoil|Blade': { tc: 0.126, near: true },
  'Sroka|High Aspect': { tc: 0.121 }, 'Gong|Curve H V3': { tc: 0.116 },
};
const STAB_SHAPE = { tc: 0.09, camber: 0, sweep: 0.14, drop: -0.05, n: 2.3 };

export const GENERIC = 'Générique';
export const CUSTOM = 'Sur mesure';

const F = (model, shape, src, sizes) => ({ model, shape, src, sizes: sizes.map(([name, area, span, chord, est]) => ({ name: String(name), area, span, chord: chord || null, est: !!est })) });
const T = (name, area, span, est) => ({ name, area, span, est: !!est });
const FU = (name, length, est) => ({ name, length, est: est !== false });
const M = (name, length, chord, thick, est) => ({ name, length, chord, thick, est: !!est });

export const GENERIC_PARTS = {
  stabs: [T('Petit 150', 150, 350, true), T('Moyen 200', 200, 395, true), T('Grand 260', 260, 430, true)],
  fuselages: [FU('Court 600', 600), FU('Moyen 660', 660), FU('Long 720', 720)],
  masts: [
    M('Carbone 75', 750, 115, 14.5, true), M('Carbone 85', 850, 115, 14.5, true), M('Carbone 95', 950, 118, 15, true),
    M('Aluminium 75', 750, 120, 19, true), M('Aluminium 85', 850, 120, 19, true),
  ],
};

export const BRANDS = {
  Armstrong: {
    fronts: [
      F('MA', 'surf', 'https://hoenalu.com/en/product/armstrong/front-wing-ma', [[625, 625, 690], [800, 800, 765], [1000, 1000, 850], [1225, 1225, 935], [1475, 1475, 1050], [1750, 1750, 1152]]),
      F('HA V2', 'glide', 'https://hoenalu.com/en/product/armstrong/foil-complete-hav2', [[580, 580, 780], [680, 680, 828], [780, 780, 877], [880, 880, 923], [980, 980, 974], [1080, 1080, 1020], [1180, 1180, 1066]]),
      F('UHA', 'glide', 'https://www.armstrongfoils.com/products/uha-front-foil', [[570,570,847],[670,670,919],[770,770,985],[870,870,1047],[970,970,1106],[1070,1070,1161],[1270,1270,1265]]),
      F('S1', 'lift', 'https://hoenalu.com/en/product/armstrong/s1-front-wing', [[1250,1250,848],[1550,1550,905],[1850,1850,965],[2450,2450,1054]]),
      F('CF V2', 'surf', 'https://cdn.shopify.com/s/files/1/0077/1270/2564/files/CF-V2-Range-Info.pdf', [[950,950,670],[1200,1200,746],[1600,1600,856],[2050,2050,972]]),
    ],
    stabs: [T('Speed 180', 180, 370, true), T('HA195', 195, 385), T('Surf 205', 205, 344), T('Glide 220', 220, 462)],
    fuselages: [FU('TC50', 500), FU('TC60', 600), FU('TC70', 700)],
    masts: [
      M('Performance-X 725', 725, 106, 12), M('Performance-X 795', 795, 106, 12), M('Performance-X 865', 865, 106, 12), M('Performance-X 935', 935, 106, 12),
      M('Performance Mk II 725', 725, 114, 13.8), M('Performance Mk II 795', 795, 114, 13.8), M('Performance Mk II 865', 865, 114, 13.8), M('Performance Mk II 935', 935, 114, 13.8),
    ],
    pick: { stab: 'Surf 205', fuselage: 'TC60', mast: 'Performance Mk II 795' },
  },
  Axis: {
    fronts: [
      F('Spitfire', 'surf', 'https://www.mackiteboarding.com/axis-spitfire-front-wing/', [[780, 840, 780], [840, 988, 840, 148], [900, 1099, 900, 151], [960, 1175, 960, 154], [1030, 1285, 1030, 157], [1100, 1397, 1100]]),
      F('ART V2', 'glide', 'https://www.mackiteboarding.com/axis-art-v2-front-wing/', [[879, 790, 879], [939, 900, 939], [999, 1038, 999, 125]]),
      F('ART Pro', 'glide', 'https://www.mackiteboarding.com/axis-art-pro-carbon-front-wing', [[851,623,851,null,true],[901,674,901,null,true],[951,753,951,null,true],[1001,831,1001,null,true],[1051,917,1051,null,true],[1121,1067,1121,null,true],[1201,1295,1201,null,true],[1401,1613,1401,null,true]]),
      F('Tempo', 'race', 'https://hoenalu.com/en/product/axis/tempo-front-wing', [[890,495,890],[920,528,920],[960,578,960],[1020,653,1020],[1090,746,1090]]),
      F('BSC', 'surf', 'https://axisfoils.com/products/bsc-1060-carbon-hydrofoil-wing', [[1060,1726,1060,200]]),
      F('PNG V2', 'glide', 'https://axisfoils.com/products/axis-png-v2-1300-ultra-high-mod-reinforced-carbon-hydrofoil-wing', [[1300,1632,1300,168]]),
    ],
    stabs: [T('Skinny 358/30', 86, 358, true), T('Freeride 400/90', 277, 400)],
    fuselages: [FU('Sillyshort 560', 560, false), FU('Crazyshort 594', 594, false), FU('Ultrashort 644', 644, false), FU('Short 704', 704, false), FU('Standard 765', 765, false)],
    masts: [],
    pick: { stab: 'Moyen 200', fuselage: 'Crazyshort 594', mast: 'Carbone 75' },
  },
  Cabrinha: {
    fronts: [F('Prestige', 'glide', 'https://www.mackiteboarding.com/2026-cabrinha-prestige-front-wing/', [[760, 760, 970], [905, 905, 1000], [1150, 1150, 1120]]),
      F('Fusion H MkII', 'glide', 'https://www.cabrinha.com/products/fusion-h-series-wingsmkii', [[550,550,690,110],[700,700,815,120],[800,800,900,125],[850,850,900,130],[1000,1000,900,155],[1050,1050,1000,140],[1300,1300,1090,150]]),
      F('Fusion X MkII', 'allround', 'https://www.cabrinha.com/products/fusion-x-series-kits', [[700,700,640,140],[930,930,750,165],[1240,1240,870,190],[1650,1650,1010,220],[2100,2100,1150,255]]),
      F('Whippit', 'surf', 'https://www.cabrinha.com/collections/2026-collection/products/2026-whippit', [[850,850,830]]),
    ],
    stabs: [T('Union 160', 160, 370), T('Union 180', 180, 390), T('Union 200', 200, 410)],
    fuselages: [], masts: [],
    pick: { stab: 'Union 180' },
  },
  'Code Foils': {
    fronts: [F('S', 'surf', 'https://www.mackiteboarding.com/code-foils-s-series-front-wing/', [['720S', 720, 830], ['770S', 770, 850], ['850S', 850, 900], ['980S', 980, 965], ['1130S', 1130, 1035], ['1300S', 1300, 1115]]),
      F('R', 'glide', 'https://www.mackiteboarding.com/code-foils-r-series-high-modulus-front-wing/', [["600R",600,880],["680R",680,935],["770R",770,1000],["860R",860,1050],["960R",960,1115],["1075R",1075,1180],["1250R",1250,1250]]),
      F('X', 'surf', 'https://www.mackiteboarding.com/code-foils-x-series-front-wing/', [["700X",700,755],["740X",740,780],["810X",810,814],["890X",890,852],["985X",985,896],["1085X",1085,940],["1195X",1195,987]]),
      F('R2', 'race', 'https://www.mackiteboarding.com/code-foils-r2-series-uhm-front-wing/', [["475R2",475,867],["530R2",530,916],["590R2",590,966],["660R2",660,1020],["741R2",741,1080],["855R2",855,1162],["990R2",990,1252]]),
    ],
    stabs: [T('120R', 120, 360), T('135R', 135, 380)],
    fuselages: [FU('XS 450', 610), FU('S 480', 640), FU('M 510', 670), FU('L 540', 700)],
    masts: [M('Black Series 75', 750, 105, 13.6), M('Black Series 80', 800, 105, 14), M('Black Series 85', 850, 105, 14.2), M('Aluminium 80', 800, 120, 18.7)],
    pick: { stab: '135R', fuselage: 'S 480', mast: 'Black Series 80' },
  },
  Duotone: {
    fronts: [F('Aero Free SLS', 'allround', 'https://www.warehouse-one.de/en/duotone/aero-free-sls-wing-set-2025.html', [[800, 800, 780], [1000, 1000, 843, 160], [1250, 1250, 900], [1500, 1500, 950], [1750, 1750, 1020], [2000, 2000, 1100]]),
      F('Aero Carve 2.0 D/LAB', 'surf', 'https://hoenalu.com/en/node/10836', [[850,850,730],[1100,1100,810]]),
      F('Glide 2.0 SLS', 'glide', 'https://www.duotonesports.com/en/products/duotone-foilpart-front-wing-glide-2-0-sls-2025-42250-3837', [[750,750,880],[900,900,960],[1100,1100,1060],[1350,1350,1160]]),
      F('Crest D/LAB', 'surf', 'https://www.mackiteboarding.com/2026-duotone-front-wing-crest-d-lab/', [[675,675,790],[800,800,850],[925,925,900],[1050,1050,960]]),
      F('Whizz SLS', 'allround', 'https://www.thesupco.com/products/duotone-whizz-sls-foil-front-wing', [[850,850,860],[1000,1000,920],[1200,1200,990],[1450,1450,1070]]),
    ],
    stabs: [T('Aero P 165', 165, 330), T('Aero P 180', 180, 340), T('Aero P 200', 200, 370), T('Aero P 220', 220, 390), T('Aero C 216', 216, 360), T('Aero C 250', 250, 420), T('Aero C 300', 300, 450)],
    fuselages: [], masts: [],
    pick: { stab: 'Aero C 216' },
  },
  'F-One': {
    fronts: [
      F('Seven Seas', 'allround', 'https://www.mackiteboarding.com/2026-f-one-seven-seas-carbon-foil-plane/', [[1100,1100,940],[1200,1200,980],[1300,1300,1020],[1400,1400,1055],[1500,1500,1095],[1600,1600,1130]]),
      F('Eagle X', 'glide', 'https://easy-surfshop.com/do/item/N-FONE-FW-EAGLE-X/Front-wing-F-ONE-EAGLE-X-UHM-CARBON', [[600, 600, 850], [700, 700, 915], [800, 800, 980], [900, 900, 1040], [1000, 1000, 1095]]),
      F('Phantom FCT', 'allround', 'https://www.mackiteboarding.com/f-one-phantom-fct-front-wing/', [[1280, 1280, 870], [1480, 1480, 960]]),
      F('SK8', 'surf', 'https://www.mackiteboarding.com/2026-f-one-sk8-hm-carbon-foil-plane/', [[550,550,670],[650,650,725],[750,750,775],[850,850,825],[950,950,870],[1050,1050,915],[1150,1150,960]]),
      F('Eagle', 'glide', 'https://www.mackiteboarding.com/2026-f-one-eagle-hm-carbon-foil-plane/', [[690,690,820],[790,790,865],[890,890,925],[990,990,970],[1090,1090,1020],[1190,1190,1060],[1290,1290,1105]]),
      F('Gravity', 'lift', 'https://wake-style.com/products/f-one-gravity-foil', [[1500,1480,810],[1800,1800,900],[2200,2200,1100]]),
      F('Jam', 'glide', 'https://www.mackiteboarding.com/2026-f-one-jam-hm-carbon-foil-plane/', [[1400,1400,1200],[1600,1600,1280],[1900,1900,1400]]),
    ],
    stabs: [T('DW 210', 210, 430), T('C220 Surf', 221, 400), T('C250', 250, 390)],
    fuselages: [], masts: [],
    pick: { stab: 'C220 Surf' },
  },
  Gong: {
    fronts: [
      F('Sirus V3', 'glide', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-sirus-1', [['L (1450)', 1450, 1160, 170]]),
      F('Veloce H V3', 'glide', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-veloce-h', [['XS (590)', 590, 770, 98], ['M (890)', 890, 950, 120], ['XL (1180)', 1180, 1090]]),
      F('Veloce HDW V3', 'glide', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-veloce-h-dw', [['600', 600, 890, 89]]),
      F('Ypra Surf V3', 'surf', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-ypra-surf', [['520', 520, 650]]),
      F('Ypra Slalom V3', 'race', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-ypra-slalom', [['500', 500, 670, 106]]),
      F('Fluid H V3', 'allround', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-fluid-h-oc16314', [["M (910)",910,870,132],["L (960)",960,920]]),
      F('Curve H V3', 'surf', 'https://www.gong-galaxy.com/en/products/gong-foil-front-wing-curve-h', [["XXS",620,720,110],["S",820,830,127],["L",1070,950,145]]),
      F('Sirus V2', 'glide', 'https://www.gong-galaxy.com/en/product/gong-foil-allvator-front-wing-sirus', [["XXL",1940,1560,170]]),
    ],
    stabs: [T('Veloce H V2 47', 240, 470)],
    fuselages: [], masts: [],
    pick: {},
  },
  Lift: {
    fronts: [F('High Aspect X', 'glide', 'https://www.realwatersports.com/products/2023-lift-foils-high-aspect-x-wing', [['150', 970, 990], ['180', 1161, 1040], ['220', 1419, 1092, null, true]]),
      F('High Aspect', 'glide', 'https://hoenalu.com/en/product/lift/high-aspect-fw', [["120",774,890]]),
      F('Vario', 'allround', 'https://www.realwatersports.com/products/lift-foils-vario-front-wing', [["90",580,813],["120",774,889],["150",968,990],["180",1161,1067]]),
      F('Surf V2', 'surf', 'https://realwatersports.com/products/2021-lift-foil-surf-v2-wing', [["150",965,762],["200",1290,826]]),
    ],
    stabs: [T('25 Glide', 161, 365, true), T('32 Glide', 206, 410, true)],
    fuselages: [], masts: [],
    pick: { stab: '32 Glide' },
  },
  North: {
    fronts: [F('Sonar HA (2021)', 'allround', 'https://www.mackiteboarding.com/2021-north-sonar-ha1250-front-wing/', [['1250', 1250, 895]]),
      F('Sonar HA', 'glide', 'https://surfshop.natural-high.nl/pages/size-chart-north-sonar-ha-front-wing', [[550,550,740],[650,650,810],[750,750,870],[850,850,920],[950,950,1000],[1050,1050,1050],[1150,1150,1100],[1250,1250,1120],[1450,1450,1200]]),
      F('Sonar MA V2', 'surf', 'https://www.windance.com/products/north-sonar-medium-aspect-front-wing', [[850,850,780],[1050,1050,850],[1200,1200,860]]),
      F('Sonar SF', 'surf', 'https://www.tonicmag.com/reviews/hydrofoils/north-sf-series-680-830-2024/', [[680,680,790],[830,830,865],[930,930,900],[1080,1080,915],[1230,1230,930]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Sabfoil: {
    fronts: [
      F('Medusa', 'allround', 'https://www.mackiteboarding.com/news/2023-sabfoil-hydrofoil-lineup', [["699",880,699],["769",700,769],["799",1100,799],["869",854,869],["899",1383,899],["999",1747,999]]),
      F('Leviathan', 'glide', 'https://www.mackiteboarding.com/news/2023-sabfoil-hydrofoil-lineup', [["950",1300,950],["1150",1580,1150],["1350",1870,1350],["1550",2140,1550],["1750",2400,1750]]),
      F('Tortuga', 'lift', 'https://www.mackiteboarding.com/news/2023-sabfoil-hydrofoil-lineup', [["633",1250,633],["790",1550,790],["1100",2100,1100],["1250",2400,1250]]),
      F('Razor', 'race', 'https://www.mackiteboarding.com/news/2023-sabfoil-hydrofoil-lineup', [["680",550,680],["780",631,780],["820",746,820],["880",843,880],["980",938,980]]),
      F('Razor Pro', 'race', 'https://sabfoil.com/products/WRP_975', [["975",942,980,119]]),
      F('Balz Pro', 'surf', 'https://wake-style.com/products/sabfoil-blackbird-balz-muller-pro-front-wing-series-805-905-965', [["905",998,905,161]]),
      F('Onda', 'surf', 'https://www.mackiteboarding.com/news/2023-sabfoil-hydrofoil-lineup', [["730",1050,730],["835",926,835],["940",1100,940],["945",1300,945]]),
      F('Blade', 'race', 'https://www.mackiteboarding.com/news/2023-sabfoil-hydrofoil-lineup', [["671",570,667,null,true],["740",702,765,null,true],["800",840,800],["1000",987,1000,135]]),
      F('Moses Wind', 'allround', 'https://alwayskiting.com/products/wing-720-750-cm2-wind', [["720",750,720,136]]),
    ],
    stabs: [T('Reverse 375', 178, 380), T('Reverse 399', 207, 399), T('Flat 425', 266, 425)],
    fuselages: [FU('663 T8', 663, false)], masts: [],
    pick: { stab: 'Reverse 399', fuselage: '663 T8' },
  },
  Takuma: {
    fronts: [
      F('Kujira II', 'allround', 'https://future-movement.gorgias.help/en-US/what-are-the-specs-of-the-takuma-kujira-ii-wing-sets-347767', [[650, 650, 690, 114], [800, 800, 784], [950, 950, 870], [1100, 1100, 938], [1250, 1250, 1018], [1400, 1400, 1096, 162.5]]),
      F('Kujira (1re génération)', 'allround', 'https://www.realwatersports.com/products/takuma-kujira-front-wing', [[980,980,800,155],[1095,1095,956,151],[1210,1210,935,162],[1440,1440,1085,170]]),
      F('Kujira Helium', 'lift', 'https://foiloutlet.com/product/takuma-kujira-helium-full-foil-set/', [[1200,1200,815,181],[1500,1500,910,202],[1750,1750,980,218]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  AFS: {
    fronts: [
      F('Silk V2', 'surf', 'https://afs-foiling.com/product/silk-v2-front-wing', [[650,650,765],[750,750,821],[850,850,875],[950,950,925],[1050,1050,972],[1150,1150,1017]]),
      F('Enduro', 'glide', 'https://afs-foiling.com/blog/silk-v2-vs-enduro-surf-foil', [[600,600,813],[700,700,877,null,true],[900,900,994],[1100,1100,1100],[1300,1300,1190]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Ensis: {
    fronts: [
      F('Pacer', 'allround', 'https://surfdeal.ch/en/Ensis-PACER-foil-Set/E20.21.010', [["1700",1400,950],["2000",2000,1100],["2400",2400,1250]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Hyperlite: {
    fronts: [
      F('Raptor', 'allround', 'https://www.boardco.com/products/hyperlite-raptor-1100-front-wake-foil-wing', [["1100",1071,910]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  'KT Foiling': {
    fronts: [
      F('Atlas', 'glide', 'https://wake-style.com/products/kt-atlas-foil', [[570,570,775],[680,680,850],[790,790,920],[960,960,1020],[1120,1130,1110],[1340,1340,1220]]),
      F('Nomad', 'surf', 'https://wake-style.com/products/kt-foiling-nomad-front-wing', [[700,700,780],[830,830,860],[980,980,950],[1160,1160,1050]]),
      F('Solus', 'glide', 'https://www.mackiteboarding.com/kt-solus-front-wing/', [[565,565,893],[650,650,955],[775,775,1040],[930,930,1140],[1110,1110,1250]]),
      F('Halo', 'surf', 'https://www.mackiteboarding.com/kt-halo-front-wing/', [[550,550,665],[670,670,725],[800,800,800],[950,950,870]]),
      F('Instinct', 'lift', 'https://www.mackiteboarding.com/kt-instinct-front-wing/', [[720,720,765],[920,920,880],[1120,1120,971],[1300,1300,965],[1450,1450,960],[2200,2200,1050]]),
    ],
    stabs: [T('Pulse 95', 95, 356), T('Pulse 115', 115, 392), T('Pulse 135', 135, 425), T('Atom 121', 121, 310), T('Atom 141', 141, 337), T('Atom 161', 161, 362), T('Atom 181', 181, 382),
      T('Atlas 145', 145, 375), T('Atlas 170', 170, 415), T('Atlas 205', 205, 455), T('Nomad 155', 155, 350), T('Nomad 190', 190, 385), T('Nomad 250', 250, 450), T('Instinct 300', 300, 500)],
    fuselages: [FU('Aluminium 56', 560, false), FU('Aluminium 63', 630, false)],
    // épaisseurs publiées (alu 19, carbone 15,5) ; cordes, et épaisseur de l'Apex, estimées
    masts: [M('Carbone HM 70', 700, 118, 15.5, true), M('Carbone HM 77', 770, 118, 15.5, true), M('Carbone HM 85', 850, 118, 15.5, true),
      M('Apex 77', 770, 115, 14.5, true), M('Apex 85', 850, 115, 14.5, true), M('Apex 95', 950, 118, 15, true),
      M('Aluminium 65', 650, 120, 19, true), M('Aluminium 70', 700, 120, 19, true), M('Aluminium 77', 770, 120, 19, true), M('Aluminium 85', 850, 120, 19, true)],
    pick: { stab: 'Atlas 170', fuselage: 'Aluminium 63', mast: 'Carbone HM 77' },
  },
  'Liquid Force': {
    fronts: [
      F('Stratus Carbon', 'allround', 'https://www.evo.com/products/285967-liquid-force-stratus-carbon-fuselock-front-wing-2026', [[600,600,697,null,true],[725,725,766,null,true],[950,950,877,null,true],[1100,1100,940]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Naish: {
    fronts: [
      F('Jet HA (2024)', 'glide', 'https://www.naish.com/products/2024-ha-front-wing', [[1040,1040,980],[1240,1240,1030]]),
      F('Jet HA S26', 'allround', 'https://pooleharbour.co.uk/products/naish-s26-ha-jet-foil', [[1240,1240,945],[1400,1400,980],[1800,1800,1000],[2140,2140,1075]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Omen: {
    fronts: [
      F('Operator', 'surf', 'https://www.mackiteboarding.com/omen-operator-complete-foil/', [[850,850,900]]),
      F('Agent', 'glide', 'https://www.mackiteboarding.com/omen-agent-front-wing/', [[700,700,843],[900,900,954],[1100,1100,1070]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Slingshot: {
    fronts: [
      F('One-Lock Glide', 'glide', 'https://www.mackiteboarding.com/slingshot-one-lock-glide-front-wing/', [[625,625,724],[725,725,799],[825,825,850],[925,925,899],[1125,1125,999],[1325,1325,1099],[1525,1525,1169]]),
      F('One-Lock Ease', 'lift', 'https://slingshotsports.com/products/one-lock-ease-front-wing', [[1250,1250,818],[1550,1550,867],[1850,1850,990],[2250,2250,1090]]),
      F('One-Lock Kite', 'allround', 'https://powerkiteshop.com/products/slingshot-one-lock-kite-front-wing', [[755,755,657],[855,855,684],[1255,1255,715]]),
      F('PTM V1', 'allround', 'https://slingshotsports.com/products/ptm-926mm-front-wing-v1-1263-cm2-ha', [["926",1263,926,170]]),
      F('Hover Glide Quantum', 'lift', 'https://www.evo.com/products/213032-slingshot-hover-glide-quantum-carbon-front-foil-wing-2022', [["1724",1724,1008,211]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Sroka: {
    fronts: [
      F('High Aspect', 'glide', 'https://srokacompany.com/en/product/s-foil-high-aspect/', [["1350 L",1350,1100,165]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Starboard: {
    fronts: [
      F('Freeride Evolution', 'allround', 'https://www.windsurf.co.uk/starboard-freeride-evolution-1100-2023-test-review/', [[1100,1100,800,170]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Unifoil: {
    fronts: [
      F('Progression', 'allround', 'https://uni-foil.com/pages/foil-chart-1', [["100",645,824],["125",806,898],["140",903,898],["170",1097,953],["200",1290,1010]]),
      F('Evolution', 'glide', 'https://uni-foil.com/pages/foil-chart-1', [["115",740,831,104],["135",871,903,111],["155",1000,968,120],["175",1129,1028,128],["205",1323,1113,138],["235",1516,1191,148]]),
      F('Aggression', 'surf', 'https://uni-foil.com/pages/foil-chart-1', [["105",677,740,124],["115",741,760,129],["130",838,825,136],["150",967,890,142],["170",1096,950,151]]),
      F('Quest', 'glide', 'https://uni-foil.com/pages/foil-chart-1', [["110",709,970,94],["135",870,1078,104],["160",1032,1175,113]]),
    ],
    stabs: [T('Quantum 14"', 131, 361), T('Quantum 16"', 149, 412), T('Afterburner 13.5"', 135, 343), T('Afterburner 14.5"', 142, 381), T('Afterburner 15.5"', 152, 406), T('Progression 13.5"', 158, 343), T('Progression 14.5"', 169, 368), T('Carbon 13"', 154, 330), T('Carbon 14"', 164, 355)], fuselages: [], masts: [], pick: { stab: 'Progression 14.5"' },
  },
  Indiana: {
    fronts: [
      F('HP Ride', 'allround', 'https://indiana-paddlesurf.com/en_eu/indiana-foil-hp-front-wing-ride-m-3507sq.html', [["M",1550,964,200],["L",1850,1054,220]]),
      F('Barracuda', 'glide', 'https://standupmagazin.com/en/2025/05/indiana-foils-buyersguide-and-review/', [["M",850,950]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Ketos: {
    fronts: [
      F('Efficience', 'allround', 'https://ketos-foil.com/fr/ailes-avant/431-aile-wingfoil-980-efficience.html', [["980",980,840]]),
      F('SP', 'race', 'https://www.ketos-foil.com/wing-foil/aile-avant-550-sp/', [["550",550,742]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Levitaz: {
    fronts: [
      F('Shaka', 'lift', 'https://levitaz.com/uploads/download/levitaz-product-guide-2022_23.pdf', [["S",1200,680],["M",1500,730,280],["L",2000,950]]),
      F('Aspect', 'race', 'https://maxtrack.com/product/levitaz-aspect-front-wing/', [["578",578,598,118]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  NeilPryde: {
    fronts: [
      F('Glide Swift Carbon', 'allround', 'https://www.neilpryde.com/products/glide-swift-carbon', [[600,600,739,null,true],[1450,1450,1029,null,true]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
  Taaroa: {
    fronts: [
      F('HA', 'glide', 'https://www.taaroa-hydrofoil.com/shop/wgfw2105fra-front-wing-ha1050-153', [["1050",1050,1000],["1200",1200,1100]]),
    ],
    stabs: [], fuselages: [], masts: [], pick: {},
  },
};

const uniq = (own, generic) => [
  ...own.map((p) => ({ ...p, brand: null })),
  ...generic.map((p) => ({ ...p, brand: GENERIC })),
];

export function partsFor(brand) {
  const b = BRANDS[brand] || { stabs: [], fuselages: [], masts: [] };
  return {
    stabs: uniq(b.stabs, GENERIC_PARTS.stabs),
    fuselages: uniq(b.fuselages, GENERIC_PARTS.fuselages),
    masts: uniq(b.masts, GENERIC_PARTS.masts),
  };
}

// une très grande aile a besoin d'un grand stab et d'un fuselage long pour rester stable
export function defaultParts(brand, area = 0) {
  const p = (BRANDS[brand] && BRANDS[brand].pick) || {};
  const d = { stab: p.stab || 'Moyen 200', fuselage: p.fuselage || 'Moyen 660', mast: p.mast || 'Carbone 75' };
  if (area < 1800) return d;
  const { stabs, fuselages } = partsFor(brand);
  return { ...d, stab: stabs.reduce((a, b) => (b.area > a.area ? b : a)).name, fuselage: fuselages.reduce((a, b) => (b.length > a.length ? b : a)).name };
}

const byName = (list, name) => list.find((x) => x.name === name) || list[0];

// sélection (noms) -> géométrie en mètres, prête pour le solveur
export function resolve(sel) {
  const custom = sel.brand === CUSTOM;
  let size, shape, src = null, title, outline = null, thick = null;
  if (custom) {
    size = { area: sel.custom.area, span: sel.custom.span, chord: null, est: false };
    shape = SHAPES[sel.custom.shape] || SHAPES.allround;
    title = `Sur mesure ${sel.custom.area}`;
  } else {
    const fam = BRANDS[sel.brand].fronts.find((f) => f.model === sel.model);
    size = byName(fam.sizes, sel.size);
    shape = SHAPES[fam.shape];
    src = fam.src;
    outline = OUTLINES[`${sel.brand}|${sel.model}|${size.name}`] || OUTLINES[`${sel.brand}|${sel.model}`] || null;
    thick = T_C[`${sel.brand}|${sel.model}|${size.name}`] || T_C[`${sel.brand}|${sel.model}`] || null;
    title = `${sel.brand} ${sel.model} ${size.name}`;
  }
  const tags = [FINISH[sel.finish], JOINTS[sel.joints]].map((x) => x && x.tag).filter(Boolean);
  if (tags.length) title += ` (${tags.join(', ')})`;
  const parts = partsFor(sel.brand);
  const stab = byName(parts.stabs, sel.stab), fus = byName(parts.fuselages, sel.fuselage), mast = byName(parts.masts, sel.mast);
  return {
    title, src, shapeLabel: shape.label, outline, thick, custom, finish: sel.finish, joints: sel.joints,
    front: { ...shape, ...(thick && { tc: thick.tc }), area: size.area * 1e-4, span: size.span * 1e-3, chord: size.chord ? size.chord * 1e-3 : null, incidence: 1.5, outline },
    stab: { ...STAB_SHAPE, area: stab.area * 1e-4, span: stab.span * 1e-3, chord: null, incidence: -1 + (sel.shim || 0) },
    fuselage: { length: fus.length * 1e-3, diameter: 0.026 },
    mast: { length: mast.length * 1e-3, chord: mast.chord * 1e-3, tc: mast.thick / mast.chord },
    estimated: [size.est && 'aile avant', stab.est && 'stab', fus.est && 'fuselage', mast.est && 'mât'].filter(Boolean),
  };
}

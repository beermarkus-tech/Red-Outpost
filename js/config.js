// Alle Zahlen zum Balancing an einem Ort
export const WRECK={x:250,z:-330};          // fremdes Signal
export const DRILL={x:-93,z:-438};         // Bohrturm im Krater, flache Stelle ohne Steine
export const ICE={x:-9,z:-49,r:7};           // Eisfeld in Sichtweite der Kapsel, flache Stelle
export const CAVE_DEPTH=40,LIFT_TIME=13;    // Meter bis zur Höhle, Sekunden Fahrt
export const LIFT_COST={eisen:4,metall:2,glas:1};
export const DAY=1200;                      // Sekunden pro Marstag im Spiel
export const O2_TIME=270;                   // Sekunden Luft im normalen Tank
export const OXIT_O2=.22;                   // Anteil des Tanks pro Oxit
export const CAP_O2=5;                      // Notreserve der Kapsel in Tankfüllungen
// Versorgung (js/station.js). Strom in kW, Energie in kW mal Sekunden Spielzeit
export const SOLAR_KW=4,BAT_CAP=700;        // Spitzenleistung je Solarfeld, Speicher je Batterie
export const POWER={atm:.6,beet:.3,water:1,ice:1};
export const DUST_DAY=.15,DUST_STORM=.004;  // Staub auf Solarfeldern pro Tag, pro Sekunde Sturm
export const ICE_TIME=30,ICE_MAX=12,ICE_WATER=2,MELT_TIME=8; // Sekunden je Eis, Platz im Bohrer, Liter je Eis, Sekunden zum Schmelzen
export const WASH=6,WATER_CROP=2;           // Liter zum Auswaschen und Angießen
export const WATER_MAX=60,FOOD_MAX=60;
export const START={wasser:16,nahrung:12},EAT={wasser:4,nahrung:3}; // Vorrat der Kapsel und Verbrauch pro Marstag
export const CROPS={salat:{t:'Salat',n:3,tage:.5,d:'reift in einem halben Tag'},kartoffel:{t:'Kartoffeln',n:10,tage:1.5,d:'reifen in anderthalb Tagen'}}; // n: Rationen
export const CAP=60,CAP_BIG=120;            // Tragkraft
export const GEN_BURN=75;                   // Sekunden pro Oxit im Sauerstofferzeuger
export const GEN_MAX=20,SMELT_TIME=7,SMELT_MAX=20;
export const ITEMS={
  stein:{n:'Stein',c:'#b0674a'},metall:{n:'Metallteil',c:'#aab4bd'},oxit:{n:'Oxit',c:'#9fe3ff'},
  eisenerz:{n:'Eisenerz',c:'#7d3f35'},silikat:{n:'Silikat',c:'#bfe6c8'},eisen:{n:'Eisenbarren',c:'#d5dade'},glas:{n:'Glas',c:'#c9f5ee'},eis:{n:'Eis',c:'#e6f4fb'}
};
export const RECIPES=[
  {id:'pick1',n:'Spitzhacke',d:'Baut Felsen und Erzadern ab.',cost:{stein:3,metall:2},once:s=>s.tools.pick>=1},
  {id:'pick2',n:'Eisenspitzhacke',d:'Doppelt so schnell, mehr Ertrag.',cost:{eisen:4,metall:2},need:s=>s.tools.pick>=1,once:s=>s.tools.pick>=2},
  {id:'metall',n:'2 Metallteile',d:'Beim Bauen nimmst du fehlende Metallteile auch direkt aus Eisenbarren.',cost:{eisen:1}},
  {id:'tank',n:'Großer Sauerstofftank',d:'75 % mehr Luft für weite Wege.',cost:{eisen:4,glas:2},once:s=>s.tools.tank},
  {id:'frame',n:'Tragegestell',d:'Du trägst doppelt so viel.',cost:{eisen:3,metall:3},once:s=>s.tools.frame}
];
export const BUILD=[
  {id:'floor',n:'Boden',k:'cell',cost:{stein:4}},{id:'wall',n:'Wand',k:'edge',cost:{stein:3}},
  {id:'door',n:'Tür',k:'edge',cost:{stein:3,metall:1}},{id:'window',n:'Fenster',k:'edge',cost:{stein:2,silikat:1}},
  {id:'roof',n:'Dach',k:'roof',cost:{stein:4}},
  {id:'gen',n:'Sauerstofferzeuger',k:'obj',r:.5,cost:{stein:4,metall:2,oxit:2}},
  {id:'solar',n:'Solarfeld',k:'obj',r:1.1,cost:{metall:2,silikat:2}},
  {id:'battery',n:'Batterie',k:'obj',r:.45,cost:{metall:2,eisenerz:2}},
  {id:'atm',n:'Luftwandler',k:'obj',r:.5,cost:{stein:4,metall:2,silikat:1}},
  {id:'smelter',n:'Schmelzofen',k:'obj',r:.65,cost:{stein:10,oxit:3}},
  {id:'ice',n:'Eisbohrer',k:'obj',r:.6,cost:{eisen:2,metall:1}},
  {id:'water',n:'Wasseraufbereiter',k:'obj',r:.45,cost:{stein:2,metall:1,glas:1}},
  {id:'beet',n:'Pflanzbeet',k:'obj',r:.6,cost:{stein:4,metall:1,glas:2}},
  {id:'crate',n:'Kiste',k:'obj',r:.5,cost:{stein:4,metall:1}},{id:'bed',n:'Bett',k:'obj',r:.7,cost:{stein:2,metall:2}},
  {id:'lamp',n:'Lampe',k:'obj',r:.18,cost:{metall:1,silikat:1}},
  {id:'antenna',n:'Antenne',k:'obj',r:.4,cost:{eisen:3,glas:1,metall:1}}
];
export const METALL_JE_EISEN=2;             // so viele Metallteile ergibt ein Eisenbarren
export const SMELT={eisenerz:'eisen',silikat:'glas'};
// Eisenbarren, die für fehlende Metallteile einspringen. -1: Material reicht nicht
export const ersatz=(c,inv)=>{
  const n=Math.ceil(Math.max(0,(c.metall||0)-(inv.metall||0))/METALL_JE_EISEN);
  return Object.entries(c).every(([k,v])=>k==='metall'||(inv[k]||0)>=v)&&(!n||(inv.eisen||0)>=(c.eisen||0)+n)?n:-1};

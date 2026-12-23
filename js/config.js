// Alle Zahlen zum Balancing an einem Ort
export const WRECK={x:250,z:-330};          // fremdes Signal
export const DRILL={x:-93,z:-438};         // Bohrturm im Krater, flache Stelle ohne Steine
export const CAVE_DEPTH=40,LIFT_TIME=13;    // Meter bis zur Höhle, Sekunden Fahrt
export const LIFT_COST={eisen:4,metall:2,glas:1};
export const DAY=1200;                      // Sekunden pro Marstag im Spiel
export const O2_TIME=270;                   // Sekunden Luft im normalen Tank
export const OXIT_O2=.22;                   // Anteil des Tanks pro Oxit
export const CAP=60,CAP_BIG=120;            // Tragkraft
export const GEN_BURN=75;                   // Sekunden pro Oxit im Sauerstofferzeuger
export const GEN_MAX=20,SMELT_TIME=7,SMELT_MAX=20;
export const ITEMS={
  stein:{n:'Stein',c:'#b0674a'},metall:{n:'Metallteil',c:'#aab4bd'},oxit:{n:'Oxit',c:'#9fe3ff'},
  eisenerz:{n:'Eisenerz',c:'#7d3f35'},silikat:{n:'Silikat',c:'#bfe6c8'},eisen:{n:'Eisenbarren',c:'#d5dade'},glas:{n:'Glas',c:'#c9f5ee'}
};
export const RECIPES=[
  {id:'pick1',n:'Spitzhacke',d:'Baut Felsen und Erzadern ab.',cost:{stein:3,metall:2},once:s=>s.tools.pick>=1},
  {id:'pick2',n:'Eisenspitzhacke',d:'Doppelt so schnell, mehr Ertrag.',cost:{eisen:4,metall:2},need:s=>s.tools.pick>=1,once:s=>s.tools.pick>=2},
  {id:'metall',n:'2 Metallteile',d:'Für Türen, Lampen und Geräte.',cost:{eisen:1}},
  {id:'tank',n:'Großer Sauerstofftank',d:'75 % mehr Luft für weite Wege.',cost:{eisen:4,glas:2},once:s=>s.tools.tank},
  {id:'frame',n:'Tragegestell',d:'Du trägst doppelt so viel.',cost:{eisen:3,metall:3},once:s=>s.tools.frame}
];
export const BUILD=[
  {id:'floor',n:'Boden',k:'cell',cost:{stein:4}},{id:'wall',n:'Wand',k:'edge',cost:{stein:3}},
  {id:'door',n:'Tür',k:'edge',cost:{stein:3,metall:1}},{id:'window',n:'Fenster',k:'edge',cost:{stein:2,silikat:1}},
  {id:'roof',n:'Dach',k:'roof',cost:{stein:4}},
  {id:'gen',n:'Sauerstofferzeuger',k:'obj',r:.5,cost:{stein:4,metall:2,oxit:2}},
  {id:'smelter',n:'Schmelzofen',k:'obj',r:.65,cost:{stein:10,oxit:3}},
  {id:'crate',n:'Kiste',k:'obj',r:.5,cost:{stein:4,metall:1}},{id:'bed',n:'Bett',k:'obj',r:.7,cost:{stein:2,metall:2}},
  {id:'lamp',n:'Lampe',k:'obj',r:.18,cost:{metall:1,silikat:1}},
  {id:'antenna',n:'Antenne',k:'obj',r:.4,cost:{eisen:3,glas:1,metall:1}}
];
export const SMELT={eisenerz:'eisen',silikat:'glas'};

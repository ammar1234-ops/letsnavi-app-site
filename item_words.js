/* What a search asks for by item: "pistachio", "frappacino", "boba", "places with boba", "where can I get iced coffee" (Ammar, 24 Nov).
   An item is something a place serves, not a kind of place. Its places were read once, offline, out of the stored reviews, menus and
   Google's recommended dishes (navi_backend/scripts/items/build_item_index.py, then tools/items.mjs) into details/items/<city>.json,
   and are looked up here, never searched for.
   Twin of navi_backend/src/navi/domain/item_words.py: the same ITEMS table and the same reading. tests/test_item_words.py checks the
   two tables are equal and that both read tests/fixtures/item_queries.json alike (tools/items.test.mjs reads it too). Change both.
   No page in here, so plain node can test it. */
(function(){
'use strict';
/* Each item: key, the label a list shows, the item it is a kind of, `say` (every way a person types it, misspellings included) and
   `read` (the phrases counted in reviews and menus offline; "*" is one optional word). */
const ITEMS=[
  {"key":"coffee","label":"Coffee","parent":null,"say":["coffee","coffees","cofee","coffe","cofe","kofee","espresso","expresso","latte","lattes","cappuccino","capuccino","cappucino","americano","cortado","macchiato","flat white","mocha","cafe","cafes","coffee shop","coffee shops","coffeeshop","coffee house","coffeehouse","pour over","drip coffee"],"read":["coffee","espresso","latte","cappuccino","americano","cortado","macchiato","flat white","pour over"]},
  {"key":"iced_coffee","label":"Iced coffee","parent":"coffee","say":["iced coffee","ice coffee","iced coffees","cold coffee","cold brew","cold brews","coldbrew","iced latte","iced lattes","ice latte","nitro","nitro cold brew","nitro coffee","iced americano","iced mocha","iced espresso","iced macchiato"],"read":["iced coffee","ice coffee","cold brew","coldbrew","nitro cold brew","nitro coffee","iced * latte","iced latte","iced americano","iced mocha","iced espresso","iced * macchiato","iced macchiato"]},
  {"key":"frappuccino","label":"Frappuccino","parent":"coffee","say":["frappuccino","frappuccinos","frapuccino","frappucino","frapucino","frappacino","frapacino","frappachino","frapachino","frappuchino","frapuchino","frappaccino","frapp","frap","fraps","frappe","frappes","blended coffee","frozen coffee"],"read":["frappuccino","frapuccino","frappucino","frapucino","frappacino","frapacino","frappachino","frapachino","frappuchino","frappaccino","frappe","frap","blended coffee","frozen coffee"]},
  {"key":"boba","label":"Boba","parent":null,"say":["boba","bobba","boba tea","boba teas","boba drinks","bubble tea","bubble teas","bubbletea","bubble milk tea","pearl milk tea","milk tea","milk teas","milktea","tapioca","tapioca pearls","tapioca tea"],"read":["boba","bubble tea","bubbletea","pearl milk tea","milk tea","milktea","tapioca pearls","tapioca pearl"]},
  {"key":"matcha","label":"Matcha","parent":null,"say":["matcha","macha","maccha","matca","matcha latte","matcha tea","green tea latte"],"read":["matcha","green tea latte"]},
  {"key":"chai","label":"Chai","parent":null,"say":["chai","chai latte","chai tea","masala chai","dirty chai","karak"],"read":["chai","karak"]},
  {"key":"pistachio","label":"Pistachio","parent":null,"say":["pistachio","pistachios","pistacchio","pistacio","pistachoi","pistashio","pistachio latte","pistachio cream"],"read":["pistachio","pistacchio"]},
  {"key":"birria","label":"Birria","parent":null,"say":["birria","birria tacos","birria taco","quesabirria","quesabirrias","biria"],"read":["birria","quesabirria"]},
  {"key":"kunafa","label":"Kunafa","parent":null,"say":["kunafa","kunafeh","kunafah","kunaffa","knafeh","knafe","knafa","kanafeh","kanafa","kunefe","kunefeh","konafa","kenafa"],"read":["kunafa","kunafeh","kunafah","knafeh","knafe","knafa","kanafeh","kanafa","kunefe","kunefeh","konafa","kenafa"]},
  {"key":"horchata","label":"Horchata","parent":null,"say":["horchata","horchatas","orchata"],"read":["horchata"]},
  {"key":"ube","label":"Ube","parent":null,"say":["ube","ube latte","ube ice cream"],"read":["ube"]},
  {"key":"taro","label":"Taro","parent":null,"say":["taro","taro milk tea","taro tea"],"read":["taro"]},
  {"key":"croissant","label":"Croissant","parent":null,"say":["croissant","croissants","crossiant","croisant","cruffin"],"read":["croissant","cruffin"]},
  {"key":"acai","label":"Acai","parent":null,"say":["acai","acai bowl","acai bowls","assai"],"read":["acai"]},
  {"key":"tres_leches","label":"Tres leches","parent":null,"say":["tres leches","tres leche","tres leches cake","3 leches"],"read":["tres leches","tres leche"]},
  {"key":"baklava","label":"Baklava","parent":null,"say":["baklava","baklawa","baclava"],"read":["baklava","baklawa"]},
  {"key":"kolache","label":"Kolache","parent":null,"say":["kolache","kolaches","kolachi","klobasnek"],"read":["kolache","klobasnek"]},
  {"key":"churro","label":"Churros","parent":null,"say":["churro","churros"],"read":["churro"]},
  {"key":"mochi","label":"Mochi","parent":null,"say":["mochi","mochi donut","mochi donuts","mochi ice cream"],"read":["mochi"]}
];
/* The asking words read off both ends of a query, never the middle: "Day 6 Coffee" is never "6 coffee". */
const ASKING_WORDS=new Set((
  'a an any anywhere are area around at best buy by can carries carry cheap city close closest could crave '+
  'craving do does find for get give good grab great has have here i im in is it like local look looking make '+
  'makes making me my near nearby nearest need needs nice now of offer offers open order place places please real '+
  'really right sell selling sells serve serves serving shop shops should show some somewhere spot spots store '+
  'stores that the there to today tonight top town try u us wanna want we what where which who will with would '+
  'you late night morning evening afternoon midnight early'
).split(' '));
/* Words left beside an item that still ask only for it ("pistachio latte"); anything else left is read as a name ("Da Boba"). */
const ABOUT_THE_ITEM=new Set((
  'and authentic blended bowl bowls brown cake cakes caramel chocolate cold cone cones cookie cookies cream '+
  'creams croissant croissants cup cups dessert desserts drink drinks flavor flavored flavour fresh frozen gelato '+
  'homemade honey hot ice iced latte lattes lavender legit mango milk oat or pastries pastry salted shake shakes '+
  'smoothie smoothies strawberry sugar sweet sweets taco tacos tea teas vanilla vegan whipped '
).split(' '));
/* Beside "coffee" or "latte", these make it an iced coffee: "iced vanilla latte". */
const ICED_WORDS=new Set(['cold', 'ice', 'iced']);

const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['`\u2018\u2019\u02bc\u00b4]/g,'')
  .replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
/* A word's consonants, doubled letters once, the first letter kept: "frappuccino" and "frappacino" are both "frpcn". */
const skeleton=w=>w?(w[0]+w.slice(1).replace(/[aeiouyh]/g,'')).replace(/(.)\1+/g,'$1'):'';
/* Letters changed, added, dropped or swapped to make a into b; most+1 once past most. */
function edits(a,b,most){
  if(Math.abs(a.length-b.length)>most)return most+1;
  let p2=null,p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){
    const row=[i];
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(p[j]+1,row[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]?1:0));
      if(p2&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],p2[j-2]+1);
    }
    if(Math.min(...row)>most)return most+1;
    p2=p;p=row;
  }
  return p[b.length];
}
const SPELLINGS=new Map(),BY_KEY=new Map();
for(const it of ITEMS){BY_KEY.set(it.key,it);
  for(const s of [...it.say,it.key.replace(/_/g,' '),it.label]){const f=fold(s);if(!SPELLINGS.has(f))SPELLINGS.set(f,it.key);}}
/* A near miss is read only against one word of 7 letters or more: a shorter one is too near too many words ("churro", "charro"). */
const GUESSABLE=[...SPELLINGS.keys()].filter(s=>!s.includes(' ')&&s.length>=7);
const LONGEST=Math.max(...[...SPELLINGS.keys()].map(s=>s.split(' ').length));

function trim(ws){let a=0,b=ws.length;while(a<b&&ASKING_WORDS.has(ws[a]))a++;while(b>a&&ASKING_WORDS.has(ws[b-1]))b--;return ws.slice(a,b);}
function singular(w){
  if(w.length>4&&w.endsWith('es')&&SPELLINGS.has(w.slice(0,-2)))return w.slice(0,-2);
  if(w.length>3&&w.endsWith('s'))return w.slice(0,-1);
  return w;
}
/* The longest item spelling among the words, the first of equals: "iced coffee" before "coffee". */
function found(ws){
  for(let size=Math.min(LONGEST,ws.length);size>0;size--)for(let a=0;a+size<=ws.length;a++){
    const ph=ws.slice(a,a+size);
    for(const s of [ph.join(' '),[...ph.slice(0,-1),singular(ph[ph.length-1])].join(' ')]){const k=SPELLINGS.get(s);if(k)return [k,a,a+size];}
  }
  return null;
}
/* A word spelt off a spelling of 7 letters or more: the same skeleton (5 letters or more) or one letter off, two for long words, and
   only with the spelling's first two letters and last letter, and no two items as near: "american" is not "americano". */
function nearMiss(ws){
  for(let at=0;at<ws.length;at++){
    const w=singular(ws[at]);if(w.length<6||/^\d+$/.test(w))continue;
    const shape=skeleton(w),best=new Map();
    for(const s of GUESSABLE){
      if(s.slice(0,2)!==w.slice(0,2)||s[s.length-1]!==w[w.length-1])continue;
      const most=s.length>=9&&w.length>=8?2:1,e=shape.length>=5&&skeleton(s)===shape?0:edits(w,s,most);
      if(e<=most){const k=SPELLINGS.get(s);best.set(k,Math.min(best.has(k)?best.get(k):e,e));}
    }
    if(best.size){const n=Math.min(...best.values()),keys=[...best].filter(([,e])=>e===n).map(([k])=>k);if(keys.length===1)return [keys[0],at,at+1];}
  }
  return null;
}
/* The item a query asks for: {key,label,said,rest,plain}, or null for none (a kind of place, "tacos", is left to the search). plain:
   the words left ask only for the item ("places with boba"); else they are likely a name ("Da Boba"), which then comes first. */
function readItem(q){
  const ws=trim(fold(q).split(' ').filter(Boolean));if(!ws.length)return null;
  // a guessed spelling ("pistacho", but also "corrado" for cortado) may be a place's name: never the item alone, so a name that
  // answers still comes first
  const exact=found(ws),f=exact||nearMiss(ws);if(!f)return null;
  let [key,a,b]=f,left=[...ws.slice(0,a),...ws.slice(b)].filter(w=>!ASKING_WORDS.has(w));
  if(key==='coffee'&&left.some(w=>ICED_WORDS.has(w))){key='iced_coffee';left=left.filter(w=>!ICED_WORDS.has(w));}
  return {key,label:BY_KEY.get(key).label,said:ws.slice(a,b).join(' '),rest:left.join(' '),plain:!!exact&&left.every(w=>ABOUT_THE_ITEM.has(w)||SPELLINGS.has(w))};
}

window.NAVI_ITEMS={ITEMS,BY_KEY,fold,skeleton,readItem};
})();

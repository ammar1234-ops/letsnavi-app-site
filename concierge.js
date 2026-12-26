/* The NAVI page as a city concierge (Ammar approved the "concierge" design, 24 Nov 2026).
   It dresses and extends the NAVI page that index.html, navi_api.js and navi_brain.js already run; it does not answer questions itself.
   Every answer still comes from NAVI 1.0 (POST /api/concierge/query) or, when that cannot be reached, from the map's own data
   (navi_brain.js), so the guest question limit, sign in and Create account, history and the offline answer all stay as they were.
   What it adds:
   - the empty page: a greeting for the city's time, four shortcuts (Tonight, Eat, Plan my day, Book) that each ask NAVI in one tap,
     Your bookings (only bookings the person confirmed), and Try asking; the four shortcuts again as chips over the box;
   - one place card for every answer, the map's own: photos, kind in its category colour, rating, open status, Directions, Save,
     Show on map and See more; after three cards, the rest as short rows;
   - a plan as a timeline, the times taken from NAVI's own reply, the line between stops saying how far apart they are;
   - for a booking question, a "NAVI suggests" card. NAVI does not hold tables: Book opens the place's own reservation page or website,
     from LETSNAVI's stored record (GET /api/places/{id}/profile, never the bare /api/places/{id}), or Call when only a phone is stored.
     A place with neither is skipped, so no Book button ever does nothing. "Did you book it? Yes, save it" adds it to Your bookings
     and to Wallet, in this browser. Where Book goes is booking_core.js bookLink, the same as the place card's Book: an OpenTable or
     Resy page opens with the party (and the day, where its links carry one) already chosen; with no booking link, Call when a phone
     is stored, else Website. The list is bookings_core.js (atlas.bookings), the one the Wallet and the place card use: this page
     keeps no list of its own, and the Book tap's question is asked once (bookings_ui.js does not ask again on return while this
     page's question is on screen, and its answer settles this one);
   - the tour waits for "Show these on the map" instead of taking the page away while the answer is read;
   - a quiet Premium line, once, under the first booking card: what Premium is (unlimited NAVI questions) and its free first week
     (read from GET /api/billing/premium/plans: backend core/billing.py gives a free trial, 7 days today, to an account that never had Premium).
   The rules it keeps are in concierge_core.js (tested in tools/concierge.test.mjs). Loaded last; uses the page's globals. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const C=window.NAVI_CC_CORE,BC=window.NAVI_BOOKCORE,BS=window.NAVI_BOOKINGS,CDN='https://cdn.letsnavi.com/',PREM='atlas.premiumHint';
const store=(()=>{try{return window.localStorage;}catch(e){return {getItem:()=>null,setItem:()=>{}};}})();

/* ---------------------------------------------------------------- style: the build 30 token set only
   sizes 11/13/15/17/20/26 · weights 400/600/700 · corners 8/12/20/full · heights 32/44/52 · spacing 4/8/12/16/24/32.
   The page's older rules carry !important in many places (index.html), so these are scoped to #askPanel and win the same way. */
const css=`
/* Ammar, 26 Nov 2026: NAVI is a page like Community, Wallet and Profile: filled solid, no opacity, no glass (#57). */
#askPanel{--cc-bg:#050506;--cc-sf:#0d0d10;--cc-sf2:#131316;--cc-ln:rgba(255,255,255,.14);--cc-tx:#F4F4F6;--cc-mu:#A3A5AE;--cc-red:#FF1238;--cc-redt:#FF1238;--cc-off:#A3A5AE}
html[data-theme=light] #askPanel{--cc-bg:#ffffff;--cc-sf:#f6f6f8;--cc-sf2:#eeeef1;--cc-ln:rgba(17,18,22,.12);--cc-tx:#111216;--cc-mu:#5F616C;--cc-redt:#D60F2F;--cc-off:#5F616C}
#askPanel.askpanel{background:var(--cc-bg) !important;opacity:1 !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;border:0 !important;box-shadow:none !important;color:var(--cc-tx)}
#askPanel.askpanel::before{display:none !important}
/* The keyboard (keyboard.js): the page stays exactly as it is, and only its box rises over it, with the kept words (constraint_chips.js) on
   top (Ammar, 25 Dec 2026: "Actual screen should never move, message box should just pop up."). The page's own colour stands round the box,
   so no line of the conversation shows beside it. The conversation gets that much more room at its end: nothing moves, and its last line
   can still be pulled up into sight. */
#askPanel.askpanel{top:var(--vvt,0px)}
#askPanel>.apform,#askPanel>.nv-chips{transition:translate .28s cubic-bezier(.38,.7,.125,1),clip-path .28s cubic-bezier(.38,.7,.125,1)}
html[data-kbon="1"] #askPanel>.apform,html[data-kbon="1"] #askPanel>.nv-chips{translate:0 calc(var(--lift,0px)*-1)}
html[data-kbon="1"] #askPanel>.apform{clip-path:inset(-8px -60px -40px)}
html[data-kbon] #askPanel>.nv-chips{background:var(--cc-bg)}
html[data-kbon="1"] #askPanel>.apbody{padding-bottom:calc(24px + max(0px,var(--kb,0px) - var(--tabh,58px))) !important}
#askPanel svg.cci{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:0 0 auto}
#askPanel .cclab{font-family:var(--pixel);font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--cc-mu)}
#askPanel .spark,#askPanel .spk{color:var(--cc-red);font-style:normal}

/* header: NAVI · city · time, new chat, history, back to the map */
#askPanel>.aphead{display:flex;align-items:center;gap:4px;height:56px;padding:0 4px 0 16px !important;border-bottom:1px solid var(--cc-ln) !important;box-sizing:border-box}
#askPanel .aptitle{flex:1;min-width:0;display:flex;align-items:baseline;gap:8px;white-space:nowrap;overflow:hidden;font-family:var(--mono);font-size:17px;font-weight:700;letter-spacing:-.02em;color:var(--cc-tx) !important}
#askPanel .aptitle small{display:inline;margin:0;font-family:var(--mono);font-size:13px;font-weight:400;letter-spacing:0;text-transform:none;color:var(--cc-mu) !important;overflow:hidden;text-overflow:ellipsis}
#askPanel .apbtns{display:flex;gap:0}
#askPanel .apbtns .iconbtn{width:44px;height:44px;display:grid;place-items:center;padding:0;border:0 !important;border-radius:999px;background:transparent !important;color:var(--cc-tx);box-shadow:none !important}
#askPanel .apbtns .iconbtn svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#askPanel .apbtns .iconbtn:active{background:var(--cc-sf2) !important}
/* Plan my day is NAVI's own section (Ammar, 27 Nov 2026): the Ask NAVI | Plan my day tabs always show. */

/* body and the empty page */
#askPanel>.apbody{padding:0 16px 24px !important;scrollbar-color:var(--cc-sf2) transparent}
#askPanel .aphello{text-align:left;padding:24px 0 8px !important}
#askPanel .aphello .hi{margin:0;font-family:var(--mono);font-size:24px;font-weight:700;letter-spacing:-.02em;line-height:1.2;background:none !important;-webkit-background-clip:initial !important;background-clip:initial !important;color:var(--cc-tx) !important}
#askPanel .aphello .sub{margin:4px 0 0;min-height:0;font-family:var(--mono);font-size:15px;line-height:1.4;color:var(--cc-mu) !important;text-shadow:none}
#askPanel .aphello .sub b{color:var(--cc-tx);font-weight:600}
.ccintents{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}
#askPanel .ccintent{display:grid;grid-template-columns:20px 1fr;column-gap:12px;row-gap:2px;align-items:center;align-content:center;min-height:52px;padding:12px;border:1px solid var(--cc-ln);border-radius:12px;background:var(--cc-sf);color:var(--cc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
#askPanel .ccintent svg{grid-row:1/3}
#askPanel .ccintent b{font-size:15px;font-weight:600}
#askPanel .ccintent small{font-size:13px;color:var(--cc-mu)}
#askPanel .ccintent:active{border-color:var(--cc-red)} #askPanel .ccintent:active svg{color:var(--cc-red)}
.ccsec{margin-top:24px}
.ccsech{display:flex;align-items:center;justify-content:space-between;min-height:44px}
#askPanel .cclink{min-height:44px;padding:0 0 0 12px;border:0;background:none;font-family:var(--mono);font-size:13px;font-weight:600;color:var(--cc-tx);display:flex;align-items:center;gap:4px;cursor:pointer}
#askPanel .cclink svg{width:16px;height:16px}
.ccbks{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px}
#askPanel .ccbk{flex:0 0 auto;width:248px;display:grid;grid-template-columns:44px 1fr;column-gap:12px;align-items:center;padding:12px;border:1px solid var(--cc-ln);border-radius:12px;background:var(--cc-sf);color:var(--cc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
#askPanel .ccbk .th{grid-row:1/3}
#askPanel .ccbk b{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#askPanel .ccbk small{font-size:13px;color:var(--cc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#askPanel #apCards{display:flex !important;flex-wrap:wrap;gap:8px}
#askPanel #apCards[hidden]{display:none !important}
#askPanel #apCards button,#askPanel .ccquick button,#askPanel .ccquick .ccq-pill,#askPanel .navi .plq button{position:relative;height:32px;min-height:32px !important;padding:0 12px !important;border:1px solid var(--cc-ln) !important;border-radius:999px !important;background:transparent !important;color:var(--cc-tx) !important;font-family:var(--mono) !important;font-size:13px !important;font-weight:600 !important;line-height:1 !important;white-space:nowrap;box-shadow:none !important;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-sizing:border-box}
#askPanel .ccquick .ccq-x{position:relative;z-index:2;width:auto !important;height:24px !important;min-height:24px !important;padding:0 4px !important;margin:0 -4px 0 0 !important;border:0 !important;border-radius:999px !important;background:transparent !important;color:var(--cc-tx) !important;font-size:15px !important;font-weight:600 !important;line-height:1 !important;opacity:.82;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
#askPanel .ccquick .ccq-x:hover{opacity:1}
#askPanel #apCards button::after,#askPanel .ccquick button::after,#askPanel .navi .plq button::after{content:"";position:absolute;inset:-6px 0;pointer-events:none}
#askPanel #apCards button::before{display:none}
#askPanel .navi .plq button[aria-pressed=true]{border-color:var(--cc-red) !important;color:var(--cc-redt) !important}
#askPanel .navi .plq button.build{border:1.5px solid var(--cc-red) !important}
#askPanel .navi .plq{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}

/* the conversation */
#askPanel .aplog{gap:0;margin-top:0;padding-bottom:8px}
#askPanel .aplog .me{align-self:flex-end;margin:16px 0 0 auto;max-width:85%;padding:8px 12px;border:0 !important;border-radius:22px 22px 8px 22px;background:var(--cc-sf2) !important;color:var(--cc-tx);font-family:var(--mono);font-size:15px;line-height:1.4}
#askPanel .aplog .navi{margin-top:16px;padding:0 !important;border:0 !important;border-radius:0;background:transparent !important;box-shadow:none !important;overflow:visible;animation:none}
#askPanel .aplog .navi::before,#askPanel .aplog .navi::after{display:none !important}
#askPanel .aplog .navi .who{display:flex;align-items:center;gap:8px;margin:0;font-family:var(--pixel);font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--cc-mu)}
#askPanel .aplog .navi .who .meta{color:var(--cc-mu)}
#askPanel .aplog .navi .txt{margin-top:8px;font-family:var(--mono);font-size:15px;line-height:1.55;letter-spacing:0;color:var(--cc-tx) !important}
#askPanel .aplog .navi .txt b{color:var(--cc-tx) !important;font-weight:600}
#askPanel .aplog .navi .think{margin-top:12px;font-family:var(--mono);font-size:13px;color:var(--cc-mu)}
#askPanel .aplog .navi .think i{width:44px;height:4px;border-radius:999px}
#askPanel .aplog .navi .nv-off{margin:8px 0 0;font-size:13px;line-height:1.4;color:var(--cc-redt)}
#askPanel .aplog .navi .nb-notes{margin-top:12px} #askPanel .aplog .navi .nb-note{font-size:13px;line-height:1.4;color:var(--cc-mu)}
#askPanel .aplog .navi .nv-left,#askPanel .aplog .navi .nb-fine{font-size:13px;color:var(--cc-mu)}
#askPanel .aplog .navi .fine{margin:12px 0 0;font-family:var(--mono);font-size:13px;color:var(--cc-mu)}
#askPanel .aplog .navi .acts{display:flex;align-items:center;gap:8px;margin-top:12px;flex-wrap:wrap}
#askPanel .aplog .navi .acts button{width:44px;height:44px;padding:0;display:grid;place-items:center;border:1px solid var(--cc-ln) !important;border-radius:999px;background:transparent !important;color:var(--cc-tx);box-shadow:none !important}
#askPanel .aplog .navi .acts button svg{width:20px;height:20px}
#askPanel .aplog .navi .acts [data-act=up],#askPanel .aplog .navi .acts [data-act=down],#askPanel .aplog .navi .acts [data-act=map]{display:none}
/* "Show these on the map" is the Explore page's Ask NAVI bar (Ammar, 24 Dec 2026: "Make the Navi concierge button the same as the explore
   button"): the bar's own glass, line, shadow, corners and height (index.html .askbar), with its round red arrow at the right end. The arrow
   is drawn here, not in the markup, so an answer reopened from History has it too. */
#askPanel .aplog .navi .acts .cctour{flex:1 1 auto;min-width:0;max-width:360px;width:auto;height:46px;margin-left:6px;padding:0 5px 0 16px;display:flex;align-items:center;gap:10px;overflow:hidden;font-family:var(--mono);font-size:15px;font-weight:600;text-align:left;
  background:var(--navi-glass) !important;backdrop-filter:blur(var(--navi-blur)) !important;-webkit-backdrop-filter:blur(var(--navi-blur)) !important;border:1px solid var(--glass-line) !important;border-radius:22px;box-shadow:var(--shadow-glass) !important}
#askPanel .aplog .navi .acts .cctour span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#askPanel .aplog .navi .acts .cctour::after{content:"";flex:none;width:34px;height:34px;border-radius:50%;box-shadow:var(--shadow-primary);
  background:var(--accent) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12h13M13 6l6 6-6 6'/%3E%3C/svg%3E") center/18px 18px no-repeat}
@media (max-width:413px){#askPanel .aplog .navi .acts .cctour{padding-left:14px;gap:8px;font-size:13px}}
@media (max-width:389px){#askPanel .aplog .navi .acts .cctour{padding-left:12px;gap:6px;font-size:12px}}
@media (max-width:374px){#askPanel .aplog .navi .acts .cctour svg{display:none}}
/* On a phone the answer's buttons stay on one row: the more button fell to a line of its own (the concierge test, 27 Nov 2026) */
@media (max-width:440px){#askPanel .aplog .navi .acts{flex-wrap:nowrap;gap:6px}
  #askPanel .aplog .navi .acts button{width:40px;height:40px;flex:none}}
#askPanel .aplog .navi .acts .menu{flex-basis:100%}
#askPanel .aplog .old .cc-prop .btns,#askPanel .aplog .old .cc-ask,#askPanel .aplog .old .cc-find{display:none}

/* the map's place card, one action row */
#askPanel .cc-card{margin-top:12px;border:1px solid var(--cc-ln);border-radius:22px;background:var(--cc-sf);overflow:hidden;color:var(--cc-tx);font-family:var(--mono)}
#askPanel .cc-ph{display:flex;gap:4px;height:96px;overflow-x:auto;scrollbar-width:none;background:var(--cc-sf2)}
#askPanel .cc-ph img{height:100%;flex:1 0 34%;min-width:34%;object-fit:cover;display:block}
#askPanel .cc-ph img:first-child{flex-basis:46%}
#askPanel .cc-cb{padding:12px 16px}
#askPanel .cc-kind{font-size:13px;color:var(--cc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#askPanel .cc-kind .cg,#askPanel .cc-rowp small .cg,#askPanel .cc-stop small .cg{color:var(--cf);margin-right:4px;font-size:13px}
#askPanel .cc-name{margin-top:4px;font-size:17px;font-weight:700;letter-spacing:-.02em;line-height:1.2}
#askPanel .cc-meta{margin-top:4px;font-size:13px}
#askPanel .cc-meta .st{color:var(--cc-red)}
#askPanel .cc-state{display:inline-flex;align-items:center;gap:4px;margin-top:8px;min-height:24px;padding:0 8px;border-radius:999px;font-size:13px;font-weight:600;color:var(--cc-st);background:color-mix(in srgb,var(--cc-st) 14%,transparent)}
#askPanel .cc-state.ok{--cc-st:var(--cc-redt)} #askPanel .cc-state.off{--cc-st:var(--cc-off)} #askPanel .cc-state.na{--cc-st:var(--cc-mu);background:none;border:1px dashed var(--cc-ln)}
#askPanel .cc-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px} #askPanel .cc-chips span{font-size:13px;color:var(--cc-mu)}
#askPanel .cc-chips span+span::before{content:"·";margin-right:4px}
#askPanel .cc-why{margin:8px 0 0;font-size:13px;line-height:1.4;color:var(--cc-mu);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
#askPanel .cc-row{display:flex;align-items:center;gap:8px;margin-top:12px}
#askPanel .cc-btn{height:44px;padding:0 16px;border:1px solid var(--cc-ln) !important;border-radius:999px;background:transparent !important;color:var(--cc-tx);font-family:var(--mono);font-size:13px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;text-decoration:none;box-shadow:none !important;cursor:pointer}
#askPanel .cc-btn.ic{width:44px;padding:0}
#askPanel .cc-btn.ic svg{width:20px;height:20px}
#askPanel .cc-btn.main{border:1.5px solid var(--cc-red) !important}
#askPanel .cc-btn.txt{border:0 !important;padding:0 4px;margin-left:auto;text-decoration:underline;text-underline-offset:3px}
#askPanel .cc-btn:active{background:var(--cc-sf2) !important}
#askPanel .th{display:grid;place-items:center;width:44px;height:44px;border-radius:8px;background:var(--cc-sf2);overflow:hidden;color:var(--cf,var(--cc-mu))}
#askPanel .th img{width:100%;height:100%;object-fit:cover;display:block}
#askPanel .th .cg{font-size:20px;margin:0}
#askPanel .cc-more{margin-top:12px;border:1px solid var(--cc-ln);border-radius:22px;overflow:hidden}
#askPanel .cc-rowp{width:100%;display:grid;grid-template-columns:44px 1fr auto;column-gap:12px;align-items:center;min-height:68px;padding:12px 16px;border:0;border-top:1px solid var(--cc-ln);background:var(--cc-sf);color:var(--cc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
#askPanel .cc-rowp:first-child{border-top:0}
#askPanel .cc-rowp .th{grid-row:1/3}
#askPanel .cc-rowp b,#askPanel .cc-rowp small{grid-column:2;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#askPanel .cc-rowp b{font-size:15px;font-weight:600}
#askPanel .cc-rowp small{font-size:13px;color:var(--cc-mu)}
#askPanel .cc-rowp em{grid-column:3;grid-row:1/3;font-style:normal;font-size:13px;font-weight:600;color:var(--cc-red)}

/* the plan */
#askPanel .cc-plan{margin-top:12px;border:1px solid var(--cc-ln);border-radius:22px;background:var(--cc-sf);overflow:hidden;font-family:var(--mono);color:var(--cc-tx)}
#askPanel .cc-plan .hd{padding:16px 16px 4px}
#askPanel .cc-plan .sum{margin-top:4px;font-size:15px;font-weight:600}
#askPanel .cc-plan ol{list-style:none;display:block;margin:0;padding:4px 0 8px}
#askPanel .aplog .navi .cc-plan li{display:block;opacity:1;transform:none;padding:0;border-radius:0;background:none;cursor:default;font-family:var(--mono)}
#askPanel .cc-stop{width:100%;display:grid;grid-template-columns:88px 44px minmax(0,1fr);column-gap:12px;align-items:center;min-height:60px;padding:8px 16px;border:0;background:transparent;color:var(--cc-tx);text-align:left;font-family:var(--mono);cursor:pointer}
#askPanel .cc-stop .tm{font-size:13px;font-weight:600;white-space:nowrap;color:var(--cc-redt)}
#askPanel .cc-stop .tm.n{color:var(--cc-mu)}
#askPanel .cc-stop>span:last-child{min-width:0}
#askPanel .cc-stop b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#askPanel .cc-stop small{display:block;font-size:13px;color:var(--cc-mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#askPanel .aplog .navi .cc-plan li.cc-leg{display:flex;align-items:center;gap:8px;padding:0 16px 0 137px;min-height:24px;font-size:13px;color:var(--cc-mu)}
#askPanel .aplog .navi .cc-plan li.cc-leg::before{content:"";width:2px;height:16px;border-radius:999px;background:var(--cc-red);opacity:.5}

/* NAVI suggests: a table, and how to book it */
#askPanel .cc-prop{margin-top:12px;padding:16px;border:1.5px solid var(--cc-red);border-radius:22px;background:var(--cc-sf);font-family:var(--mono);color:var(--cc-tx)}
#askPanel .cc-prop .cc-top{display:grid;grid-template-columns:64px 1fr;column-gap:12px;align-items:center;margin-top:12px}
#askPanel .cc-prop .th{width:64px;height:64px}
#askPanel .cc-prop .cc-name{margin-top:0}
#askPanel .cc-prop .cc-kind{white-space:normal}
#askPanel .cc-prop .note{margin:12px 0 0;font-size:13px;line-height:1.4;color:var(--cc-mu)}
#askPanel .cc-prop .btns{display:flex;gap:8px;margin-top:12px}
#askPanel .cc-prop .btns .main{flex:1}
#askPanel .cc-find{margin-top:12px;font-size:13px;color:var(--cc-mu)}
#askPanel .cc-ask{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
#askPanel .cc-said{margin:12px 0 0;font-family:var(--mono);font-size:15px;line-height:1.55;color:var(--cc-tx)}
#askPanel .cc-prem{display:flex;align-items:center;gap:8px;margin-top:12px;padding:0 0 0 12px;border-radius:12px;background:var(--cc-sf);font-family:var(--mono);font-size:13px;line-height:1.4;color:var(--cc-mu)}
#askPanel .cc-prem span{flex:1;padding:8px 0}
#askPanel .cc-prem button{width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:999px;background:transparent;color:var(--cc-mu);cursor:pointer}

/* the box, with the shortcuts over it */
#askPanel>.ccquick{flex:0 0 auto;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:8px 16px 0;width:100%;max-width:760px;margin:0 auto;box-sizing:border-box}
#askPanel.planning>.ccquick{display:none}
#askPanel>.apform{display:flex;align-items:flex-end;gap:8px;margin:8px auto 12px !important;width:calc(100% - 32px) !important;padding:4px 4px 4px 16px !important;min-height:52px !important;border:1px solid var(--cc-ln) !important;border-radius:22px !important;background:var(--cc-sf) !important;box-shadow:0 0 0 60px var(--cc-bg) !important;clip-path:inset(-8px -60px -12px);box-sizing:border-box}
#askPanel>.apform:focus-within{border-color:var(--cc-red) !important}
/* on a phone the box is not selected until it is tapped (openAsk), and keeps the red line it had while it was */
@media (pointer:coarse){#askPanel>.apform{border-color:var(--cc-red) !important}}
#askPanel>.apform textarea{flex:1;min-width:0;align-self:center !important;height:auto !important;max-height:96px;padding:12px 0;border:0;outline:0;resize:none;background:transparent !important;color:var(--cc-tx) !important;font:400 17px/1.2 var(--mono)}
#askPanel>.apform textarea::placeholder{color:var(--cc-mu) !important}
#askPanel>.apform .go{width:44px !important;height:44px !important;border-radius:999px;border:1.5px solid transparent !important;background:var(--cc-sf2) !important;color:var(--cc-tx);box-shadow:none !important}
#askPanel>.apform .go svg{stroke:currentColor !important}
#askPanel>.apform.ready .go{border-color:var(--cc-red) !important}

/* history, sign in and the plan builder keep their own layout, in these colours */
#askPanel .aphist{margin-top:16px}
#askPanel .aphist button{min-height:44px;font-family:var(--mono);font-size:15px;color:var(--cc-tx);border-bottom:1px solid var(--cc-ln) !important;background:transparent}
#askPanel .aphist .when{font-size:13px;color:var(--cc-mu)}
#askPanel .nv-in input,#askPanel .nv-in select{height:44px;border-radius:12px}
#askPanel .nb-btns .nb-btn{min-height:44px;border-radius:999px;font-family:var(--mono);font-size:13px;font-weight:600}
#askPanel .nb-card{border-radius:22px;background:var(--cc-sf);border:1px solid var(--cc-ln) !important}
@media (prefers-reduced-motion:reduce){#askPanel .aplog .navi .think i{animation:none} #askPanel>.apform,#askPanel>.nv-chips{transition:none}}
`;

/* ---------------------------------------------------------------- icons */
const sv=d=>`<svg class="cci" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I={
  moon:sv('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  fork:sv('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1-3.5 3.5-3.5 7H17"/>'),
  route:sv('<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>'),
  book:sv('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9.5 15l2 2 3.5-3.5"/>'),
  map:sv('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>'),
  dir:sv('<path d="M3 11l18-8-8 18-2-8z"/>'),
  chev:sv('<path d="M9 6l6 6-6 6"/>'),
  eye:sv('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  phone:sv('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  x:sv('<path d="M6 6l12 12M18 6L6 18"/>'),
};
/* The four shortcuts: each asks NAVI one question, so each starts a real answer in one tap. */
const INTENTS=[
  ['tonight','Tonight','Out after dark',I.moon,'What’s good tonight?'],
  ['eat','Eat','Somewhere to eat now',I.fork,'Where should I eat right now?'],
  ['plan','Plan my day','Stops in the right order',I.route,'Plan my day today'],
  ['book','Book','A table for tonight',I.book,'Book a table for 2 tonight'],
];
const TRY=m=>[`Best tacos in ${cityN(m)}`,'Things to do this weekend','Brunch tomorrow','Free things to do'];

/* ---------------------------------------------------------------- small helpers */
const cityM=()=>(typeof current!=='undefined'&&current)||cityOf();
const cityN=m=>title(nice(m||cityM()));
const nowTime=m=>new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:TZQ(m)});
function hello(m){const h=+new Date().toLocaleString('en-US',{hour:'numeric',hourCycle:'h23',timeZone:TZQ(m)});return h<5?'Up late?':h<12?'Good morning':h<17?'Good afternoon':'Good evening';}
const today=m=>new Date().toLocaleDateString('en-CA',{timeZone:TZQ(m)});
const photoUrl=x=>x&&x[0]?(x[0].startsWith('http')?x[0]:CDN+x[0]):'';
const imgs=us=>us.map(u=>`<img src="${E(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join('');
const thumb=(u,p)=>u?`<img src="${E(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:(p&&(p.k||p.c)?catGlyph(p.k||p.c):'');
// a kind reads as a label: "Restaurant", "Fast food", never "restaurant" (the concierge test, 27 Nov 2026)
const capKind=s=>s?s[0].toUpperCase()+s.slice(1):s;
const kindText=(p,d,r)=>capKind(p.t?`${p.c} · Event`:(d&&d.pt&&!/[._]/.test(d.pt)?d.pt:(r&&r.primary_type&&!/[._]/.test(r.primary_type)?r.primary_type:p.c||'')));
const dot=(...a)=>a.filter(Boolean).join(' · ');
function home(m){const r=MARKETS.find(x=>x[0]===m);return r?[r[3],r[2]]:null;}
const dist=km=>unit==='km'?`${km<10?km.toFixed(1):Math.round(km)} km`:`${(km*0.621371)<10?(km*0.621371).toFixed(1):Math.round(km*0.621371)} mi`;
/* The place a card stands for, read back from the card itself, so a conversation opened from history still works. */
function placeOf(el){
  let p=null;
  if(el.dataset.pid!=null&&el.dataset.pid!==''){const f=window.NAVI_PID[+el.dataset.pid];p=f&&f.properties;}
  if(!p&&el.dataset.db&&window.NAVI_DBPINS)p=NAVI_DBPINS.get(el.dataset.db);
  if(!p&&el.dataset.p){try{p=JSON.parse(el.dataset.p);}catch(e){}}
  const xy=(el.dataset.xy||'').split(',').map(Number);
  return p&&xy.length===2&&isFinite(xy[0])?{p,xy,name:el.dataset.name||p.t||p.n}:null;
}
/* data-pid for a place the map draws, data-db for a database place, else the place itself (an answer's record the map has no pin for). */
function refOf(p,xy,name){
  const ref=typeof p.pid==='number'?`data-pid="${p.pid}"`:p.kind==='dbplace'&&p.id?`data-db="${E(p.id)}"`:`data-p="${E(JSON.stringify(p))}"`;
  return `${ref} data-xy="${xy[0]},${xy[1]}" data-name="${E(name)}"`;
}
function stateOf(p,d,r){
  if(p.t)return null;
  const api=r?NAVI_TIME.apiStatus(r):null,st=api||(d&&d.h&&d.h.length?openState(d,p.m):null);
  if(!st)return {cls:'na',text:'Hours not listed'};
  return {cls:st.open?'ok':'off',text:st.text};
}

/* ---------------------------------------------------------------- one card, the map's own
   o: {p (the place as the map holds it), xy, d (its details), r (NAVI 1.0's record, when the answer came from it), why, chips[], when} */
function card(o){
  const p=o.p,r=o.r||null,d=o.d||p._d||{},name=p.t||p.n||(r&&r.title)||'';
  let ph=(d.ph||[]).map(photoUrl).filter(Boolean);if(p.t&&p.im)ph.unshift(p.im);if(!ph.length&&r&&r.image_url)ph=[r.image_url];ph=ph.slice(0,3);
  const area=p.t?(p.v||(r&&r.venue_name)):(p.lc||(r&&r.neighborhood)||placeCity(p)),g=groupOf(p.k||p.c);
  const rating=(r&&r.rating)||p.ra,reviews=(r&&r.review_count)||p.r;
  const meta=p.t||(r&&r.type==='event')?dot(o.when||(p.s?evWhen(p):''),r&&r.price_text||(p.p!=null?(p.p?'From $'+Math.round(p.p):'Free'):''),(p.tk||(r&&r.ticket_url))?'Tickets on sale':'')
    :[rating?`<span class="st">★</span> ${E(rating)}`:'',reviews?`${(+reviews).toLocaleString()} reviews`:'',E((r&&r.price_text)||PRICE(d.pl))].filter(Boolean).join(' · ');
  const st=stateOf(p,d,r),ent=savedEntry(p,o.xy,name),saved=isSaved(name,p.m,savedAt(ent));
  const link=r&&r.type!=='event'?` data-rid="${E(r.id||'')}"${r.website_url?` data-web="${E(r.website_url)}"`:''}${r.phone?` data-tel="${E(r.phone)}"`:''}`:'';
  return `<div class="cc-card g-${g}" ${refOf(p,o.xy,name)}${link}>${ph.length?`<div class="cc-ph">${imgs(ph)}</div>`:''}
    <div class="cc-cb"><div class="cc-kind">${p.k||p.c?catGlyph(p.k||p.c):''}${E(dot(kindText(p,d,r),area))}</div><div class="cc-name">${E(name)}</div>${meta?`<div class="cc-meta">${p.t?E(meta):meta}</div>`:''}
      ${st?`<div class="cc-state ${st.cls}">${E(st.text)}</div>`:''}${o.chips&&o.chips.length?`<div class="cc-chips">${o.chips.map(c=>`<span>${E(c)}</span>`).join('')}</div>`:''}${o.why?`<p class="cc-why">${o.whyHtml?o.why:E(o.why)}</p>`:''}
      <div class="cc-row"><button class="cc-btn" data-cc="dir">${I.dir}Directions</button><button class="cc-btn ic" data-cc="save" data-sname="${E(name)}" data-sm="${E(p.m||'')}" ${savedData(ent)} aria-pressed="${saved}" aria-label="${saveLabel(saved)}" title="${saveLabel(saved)}">${saveIcon(saved)}</button><button class="cc-btn ic" data-cc="map" aria-label="Show on map" title="Show on map">${I.map}</button><button class="cc-btn txt" data-cc="more">See more</button></div></div></div>`;
}
/* After three cards, the rest of a long answer as short rows: tap one for its full listing. */
function row(o){
  const p=o.p,r=o.r||null,d=o.d||p._d||{},name=p.t||p.n||(r&&r.title)||'',u=photoUrl((d.ph||[])[0])||(p.t&&p.im)||(r&&r.image_url)||'';
  const st=stateOf(p,d,r),rating=(r&&r.rating)||p.ra;
  return `<button class="cc-rowp g-${groupOf(p.k||p.c)}" ${refOf(p,o.xy,name)} data-cc="more"><span class="th">${thumb(u,p)}</span><b>${E(name)}</b><small>${p.k||p.c?catGlyph(p.k||p.c):''}${E(dot(kindText(p,d,r),st?st.text:(o.when||'')))}</small><em>${rating?'★ '+E(rating):''}</em></button>`;
}
function list(os){return os.slice(0,3).map(card).join('')+(os.length>3?`<div class="cc-more">${os.slice(3).map(row).join('')}</div>`:'');}
/* A plan: its stops in order, each time as NAVI's reply says it, and how far apart the stops are. */
function plan(os,reply,m){
  const names=os.map(o=>o.p.t||o.p.n||(o.r&&o.r.title)||''),times=C.timesOf(reply,names);
  const rows=os.map((o,i)=>{const p=o.p,d=o.d||p._d||{},u=photoUrl((d.ph||[])[0])||(o.r&&o.r.image_url)||'';
    const leg=i?`<li class="cc-leg">${E(C.legText(KM(os[i-1].xy,o.xy),unit))}</li>`:'';
    return leg+`<li><button class="cc-stop g-${groupOf(p.k||p.c)}" ${refOf(p,o.xy,names[i])} data-cc="more"><span class="tm${times[i]?'':' n'}">${times[i]?E(times[i]):'Stop '+(i+1)}</span><span class="th">${thumb(u,p)}</span><span><b>${E(names[i])}</b><small>${p.k||p.c?catGlyph(p.k||p.c):''}${E(dot(kindText(p,d,o.r),p.lc||(o.r&&o.r.neighborhood)||placeCity(p)))}</small></span></button></li>`;}).join('');
  const first=times.find(Boolean),last=[...times].reverse().find(Boolean);
  return `<div class="cc-plan"><div class="hd"><div class="cclab">Plan · ${E(cityN(m))}</div><div class="sum">${os.length} stops${first&&last&&first!==last?` · ${E(first)} to ${E(last)}`:''}</div></div><ol>${rows}</ol></div>`;
}

/* ---------------------------------------------------------------- the empty page */
function home_(){
  const m=cityM();
  $('apNow').textContent=`${cityN(m)} · ${nowTime(m)}`;
  $('apHi').textContent=hello(m);
  $('apCards').innerHTML=TRY(m).map(t=>`<button data-q="${E(t)}">${E(t)}</button>`).join('');
  bookings();
}
/* Your bookings: the bookings the person confirmed, today and later, from the one list (bookings_core.js). Book taps not answered yet
   are not bookings and do not show here. "Tonight · 7:30 PM · Table for 2"; "Day not set" for one saved without a day. */
const bkLine=(b,t)=>dot(b.date?C.dayLabel(b.date,t):'Day not set',b.time?BC.filledLine({time:b.time}):'',b.party?`Table for ${b.party}`:'');
function bookings(){
  const m=cityM(),sec=$('ccBkSec');
  const list=BS?BS.upcoming(store,today(m)).filter(b=>b.status==='booked'):[];
  if(sec){sec.hidden=!list.length;
    $('ccBks').innerHTML=list.map(b=>`<button class="ccbk g-${groupOf(b.c||'')}" data-bk="${E(b.id)}"><span class="th">${b.c?catGlyph(b.c):''}</span><b>${E(b.name)}</b><small>${E(bkLine(b,today(b.m||m)))}</small></button>`).join('');}
  wallet();
}
/* Wallet › Bookings is drawn by bookings_ui.js, the one Bookings section; this only asks it to draw again. */
function wallet(){const el=$('wlBookings');if(el&&window.NAVI_BOOKING)NAVI_BOOKING.renderWallet(el,cityM());}
function openBooking(id){
  const b=BS&&BS.read(store).find(x=>x.id===id);if(!b)return;
  if(typeof openSavedPlace==='function')openSavedPlace({name:b.name,m:b.m,xy:b.xy,c:b.c,db:b.db});
}

/* ---------------------------------------------------------------- what the buttons do */
let activeMode=null; // null | 'tonight' | 'eat' | 'plan' | 'book'
function renderQuickModes(){
  const ccq=$('ccQuick');if(!ccq)return;
  if(activeMode){
    const it=INTENTS.find(x=>x[0]===activeMode);
    if(it){
      ccq.innerHTML=`<span class="ccq-pill ccq-active" data-active-mode="${it[0]}"><span>${E(it[1])}</span><button type="button" class="ccq-x" data-clear-mode="${it[0]}" aria-label="Remove ${E(it[1])} filter">×</button></span>`;
      return;
    }
    activeMode=null;
  }
  ccq.innerHTML=INTENTS.map(([k,t])=>`<button type="button" data-intent="${k}">${E(t)}</button>`).join('');
}
function setActiveMode(mode){
  const valid=mode&&INTENTS.some(x=>x[0]===mode)?mode:null;
  activeMode=valid;
  renderQuickModes();
}
function clearActiveMode(){
  activeMode=null;
  try{if(window._naviChipStore)window._naviChipStore.removeChip('time');}catch(e){}
  renderQuickModes();
}
async function detailsFor(p){
  if(p.kind==='dbplace'&&p.id&&window.NAVI_DBCORE)await NAVI_DBCORE.placeMore(p,null,true);
  return p.t?{}:await detailOf(p);
}
function showOnMap(p,xy){
  const phone=innerWidth<=820;if(phone)openTab('explore');else naviDown();
  map.flyTo({center:xy,zoom:16.2,pitch:60,bearing:map.getBearing(),padding:phone?{bottom:Math.round(innerHeight*0.35)}:{left:460},speed:0.9,essential:true});
  showCard(p,xy);
}
async function onClick(e){
  const t=e.target;
  const clr=t.closest('[data-clear-mode]');
  if(clr){e.preventDefault();e.stopPropagation();clearActiveMode();return;}
  // Plan my day opens NAVI's own planner section, not a chat question (Ammar's build 38 review, 27 Nov 2026).
  const intent=t.closest('[data-intent]');
  if(intent){
    const mode=intent.dataset.intent;
    if(activeMode===mode&&intent.closest('#ccQuick'))return;
    if(mode==='plan'&&typeof naviMode==='function'){setActiveMode(null);naviMode('plan');return;}
    // the question clears the last shortcut (askFromPanel), so this one is set after it
    const it=INTENTS.find(x=>x[0]===mode);if(it)askFromPanel(it[4]);setActiveMode(mode);return;
  }
  if(t.closest('[data-ccwallet]')){openTab('wallet');setTimeout(()=>{const w=$('wlBookings');w&&w.scrollIntoView({block:'start'});},80);return;}
  const bk=t.closest('[data-bk]');if(bk){openBooking(bk.dataset.bk);return;}
  const a=t.closest('[data-cc]');if(!a)return;
  const act=a.dataset.cc,box=a.closest('.navi');
  if(act==='tour'){if(box&&box._tour)box._tour();else if(box)showAnswer(box);return;}
  if(act==='prem'){store.setItem(PREM,'1');a.closest('.cc-prem').remove();return;}
  if(act==='notnow'){const w=a.closest('.cc-propw');if(w&&w._prop){w._prop.at++;suggest(w);}return;}
  if(act==='booked'||act==='notbooked'){answerBooked(a,act==='booked');return;}
  const holder=a.closest('[data-xy]'),x=holder&&placeOf(holder);if(!x)return;
  if(act==='dir'){window.open(`https://www.google.com/maps/dir/?api=1&destination=${x.xy[1]},${x.xy[0]}`,'_blank','noopener');return;}
  if(act==='save'){toggleSaved(savedEntry(x.p,x.xy,x.name));return;}
  if(act==='map'||act==='preview'){showOnMap(x.p,x.xy);return;}
  if(act==='more'){const d=await detailsFor(x.p);if(window.NAVI_LISTING)NAVI_LISTING.profile(x.p,x.xy,d||{},null);return;}
  if(act==='book'){/* the link opens the place's own page itself; NAVI then asks whether a table was booked */askBooked(a.closest('.cc-propw'),x);return;}
}

/* ---------------------------------------------------------------- a booking question */
const DAYW=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
/* The day a booking question is about, in the city's own calendar: tonight, tomorrow, a named day or a date. null: a day that has passed. */
function dayOf(q,m){
  const l=q.toLowerCase(),base=new Date();let add=0;
  const u=window.NAVI_BRAIN?NAVI_BRAIN.understand(q):null;
  if(u&&u.dateSaid){
    if(!(u.offset>=0))return null;
    const d=new Date(base.getTime()+u.offset*864e5);
    return {at:d,day:u.date,said:u.offset===0?'tonight':u.offset===1?'tomorrow':d.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:TZQ(m)})};
  }
  if(/\btomorrow\b/.test(l))add=1;
  else{const i=DAYW.findIndex(w=>new RegExp('\\b'+w+'\\b').test(l));
    if(i>=0){const now=DAYW.indexOf(base.toLocaleDateString('en-US',{weekday:'long',timeZone:TZQ(m)}).toLowerCase());add=(i-now+7)%7;}}
  const d=new Date(base.getTime()+add*864e5);
  return {at:d,day:d.toLocaleDateString('en-CA',{timeZone:TZQ(m)}),said:add===0?'tonight':add===1?'tomorrow':d.toLocaleDateString('en-US',{weekday:'long',timeZone:TZQ(m)})};
}
const CUISINE=/italian|mexican|sushi|japanese|thai|indian|steak|seafood|french|chinese|korean|vietnamese|greek|mediterranean|bbq|barbecue|brunch|pizza|tex.?mex/i;
let ids={};
function idsFor(m){if(!ids[m])ids[m]=fetch(typeof detailsIdUrl==='function'?detailsIdUrl(m):`details/id/${m}.json`).then(r=>r.ok?r.json():{}).catch(()=>({}));return ids[m];}
const profiles=new Map();
/* The stored record behind a place: only the read-only profile route, never the bare /api/places/{id} (it counts a paid open). */
function profileOf(uuid){
  if(!uuid||!/^[0-9a-f-]{36}$/i.test(uuid))return Promise.resolve(null);
  if(!profiles.has(uuid))profiles.set(uuid,fetch(window.NAVI_DBCORE?NAVI_DBCORE.profileUrl(uuid):`/api/places/${uuid}/profile`,{credentials:'same-origin'})
    .then(r=>r.ok?r.json():null).catch(()=>null));
  return profiles.get(uuid);
}
/* The places a table could be booked at: the answer's own places to eat first, then the map's places that take reservations and are
   open that evening (the day the question asks about), best reviewed and nearest the centre first. */
async function candidates(box,q,m,at){
  const out=[],seen=new Set(),add=o=>{const k=(o.p.n||'')+'|'+o.xy.map(v=>v.toFixed(4));if(seen.has(k))return;seen.add(k);out.push(o);};
  box.querySelectorAll('.cc-card').forEach(el=>{const x=placeOf(el);if(!x||x.p.t||!/food|restaurant|bar|drink/i.test((x.p.c||'')+' '+((x.p._d||{}).pt||'')))return;
    add({p:x.p,xy:x.xy,rid:el.dataset.rid||'',rec:el.dataset.web||el.dataset.tel?{website_url:el.dataset.web||null,phone:el.dataset.tel||null}:null});});
  await placesFor(m);const D=await details(m),wd=NAVI_TIME.cityNow(TZQ(m),at).wd,c=(q.match(CUISINE)||[])[0],h=home(m);
  out.forEach(o=>{o.d=o.p.i!=null?(D[o.p.i]||{}):(o.p._d||{});});
  window.NAVI_PLACES.features.filter(f=>{const p=f.properties,d=D[p.i]||{};
      return p.m===m&&!p.t&&p.c==='Food and Drink'&&(d.fe||[]).includes('reservations')&&openAt(d,wd,19*60)!==false&&(!c||new RegExp(c,'i').test((d.pt||'')+' '+p.n));})
    .map(f=>{const p=f.properties,d=D[p.i]||{};return {f,s:Math.log10((p.r||0)+10)*1.1+(p.ra||4)*0.8-(h?KM(h,f.geometry.coordinates)*0.15:0)+((d.ph||[]).length?1.5:0)};})
    .sort((a,b)=>b.s-a.s).slice(0,14).forEach(x=>add({p:x.f.properties,xy:x.f.geometry.coordinates,d:D[x.f.properties.i]||{}}));
  return out;
}
/* How to book one place, from its stored record, by booking_core.js bookLink (the place card's Book asks it too): its booking page,
   opened with the party and day already chosen where that page's own links carry them; else Call when a phone is stored; else its
   website. null when LETSNAVI holds none of them. */
async function linkFor(o,pr){
  let uuid=o.rid||(o.p.kind==='dbplace'?o.p.id:null);
  if(!uuid&&o.p.i!=null){const j=await idsFor(o.p.m);uuid=j[o.p.i]||null;}
  const prof=await profileOf(uuid);
  const rec=prof?{...(o.rec||{}),...prof,website_url:prof.website_url||(o.rec&&o.rec.website_url),phone:prof.phone||(o.rec&&o.rec.phone)}:o.rec;
  if(!rec)return null;
  const l=BC.bookLink(rec,{party:pr.party,date:pr.day,today:today(pr.m)});
  if(l.kind==='none'||!l.url)return null;
  o.uuid=uuid;o.record=rec;
  return {...l,via:l.kind==='call'?'phone':l.kind==='website'?'website':'reservation'};
}
async function suggest(w){
  const pr=w._prop,my=(w._run=(w._run||0)+1);
  w.innerHTML=`<p class="cc-find">Finding a place you can book…</p>`;
  for(let tries=0;pr.at<pr.list.length&&tries<6;tries++){
    const o=pr.list[pr.at],link=await linkFor(o,pr);if(my!==w._run)return;
    if(link){o.link=link;w.innerHTML=propHTML(o,pr);return;}
    pr.at++;
  }
  w.innerHTML=pr.at<pr.list.length?`<p class="cc-find">No booking link for these places. <button class="cc-btn" data-cc="notnow">Look further</button></p>`
    :`<p class="cc-find">No more places with a way to book in ${E(cityN(pr.m))} right now. Ask for another area or kind of food.</p>`;
}
function propHTML(o,pr){
  const p=o.p,d=o.d||p._d||{},name=p.n,u=photoUrl((d.ph||[])[0])||'',st=stateOf(p,d,null),h=home(p.m);
  const bits=dot(kindText(p,d).replace(/ restaurant$/i,''),h?`${dist(KM(h,o.xy))} from downtown`:'',pr.said==='tonight'&&st&&st.cls==='ok'?st.text.replace(/^Open now · c/,'C'):'');
  const res=(d.fe||[]).includes('reservations')||o.link.via==='reservation';
  const on=o.link.provider&&o.link.provider!=='venue'&&BC.NAMES[o.link.provider]?` on ${BC.NAMES[o.link.provider]}`:'',filled=BC.filledLine(o.link.prefilled);
  const how=o.link.kind==='call'?'Call them to book; LETSNAVI has no booking page for this place.'
    :o.link.kind==='website'?'Website opens their site; book there, or call them.'
    :`Book opens their reservation page${on}${filled?`, with ${filled.replace(/^Table/,'a table')} already chosen`:''}, and you pick the time there.`;
  return `<div class="cc-prop g-${groupOf(p.k||p.c)}" ${refOf(p,o.xy,name)}><div class="cclab"><span class="spark">✦</span> NAVI suggests</div>
    <div class="cc-top"><span class="th">${thumb(u,p)}</span><div><div class="cc-name">${E(name)}</div><div class="cc-kind">${catGlyph(p.k||p.c)}${E(bits)}</div>${p.ra?`<div class="cc-meta"><span class="st" style="color:var(--cc-red)">★</span> ${E(p.ra)}${p.r?` · ${(+p.r).toLocaleString()} reviews`:''}${d.pl?' · '+PRICE(d.pl):''}</div>`:''}</div></div>
    <p class="note">${E(dot(res?'Takes reservations':'',`Table for ${pr.party}`,pr.said))}. ${E(how)}</p>
    <div class="btns"><button class="cc-btn" data-cc="preview">${I.eye}Preview</button>${o.link.kind==='call'
      ?`<a class="cc-btn main" data-cc="book" href="${E(o.link.url)}">${I.phone}Call</a>`
      :`<a class="cc-btn main" data-cc="book" href="${E(o.link.url)}" target="_blank" rel="noopener">${o.link.kind==='website'?'Website':'Book'}</a>`}<button class="cc-btn" data-cc="notnow">Not now</button></div></div>`;
}
/* The booking a Book tap stands for, in the one list's shape: the place, the day and party asked for, and the link it opened. */
function entryFor(o,pr){
  const p=o.p,l=o.link||{};
  return {name:p.n,m:p.m,xy:o.xy,c:p.c,db:p.kind==='dbplace'?p.id:(o.uuid||''),pid:p.kind==='dbplace'?'':(p.i!=null?p.i:''),
    date:pr.day,party:pr.party,provider:l.provider||'',url:/^https?:/.test(l.url||'')?l.url:'',tel:BC.callLink(o.record||{})||(/^tel:/.test(l.url||'')?l.url:'')};
}
const savedLine=(n,pr)=>`<p class="cc-said">Saved to <b>Your bookings</b>: ${E(n)}, ${E(pr.said)}, table for ${pr.party}.</p><div class="cc-ask"><button class="cc-btn" data-ccwallet="1">Open in Wallet</button></div>`;
const noLine=()=>`<p class="cc-said">No problem. Tap <b>Not now</b> on the card for another place.</p>`;
function askBooked(w,x){
  if(!w||!w._prop)return;const pr=w._prop,o=pr.list[pr.at],box=w.closest('.navi');if(!o||!box)return;
  box.querySelectorAll('.cc-booked').forEach(n=>n.remove());
  // a planned entry and the question waiting for the return (bookings_ui.js): the return asks only when this question is not on screen
  const e=window.NAVI_BOOKING&&NAVI_BOOKING.track?NAVI_BOOKING.track(entryFor(o,pr),o.link,{party:pr.party,date:pr.day,today:today(pr.m)}):null;
  const id=e?e.id:'';
  w.insertAdjacentHTML('afterend',`<div class="cc-booked" data-bkask="${E(id)}"><p class="cc-said">Did you book <b>${E(o.p.n)}</b>?</p><div class="cc-ask"><button class="cc-btn main" data-cc="booked">Yes, save it</button><button class="cc-btn" data-cc="notbooked">No</button></div></div>`);
  box._booking={o,pr,id};
}
function answerBooked(a,yes){
  const box=a.closest('.navi'),k=box&&box._booking,el=a.closest('.cc-booked');if(!k||!el||!BS)return;
  const {o,pr,id}=k,p=o.p;
  BS.clearPending(store,id); // answered here: not asked again on return
  delete el.dataset.bkask;
  if(!yes){if(id)BS.answerNo(store,id);el.innerHTML=noLine();bookings();return;}
  const r=BS.add(store,{...entryFor(o,pr),status:'booked'});
  el.innerHTML=r.ok?savedLine(p.n,pr):`<p class="cc-said">This browser would not keep it, so it is not in Your bookings.</p>`;
  bookings();
}
/* The return sheet (bookings_ui.js) answered this page's question first: the question here says how it was answered. */
function settled(e){
  const d=e.detail||{};
  if(d.id)document.querySelectorAll('#apLog .cc-booked[data-bkask]').forEach(el=>{
    if(el.dataset.bkask!==d.id)return;const box=el.closest('.navi'),k=box&&box._booking;
    if(d.answer==='yes'&&k)el.innerHTML=savedLine(k.o.p.n,k.pr);else if(d.answer==='no')el.innerHTML=noLine();else return;
    delete el.dataset.bkask;
  });
  bookings();
}
async function booking(box,q){
  const m=cityM(),on=dayOf(q,m),party=C.partyOf(q);
  const w=document.createElement('div');w.className='cc-propw';
  const after=box.querySelector('.nv-out,.nb-out')||box.querySelector('.txt');after.after(w);
  if(!on){w.innerHTML=`<p class="cc-said">That day has passed. Which day would you like the table?</p><div class="cc-ask">${['tonight','tomorrow','Saturday'].map(x=>`<button class="cc-btn" data-nq="Book a table for ${party} ${x}">${E(capKind(x))}</button>`).join('')}</div>`;return;}
  const {at,day,said}=on,pr={list:[],at:0,party,day,said,m};w._prop=pr;
  w.innerHTML=`<p class="cc-find">Finding a place you can book…</p>`;
  try{pr.list=await candidates(box,q,m,at);}catch(e){console.error(e);}
  if(!w.isConnected)return;
  if(!pr.list.length){w.innerHTML=`<p class="cc-find">No place on the map takes reservations that fits this in ${E(cityN(m))}.</p>`;return;}
  suggest(w);
}
/* NAVI 1.0 cannot be reached: a booking question is answered from the map's own places that take reservations. */
function bookLocal(q,box){
  const m=cityM();
  if(typeof enterCity==='function'&&(current!==m||mode!=='city'))enterCity(m,{quiet:true});
  // the label says where the answer is from, as the map-data answers do (navi_brain.js), never "NAVI 1.0" left from a refusal
  const meta=box.querySelector('.meta');if(meta)meta.textContent=cityN(m).toUpperCase();
  typeInto(box.querySelector('.txt'),`From the map’s own places in <b>${E(cityN(m))}</b> that take reservations. NAVI can’t hold a table: <b>Book</b> opens the place’s own page, and you pick the time there.`,12);
}

/* ---------------------------------------------------------------- Premium, said as the server says it
   The free week is read from GET /api/billing/premium/plans (backend core/billing.py, settings navi_premium_trial_days), so the line
   only promises free days while the server gives them. When that cannot be read, the line says what Premium is and nothing more. */
let trial=null;
function trialDays(){
  // in the iPhone app the offer is Apple's (StoreKit shows its own trial), so no web trial length is promised there
  if(window.LetsNaviApp&&Array.isArray(LetsNaviApp.can)&&LetsNaviApp.can.indexOf('premium')>=0)return Promise.resolve(0);
  if(!trial)trial=fetch('/api/billing/premium/plans',{credentials:'same-origin'}).then(r=>r.ok?r.json():null)
    .then(j=>j&&Number.isInteger(j.trial_days)&&j.trial_days>0&&(j.plans||[]).some(x=>x&&x.available)?j.trial_days:0).catch(()=>0);
  return trial;
}
async function premium(box){
  if(store.getItem(PREM)==='1')return;
  store.setItem(PREM,'1');
  const days=await trialDays();if(!box.isConnected)return;
  const at=box.querySelector('.cc-propw')||box.querySelector('.txt');if(!at)return;
  at.insertAdjacentHTML('afterend',`<div class="cc-prem"><span>LETSNAVI Premium gives you unlimited NAVI questions.${days?` New to Premium? Your first ${days} days are free.`:''}</span><button data-cc="prem" aria-label="Hide this note">${I.x}</button></div>`);
}

/* ---------------------------------------------------------------- when an answer is written: the tour button, a booking card, Premium
   Run on every change to the conversation, so it is safe to run again. A refusal (the guest limit, sign in) can still become an answer,
   by signing in or by "Answer from the map's data instead", so nothing is added while one shows, and it is added once the answer comes. */
function finish(box){
  if(box.classList.contains('thinking')||box.classList.contains('gen')||box.classList.contains('old'))return;
  const txt=box.querySelector('.txt');if(!txt||!txt.textContent.trim())return;
  if(box.querySelector('.nv-refuse'))return;
  box._cc=1;const q=box.dataset.q||'',acts=box.querySelector('.acts');
  if(acts&&(box._tour||(box._pts&&box._pts.length))){
    const label=box.querySelector('.cc-plan')?'Show this plan on the map':'Show these on the map',b=acts.querySelector('.cctour span');
    if(!b)acts.insertAdjacentHTML('afterbegin',`<button class="cctour" data-cc="tour">${I.map}<span>${label}</span></button>`);
    else if(b.textContent!==label)b.textContent=label;
    if(box._pts&&box._pts.length)box.dataset.pts=JSON.stringify(box._pts); // History keeps the HTML only
  }
  // AT-14 (5 Dec 2026, N03): no booking card under an answer NAVI did not read; it would contradict "I didn't understand that one"
  if(!box._ccBook&&!box._unread&&C.intentOf(q)==='book'){box._ccBook=1;booking(box,q);premium(box);}
}
function watch(){
  const log=$('apLog');
  new MutationObserver(()=>{for(const b of log.querySelectorAll('.navi'))finish(b);})
    .observe(log,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
}
/* ---------------------------------------------------------------- start */
function start(){
  const s=document.createElement('style');s.id='ccCss';s.textContent=css;document.head.appendChild(s);
  $('ccIntents').innerHTML=INTENTS.map(([k,t,h,ic])=>`<button class="ccintent" data-intent="${k}">${ic}<b>${t}</b><small>${h}</small></button>`).join('');
  renderQuickModes();
  $('askPanel').addEventListener('click',onClick);
  $('askPanel').addEventListener('keydown',e=>{const clr=e.target.closest&&e.target.closest('[data-clear-mode]');if(clr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();clearActiveMode();}});
  document.addEventListener('navi:booking',settled);
  // The calendar (it was New conversation): My plans, over NAVI's page.
  $('apNew').addEventListener('click',()=>{if(window.NAVI_PLANS)NAVI_PLANS.open();});
  $('apDown').addEventListener('click',()=>naviDown());
  // the page keeps its own greeting and time each time it opens
  const oa=window.openAsk;window.openAsk=function(){oa.apply(this,arguments);home_();};
  // offline, a booking question is answered from the map's own places that take reservations
  const al=window.askLocal;window.askLocal=function(q,box,waited){if(box&&C.intentOf(q)==='book'){bookLocal(q,box);return;}return al.apply(this,arguments);};
  watch();home_();
  setInterval(()=>{if(!$('askPanel').hidden)$('apNow').textContent=`${cityN(cityM())} · ${nowTime(cityM())}`;},30000);
}
window.NAVI_CC={card,row,list,plan,home:()=>home_(),getActiveMode:()=>activeMode,setActiveMode,clearActiveMode};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

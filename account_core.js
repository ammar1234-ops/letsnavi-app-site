/* Atlas sign up and the one-time age and Terms check, the pure part (23 Nov 2026). No DOM, so plain node tests it
   (tools/account.test.mjs). navi_api.js draws the forms.
   The rule is the app's and the backend's (Ammar Mosleh, 3 November 2026; LETSNAVI-LEGAL-001 section 03): LetsNavi is for people
   18 and over. Sign up sends a date of birth, and the Terms and Privacy versions once both are in force (GET /api/legal/versions).
   A signed in account the server marks date_of_birth_required or terms_acceptance_required is asked once, before anything else.
   The server decides: it refuses under 18 with its own sentence, which is shown as it is. Nothing here lets anyone past it. */
(function(root){
'use strict';
const ADULT_AGE=18,OLDEST=120,PASSWORD_MIN=8;
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
// The app's list and order (navi_mobile attribution_questions.dart); the values are the backend's HeardFrom.
const HEARD=[['instagram','Instagram'],['tiktok','TikTok'],['friend','A friend'],['event_or_venue','An event or venue'],['search','Search'],['other','Other']];
const TERMS_URL='https://letsnavi.com/pages/terms-of-service',PRIVACY_URL='https://letsnavi.com/pages/privacy-policy';
const pad=n=>String(n).padStart(2,'0');
const key=(y,m,d)=>y*10000+m*100+d;

/* Today in the furthest-ahead time zone (UTC+14), as the server reads it, so a date the server takes is never refused here. */
function latestToday(now){const t=new Date((now==null?Date.now():+now)+14*3600e3);return {y:t.getUTCFullYear(),m:t.getUTCMonth()+1,d:t.getUTCDate()};}
function ageOn(b,t){return t.y-b.y-(key(0,t.m,t.d)>=key(0,b.m,b.d)?0:1);}

/* The three boxes of the date of birth, as one ISO date. Only whether it is a real date is checked here; the age is the server's. */
function birthDate(d,m,y,now){
  d=+d;m=+m;y=+y;
  if(!d||!m||!y)return {ok:false,message:'Enter your date of birth.'};
  const dt=new Date(Date.UTC(y,m-1,d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return {ok:false,message:'Enter your real date of birth.'};
  const t=latestToday(now);
  if(key(y,m,d)>key(t.y,t.m,t.d)||ageOn({y,m,d},t)>=OLDEST)return {ok:false,message:'Enter your real date of birth.'};
  return {ok:true,value:`${y}-${pad(m)}-${pad(d)}`};
}
/* The years a person can choose: from this year back 120 years. */
function years(now){const t=latestToday(now),out=[];for(let y=t.y;y>t.y-OLDEST;y--)out.push(y);return out;}

const inForce=v=>!!(v&&typeof v.terms_version==='string'&&v.terms_version&&typeof v.privacy_version==='string'&&v.privacy_version);
const needsCheck=u=>!!u&&(u.date_of_birth_required===true||u.terms_acceptance_required===true);

/* The one box: the age alone while no Terms are in force, as agreed with legal; the Terms and Privacy Policy once they are. */
function consentParts(askAge,versions){
  const terms=inForce(versions);
  if(askAge&&!terms)return ['I am 18 or older.'];
  return [askAge?'I am 18 or older and agree to the ':'I agree to the ',['Terms of Service',(versions&&versions.terms_url)||TERMS_URL],' and the ',['Privacy Policy',(versions&&versions.privacy_url)||PRIVACY_URL],'.'];
}
function checkIntro(askAge,askTerms){
  if(askAge&&askTerms)return 'LetsNavi is for people 18 and over. Add your date of birth and accept the Terms of Service and the Privacy Policy to carry on.';
  if(askAge)return 'LetsNavi is for people 18 and over. Add your date of birth to carry on. Only the year is kept.';
  return 'The Terms of Service and the Privacy Policy have changed. Read them and accept to carry on.';
}

/* POST /api/auth/register, as the app sends it. The versions go only when they are in force; before then the server ignores them. */
function registerBody(f,versions){
  const body={identifier:String(f.identifier||'').trim(),password:String(f.password||''),date_of_birth:f.dateOfBirth,heard_from:f.heardFrom};
  const code=String(f.referral||'').trim();if(code)body.referral_code=code;
  if(inForce(versions)){body.accepted_terms_version=versions.terms_version;body.accepted_privacy_version=versions.privacy_version;}
  return body;
}

/* FastAPI's 422 list, as field -> sentence. */
function fieldErrors(j){
  const out={};if(!j||!Array.isArray(j.detail))return out;
  for(const e of j.detail){const loc=e&&Array.isArray(e.loc)?e.loc:[];if(loc.length)out[loc[loc.length-1]]=String(e.msg||'').replace(/^Value error, /,'');}
  return out;
}
/* What a refused sign up or sign in says, in the app's words (navi_mobile sign_in_panel.dart). A sentence the server writes for
   people ("LetsNavi is for people 18 and over.") is shown as it is. 401 never says which half was wrong. */
function authMessage(status,j,o={}){
  const said=j&&typeof j.detail==='string'&&j.detail?j.detail:'';
  if(!status)return 'LetsNavi could not be reached. Check your connection.';
  if(status===409)return 'That email or phone number is already registered. Sign in instead.';
  if(status===401)return 'That email or phone number and password do not match.';
  if(status===422){
    if(said)return said;
    const f=fieldErrors(j);
    if(f.date_of_birth!=null)return 'Enter your real date of birth.';
    if(f.heard_from!=null)return 'Choose how you heard about LetsNavi.';
    if(f.referral_code!=null)return f.referral_code||'Use 3 to 20 letters and numbers.';
    if(f.password!=null)return o.password&&o.password.length<PASSWORD_MIN?`Use at least ${PASSWORD_MIN} characters.`:'Enter a password.';
    if(f.identifier!=null)return /country code/i.test(f.identifier)?'A phone number needs its country code, like +1 512 555 0123.':'That does not look like an email address or a phone number.';
    return 'Check the email or phone number and the password, then try again.';
  }
  if(said&&(status===403||status===429))return said;
  return o.registering?'That account could not be created.':'LetsNavi could not sign you in right now.';
}
/* The legal check's answer: 422 with no field and a sentence is the under-18 refusal while the age was asked. */
function isUnder18Refusal(status,j,askedAge){return askedAge&&status===422&&!!j&&typeof j.detail==='string'&&!!j.detail;}

/* Campus QR links (navi_analytics marketing-qr.js) carry utm_medium=qr. The server sends them through /api/auth/referral/open
   before Atlas loads; if one still reaches the page, Atlas asks for the same campaign cookie itself, so a sign up here keeps it. */
function qrCampaign(search){
  try{const u=new URLSearchParams(search||'');const s=(u.get('utm_source')||'').trim();return u.get('utm_medium')==='qr'&&/^[a-z0-9-]{2,60}$/.test(s)?s:null;}catch(e){return null;}
}

root.NAVI_ACCOUNT_CORE={ADULT_AGE,PASSWORD_MIN,MONTHS,HEARD,TERMS_URL,PRIVACY_URL,latestToday,birthDate,years,inForce,needsCheck,consentParts,checkIntro,registerBody,fieldErrors,authMessage,isUnder18Refusal,qrCampaign};
})(typeof window!=='undefined'?window:globalThis);

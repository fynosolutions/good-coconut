// 按钮和链接:电脑手机各打开每一页,每个链接的「文字 → 去向」要对;站内的能打开、# 位置真的存在;站外的只许是核对过的那几个网址,并真的打开看是不是那家店;Uber Eats 和 Chowbus 连营业时间里接不接单一起看(Chowbus 写 Paused = 店里手动关了接单,客人点进去下不了单)。
// 用法: node verify/links.mjs   (BASE=网址 测线上)
import {chromium,devices,SHOPS,PAGES,UA,serve,context,truth,finish} from './lib.mjs';
const fail=[],notes=[],F=SHOPS.flushing,M=SHOPS.manhattan,IG='https://www.instagram.com/goodcoconutny/',MAIL='mailto:goodcoconut01@gmail.com';
const mapTo=s=>h=>h.includes('place_id:'+s.place)||(h.includes('maps/search')&&decodeURIComponent(h).includes(s.street)&&decodeURIComponent(h).includes(s.unit));
const is=(...x)=>h=>x.includes(h); const APPS=['Uber Eats','DoorDash','Grubhub'];
// 「文字 → 去向」,从上往下第一条命中的算;shop = 这个链接所在的那家店的卡片
const RULES=[
 [/^Skip to content$/,is('#main')],[/^Back to top$/,is('#top')],[/^Good Coconut home$|^GOOD COCONUT 好好椰$/,is('/')],
 ...[F,M].flatMap(s=>[...APPS.map(a=>[new RegExp(`^${s.name} delivery on ${a}$`),is(s[a])]),[new RegExp(`^Order ${s.name}( pickup)?$`),is(s.order)],[new RegExp(`Open Good Coconut ${s.name} in Google Maps`),mapTo(s)]]),
 [/^Pickup ?Order ahead on Chowbus$/,(h,s)=>h===s?.order],[/^Directions to FiDi$/,mapTo(M)],[/^Get directions$/,(h,s)=>!!s&&mapTo(s)(h)],
 [/^\(917\) 285-2287$/,is(F.tel)],[/^\(646\) 490-7777$/,is(M.tel)],[/^goodcoconut01@gmail\.com$/,h=>h.split('?')[0]===MAIL],
 [/^(Instagram )?@goodcoconutny$/,is(IG)],[/^video by @/,h=>/^https:\/\/www\.instagram\.com\/p\/[\w-]+\/$/.test(h)],
 [/^Home$/,is('/')],[/^Gallery$/,is('/#gallery')],[/^Contact$|^Questions & catering$|^Planning something\? Get in touch$/,is('/contact-us/')],[/^(Visit us|Order online|Find our shops|Addresses, hours and maps)$/,is('/online/')],
 [/^(Menu|Full menu|See the full menu.*|FiDi menu)$/,h=>h.startsWith('/menu/')],[/^Order online & earn points$/,is(F.order,M.order)],/* 会员弹窗,几秒后才出;哪家店对哪家由 walk.mjs 查 */[/^View the menu$|^See the persimmon menu$/,h=>/^\/menu\/(wall-street\/)?(#menu-browse)?$/.test(h)],
 [/^41-28 Main St|^Flushing · |^Golden Shopping Mall$/,is('/online/#flushing','#flushing')],[/^47 Broadway|^FiDi · |^Golden Mall FiDi$/,is('/online/#manhattan','#manhattan')],
 [/^Flushing 法拉盛$/,is('/menu/#menu-browse')],[/^FiDi 华尔街$/,is('/menu/wall-street/#menu-browse')],[/^Flushing$/,is('/online/#flushing')],[/^FiDi$/,is('/online/#manhattan')],
 [/^Find your favorite$/,is('#menu-browse')],[/See the drinks$/,h=>/^\/menu\/.*#category-\d+$/.test(h)],[/See the puddings$/,h=>/^\/menu\/.*#category-\d+$/.test(h)],[/See the waffles$/,h=>/^\/menu\/.*#category-\d+$/.test(h)],
 [/catering|^Ask about|^Pitch a partnership/i,h=>/^(\/contact-us\/)?(\?topic=\w+)?#contact-form$/.test(h)]];
// 去某一类菜单的卡片:落到的那一类标题要对得上
const CAT=[[/See the drinks$/,/refresher|coconut milk/i],[/See the puddings$/,/pudding/i],[/See the waffles$/,/egg waffle/i]];
const {base,stop}=await serve(),b=await chromium.launch(),all=[];
try{
 const collect=async([vp,opt])=>{ const c=await context(b,opt); await Promise.all(PAGES.map(async u=>{ const p=await c.newPage(); await p.goto(base+u,{waitUntil:'load'}); await p.waitForTimeout(300);
  const wheel=u==='/'?await p.locator('.wheel-pick').count():0,read=()=>p.evaluate(()=>[...document.querySelectorAll('a[href]')].map(e=>({t:(e.getAttribute('aria-label')||e.innerText||e.textContent||'').replace(/[↗↓↑→\s\u00a0]+/g,' ').trim()||e.querySelector('img')?.alt||'',h:e.getAttribute('href'),ext:e.target==='_blank'&&/noopener/.test(e.rel),shop:e.closest('[data-shop]')?.dataset.shop||['flushing','manhattan'].find(s=>e.closest('.shop.'+s))||'',cat:!!e.closest('.menu-categories'),wheel:e.classList.contains('wheel-name')})));
  let rows=await read(); for(let i=1;i<wheel;i++){ await p.locator('[data-wheel-next]').click({force:true}).catch(()=>{}); await p.waitForTimeout(120); rows=rows.concat((await read()).filter(r=>r.wheel)); } all.push(...rows.map(r=>({...r,u,vp}))); await p.close(); })); await c.close(); };
 await Promise.all([['电脑',{viewport:{width:1440,height:900}}],['手机',devices['iPhone 13']]].map(collect));
 const kinds=new Set(),inner=new Map(),outer=new Set();
 for(const r of all){ if(r.h===''||r.h==='#'){ fail.push(`链接 | ${r.u}「${r.t}」没有去向`); continue; }
  if(/^https?:/.test(r.h)){ outer.add(r.h); if(!r.ext) fail.push(`链接 | ${r.u}「${r.t}」站外链接没设成新标签打开`); } else if(!/^(mailto|tel):/.test(r.h)){ const x=new URL(r.h,base+r.u); inner.set(x.pathname+x.search+x.hash,{path:x.pathname,hash:x.hash,from:r.u,t:r.t}); }
  if(r.cat||r.wheel) continue; const rule=RULES.find(([re])=>re.test(r.t)); if(!rule) fail.push(`链接 | ${r.u} 有个没见过的按钮「${r.t.slice(0,60)}」→ ${r.h}(确认去向后在 verify/links.mjs 补规则)`); else if(!rule[1](r.h,SHOPS[r.shop])) fail.push(`链接 | ${r.u}「${r.t.slice(0,60)}」去错地方:${r.h}`); kinds.add(r.t+'→'+r.h); }
 // 站内:能打开、# 位置在
 const html=new Map(); await Promise.all([...new Set([...inner.values()].map(x=>x.path))].map(async p=>{ const r=await fetch(base+p,{redirect:'manual'}); html.set(p,{s:r.status,t:r.status===200?await r.text():''}); }));
 for(const [k,x] of inner){ const d=html.get(x.path); if(d.s!==200) fail.push(`链接 | ${x.from}「${x.t.slice(0,40)}」→ ${k} 打开是 ${d.s}`); else if(x.hash&&x.hash!=='#top'&&!d.t.includes(`id="${decodeURIComponent(x.hash.slice(1))}"`)) fail.push(`链接 | ${x.from}「${x.t.slice(0,40)}」→ ${k} 页面上没有这个位置`);
  const c=CAT.find(([re])=>re.test(x.t)); if(c&&d.s===200){ const h=new RegExp(`id="category-title-${x.hash.replace(/\D/g,'')}">([^<]*)`).exec(d.t)?.[1]||'?'; if(!c[1].test(h)) fail.push(`链接 | ${x.from}「${x.t.slice(-20)}」落到的是「${h}」这一类`); } }
 if(!/http-equiv="refresh" content="0; url=\/"/.test(await (await fetch(base+'/lab/turntable/')).text())) fail.push('链接 | 旧地址 /lab/turntable/ 不再跳回首页');
 // 图、视频这些文件都在(视频是滚到才加载的,所以直接请求一次)
 const files=new Set(); for(const {t} of html.values()) for(const m of t.matchAll(/(?:src|poster|data-src|href)="(\/[^"#?]+\.(?:mp4|webp|jpe?g|png|svg|css|js|woff2))/g)) files.add(m[1]); const q=[...files]; await Promise.all(Array.from({length:12},async()=>{ for(let f;(f=q.shift());){ const r=await fetch(base+f,{method:'HEAD'}); if(r.status!==200) fail.push(`文件 | ${f} 打开是 ${r.status}`); } }));
 // 站外:真浏览器打开,认店名和街名;要看接不接单的(Uber Eats、Chowbus)和挡机器人的换 truth 去看,两条路都不通才记「没核实」
 const want=new Map(); for(const s of [F,M]){ for(const a of ['order',...APPS]) want.set(s[a],[s.name+' '+(a==='order'?'Chowbus':a),/good coconut/i,new RegExp(s.street.replace('-','-?'),'i')]); /* DoorDash 把 41-28 写成 4128 */ } want.set(IG,['Instagram 主页',/goodcoconutny/i]);
 for(const h of outer) if(!want.has(h)){ const s=[F,M].find(s=>mapTo(s)(h)); if(s) want.set(h,[s.name+' Google 地图',/good coconut/i,new RegExp(s.street,'i')]); else if(/instagram\.com\/p\//.test(h)) want.set(h,['IG 帖 '+h.split('/')[4],/instagram|coconut/i]); else fail.push(`链接 | 出现没核对过的站外网址:${h}`); }
 const soft=[],again=[],row=(h,[n,name,addr])=>[n,h,name.source,addr.source],seesOrders=h=>/ubereats\.com|pos\.chowbus\.com/.test(h),told=t=>{ good+=t.ok.length; fail.push(...t.fail.map(x=>x.replace(/^外链/,'站外'))); soft.push(...t.unread); notes.push(...t.ok.filter(x=>/Uber|Chowbus/.test(x)),...t.note); }; let good=0; const uber=truth({pages:[...want].filter(([h])=>seesOrders(h)&&outer.has(h)).map(([h,w])=>row(h,w))}); const c=await b.newContext({userAgent:UA,locale:'en-US'}); await c.route(/\.(png|jpe?g|webp|mp4|woff2?)(\?|$)|image_proxy/,r=>r.abort());
 await Promise.all([...want].map(async([h,[n,name,addr]])=>{ if(!outer.has(h)){ fail.push(`链接 | ${n} 的入口在官网上找不到了:${h}`); return; } if(seesOrders(h)) return; const blocked=why=>addr?again.push(row(h,[n,name,addr])):soft.push(n+why); const p=await c.newPage(); try{ const r=await p.goto(h,{waitUntil:'domcontentloaded',timeout:20000}),st=r.status(); const hit=()=>p.waitForFunction(([a,z])=>{const t=document.title+' '+(document.body?.innerText||'')+' '+[...document.querySelectorAll('[aria-label^="Address"],script[type="application/ld+json"]')].map(e=>(e.getAttribute('aria-label')||'')+e.textContent).join(' ');return new RegExp(a,'i').test(t)&&(!z||new RegExp(z,'i').test(t));},[name.source,addr?.source],{timeout:9000}).then(()=>true,()=>false);
   if(st===404||st===410) fail.push(`站外 | ${n} 打开是 ${st}:${h}`); else if([401,403,429,503].includes(st)) blocked(`(${st})`); else if(await hit()) good++; else { const t=await p.title(); if(/challenge|login|sorry/.test(p.url())||/just a moment|robot|denied|login|log in|captcha|^instagram$|^$/i.test(t)) blocked('(要登录或挡机器人)'); else fail.push(`站外 | ${n} 打开后没看到店名和地址,标题「${t.slice(0,70)}」:${h}`); } }catch(e){ blocked(`(${e.message.split('\n')[0].slice(0,60)})`); } await p.close(); })); await c.close(); told(await uber); if(again.length) told(await truth({pages:again}));
 notes.push(`链接 ${all.length} 条(${kinds.size} 种「文字→去向」);站内去向 ${inner.size} 个、文件 ${files.size} 个都试开过;站外 ${good}/${want.size} 个真的打开看到本店`); if(soft.length) notes.push('⚠️ 站外没核实:'+soft.join(' · '));
}catch(e){ fail.push('链接 | 没查完:'+e.message.split('\n')[0]); }finally{ await b.close(); stop(); }
finish('LINKS',fail,notes);

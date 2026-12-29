// 价格对收银:打开两家店的菜单页,读客人看到的菜名、价格、加料价,逐条和 Chowbus 现读的比。每次现读(约 3 秒),读不到就红,不用旧快照。
// 单品价 = Chowbus 网上点单页上显示的;加料价 = 点开一道菜时那个公开接口给的(不用登录,只读)。
// 用法: node verify/prices.mjs   (BASE=网址 测线上;DETAIL=文件 把每一条差异写出来)
import fs from 'node:fs'; import {createHash} from 'node:crypto'; import {chromium,SHOPS,serve,context,finish} from './lib.mjs';
const fail=[],notes=[],detail=[],low=s=>String(s).replace(/\s+/g,' ').trim().toLowerCase(),usd=n=>'$'+Number(n).toFixed(2);
const get=async(u,as)=>{ const r=await fetch(u,{headers:{'User-Agent':'Mozilla/5.0',language:'en'},signal:AbortSignal.timeout(25000)}); if(!r.ok) throw new Error(`${r.status} ${u.slice(0,90)}`); return r[as](); };
// 柿子海报的价印在图里,机器读不出。这是人眼抄的一份,图一换(指纹变)就红,提醒重抄
const POSTER={file:'public/assets/r12/persimmon-poster.webp',sha:'bff5ddc038bfffc7',prices:{'persimmon coconut milk (iced)':7.25,'persimmon coconut milk (hot)':7.45,'persimmon licious':9.49,'lucky persimmon':8.49,'persimmon puree pudding':11.99,'persimmon pudding':11.99}};
if(createHash('sha256').update(fs.readFileSync(POSTER.file)).digest('hex').slice(0,16)!==POSTER.sha) fail.push('价格 | 柿子海报换过图,图里的价要重新抄进 verify/prices.mjs 的 POSTER');
const {base,stop}=await serve(),b=await chromium.launch(); const onSale=new Set();
try{ const ctx=await context(b); await Promise.all(Object.entries(SHOPS).map(async([id,shop])=>{ const tag=shop.name,p=await ctx.newPage();
  // ── 正本 ──
  const html=await get(shop.order,'text'); await p.goto('about:blank');
  const pos=await p.evaluate(h=>{ const d=new DOMParser().parseFromString(h,'text/html'),t=e=>(e?.textContent||'').trim(); return [...d.querySelectorAll('[class*="mealWithCategorySection__"]')].flatMap(s=>{ const h2=s.querySelector('h2')?.cloneNode(true); h2?.querySelectorAll('[lang=zh]').forEach(x=>x.remove()); return [...s.querySelectorAll('[class*="mealCardOuter"]')].map(c=>({cat:t(h2),name:t(c.querySelector('[class*="mealName"]')),zh:t(c.querySelector('[class*="mealForeignName"]')),price:t(c.querySelector('[class*="mealPrice__"]')),pts:(/(\d+)\s*pts/.exec(c.textContent)||[])[1]||''})); }); },html);
  if(pos.length<60){ fail.push(`正本 | ${tag}:Chowbus 只读到 ${pos.length} 道菜(平时 90 多),当没读到,价格没查成`); return; }
  // ── 官网 ──
  await p.goto(base+shop.menu,{waitUntil:'load'});
  const site=await p.evaluate(()=>[...document.querySelectorAll('.menu-card')].map(c=>({id:c.dataset.productId,cat:c.closest('.menu-category').querySelector('h2').textContent.trim(),name:c.querySelector('h3').textContent.trim(),zh:c.querySelector('.menu-name-zh').textContent.trim(),price:c.querySelector('.menu-price').textContent.trim(),listed:c.querySelector('.menu-size')?.textContent||'',opts:[...c.querySelectorAll('.menu-options details')].flatMap(g=>{const gn=g.querySelector('summary').firstChild.textContent.trim();return [...g.querySelectorAll('li')].map(li=>({g:gn,n:li.querySelector('span').firstChild.textContent.trim(),p:Number((li.querySelector('.option-price')?.textContent||'0').replace(/[^0-9.]/g,''))}));})})));
  const ld=await p.evaluate(()=>{ for(const s of document.querySelectorAll('script[type="application/ld+json"]')){const j=JSON.parse(s.textContent); if(j['@type']==='Menu') return j.hasMenuSection.flatMap(x=>x.hasMenuItem.map(i=>[i.name,i.offers?.price]));} return []; });
  const ids=[...new Set([...html.replaceAll('\\"','"').matchAll(/\{"id":"(\d+)","name":"[^"]*","foreign_name":"[^"]*"[^{}]*?"meal_type"/g)].map(m=>m[1]).concat(site.map(s=>s.id).filter(x=>/^\d+$/.test(x))))];
  const api=(await get('https://api.chowbus.com/compendium/api/v1/online_ordering/meal_instances?meal_instance_ids='+ids.join(',')+'&includes=customized_property_tree','json')).data;
  if(!api?.length||!api.some(m=>m.customized_properties?.length)) fail.push(`正本 | ${tag}:Chowbus 加料接口没读到东西,加料价没查成`);
  // ── 单品 ──
  const key=x=>low(x.cat)+'|'+low(x.name),P=new Map(pos.map(x=>[key(x),x])),byName=new Map(pos.map(x=>[low(x.name),x])),S=new Set(site.map(key)); pos.forEach(x=>onSale.add(low(x.name))); let same=0,hidden=0;
  for(const s of site){ const q=P.get(key(s))||byName.get(low(s.name)); let want=q?.price;
   if(!q){ const a=api.find(m=>m.id===s.id&&low(m.name)===low(s.name)); if(!a){ fail.push(`价格 | ${tag}「${s.name}」官网 ${s.price},Chowbus 没有这道菜`); continue; } hidden++; notes.push(`⚠️ ${tag}「${s.name}」在 Chowbus 设成网上不显示,只对了价`); want=usd(a.price); }
   const mine=s.price.includes('pts')?`${s.price} / ${s.listed.replace('Listed at ','')}`:s.price; if(q?.pts) want=`${q.pts} pts / ${want}`;   // 积分兑换:积分和标价都比
   if(mine.replace(/[⁺\s]/g,'')!==want.replace(/[⁺\s]/g,'')) fail.push(`价格 | ${tag}「${s.name}」官网 ${mine} → 收银 ${want}`); else same++;
   if(q&&q.zh!==s.zh) fail.push(`菜名 | ${tag}「${s.name}」中文名 官网「${s.zh}」→ 收银「${q.zh}」`); }
  for(const q of pos) if(!S.has(key(q))) fail.push(`价格 | ${tag}「${q.cat} / ${q.name}」${q.price} 收银在卖,官网没有`);
  for(const [i,[n,v]] of ld.entries()){ const s=site[i],own=(s?.price.includes('pts')?s.listed:s?.price||'').replace(/[^0-9.]/g,''); if(!s||low(n)!==low(s.name)||Number(v)!==Number(own)) fail.push(`价格 | ${tag}「${n}」给 Google 看的价 ${v} 和页面上的 ${own} 不一样`); } if(ld.length!==site.length) fail.push(`价格 | ${tag} 给 Google 看的菜单 ${ld.length} 道,页面 ${site.length} 道`);
  const poster=await p.locator('img[src*="persimmon-poster"]').count()>0; if(poster!==(id==='manhattan')) fail.push(`价格 | ${tag} 菜单页${poster?'挂着柿子海报,上面印的是 FiDi 的价':'的柿子海报不见了'}`);
  if(poster) for(const [n,v] of Object.entries(POSTER.prices)){ const q=byName.get(n); if(!q) fail.push(`价格 | ${tag} 柿子海报上的「${n}」收银已经不卖`); else if(Number(q.price.replace(/[^0-9.]/g,''))!==v) fail.push(`价格 | ${tag} 柿子海报「${n}」${usd(v)} → 收银 ${q.price}`); }
  // ── 加料和规格:逐道菜比,再按「同一个加料、同一种错」合并成一条 ──
  const agg=new Map(),add=(k,s)=>{ (agg.get(k)||agg.set(k,[]).get(k)).push(s.name); detail.push(`${tag}\t${s.name}\t${k}`); }; let nOpt=0;
  for(const s of site){ const cand=api.filter(m=>low(m.name)===low(s.name)),a=cand.find(m=>m.id===s.id)||cand.find(m=>usd(m.price)===s.price.replace('⁺',''))||cand[0]; if(!a) continue;
   const want=new Map(); for(const g of a.customized_properties||[]) for(const o of g.customized_options||[]) want.set(low(g.name)+'|'+low(o.name),{p:Number(o.price),v:o.is_visible!==false||o.quota===0,/* quota 0 = 暂时售罄,客人还看得到(2026-12-29 对过弹窗);官网不写库存,不算错 */g:g.name,n:o.name}); const have=new Map(s.opts.map(o=>[low(o.g)+'|'+low(o.n),o]));
   if(!s.opts.length&&[...want.values()].some(w=>w.v)){ add('这几道菜收银有加料规格可选,官网一个都没列',s); continue; }
   for(const [k,o] of have){ nOpt++; const w=want.get(k); if(!w) add(`「${o.g} / ${o.n}」官网还列着(+${usd(o.p)}),收银已经没有`,s); else if(!w.v) add(`「${o.g} / ${o.n}」官网还列着(+${usd(o.p)}),收银已设成不显示`,s); else if(Math.abs(w.p-o.p)>.001) add(`「${o.g} / ${o.n}」官网 +${usd(o.p)} → 收银 +${usd(w.p)}`,s); }
   for(const [k,w] of want) if(w.v&&!have.has(k)) add(`「${w.g} / ${w.n}」收银有(+${usd(w.p)}),官网没列`,s); }
  for(const [k,v] of agg) fail.push(`加料 | ${tag} ${k} · ${v.length} 道菜`);
  notes.push(`${tag} 正本:Chowbus 现读 ${pos.length} 道菜;官网读到 ${site.length} 道,价对上 ${same} 道;加料规格比了 ${nOpt} 条`); await p.close(); }));
 // ── 首页和招牌页点名的产品,至少一家店还在卖 ──
 if(onSale.size) for(const u of ['/','/specialties/']){ const p=await ctx.newPage(); await p.goto(base+u,{waitUntil:'load'}); const names=await p.evaluate(()=>[...document.querySelectorAll('.wheel-pick')].map(e=>e.getAttribute('aria-label').replace(/(, new)? \(\d+ of \d+\)$/,'')).concat([...document.querySelectorAll('.top-label b')].map(e=>e.textContent.trim()),[...document.querySelectorAll('.card .name')].map(e=>e.firstChild.textContent.trim()))); 
  for(const n of new Set(names)) if(!onSale.has(low(n))) fail.push(`产品 | ${u} 介绍的「${n}」两家店的 Chowbus 都没有叫这个名字的`); notes.push(`${u} 点名的产品看了 ${new Set(names).size} 个`); await p.close(); }
}catch(e){ fail.push('正本 | 价格没查成:'+e.message.split('\n')[0]); }finally{ await b.close(); stop(); }
if(process.env.DETAIL) fs.writeFileSync(process.env.DETAIL,'店\t菜\t差在哪\n'+detail.join('\n'));
finish('PRICES',fail,notes);

// 三个检查共用的东西:第二份事实、本地服务器、浏览器环境。
import {spawn} from 'node:child_process'; import os from 'node:os'; import path from 'node:path'; import {chromium,webkit,devices} from 'playwright'; import {createApp} from '../server.mjs';
export {chromium,webkit,devices};
// 第二份事实:故意不从 content.mjs 读,那边改错这里会红。店里真改了,两边一起改。
// 地址电话营业时间来源:两家店的 Google 商家页(2026-12-29 现读;检查时再现读,一周七天逐天比)。
const day=(wk,we)=>({Monday:wk,Tuesday:wk,Wednesday:wk,Thursday:wk,Friday:wk,Saturday:we,Sunday:we});
export const SHOPS={
 flushing:{name:'Flushing',menu:'/menu/',street:'41-28 Main St',unit:'T6',city:'Flushing',zip:'11354',phone:'(917) 285-2287',tel:'tel:+19172852287',hours:day('11 AM–9 PM','11 AM–9:30 PM'),place:'ChIJ4SGrzKVhwokRDcxRcQg3UAQ',ll:'40.7575,-73.8290',
  order:'https://pos.chowbus.com/online-ordering/store/Good-Coconut/15247','Uber Eats':'https://www.ubereats.com/store/good-coconut-%E5%A5%BD%E5%A5%BD%E6%A4%B0/4INN8agfUqyRXJOZiEEUjw',DoorDash:'https://www.doordash.com/store/good-coconut-flushing-31799419/',Grubhub:'https://www.grubhub.com/restaurant/good-coconut-hao-hao-ye-41-28-main-st-queens/11229160'},
 manhattan:{name:'FiDi',menu:'/menu/wall-street/',street:'47 Broadway',unit:'C7',city:'New York',zip:'10006',phone:'(646) 490-7777',tel:'tel:+16464907777',hours:day('11 AM–9 PM','11 AM–9 PM'),place:'ChIJg6qzaKFbwokRpdfe4txl3FU',ll:'40.7066,-74.0130',
  order:'https://pos.chowbus.com/online-ordering/store/Good-Coconutwall-street/44491','Uber Eats':'https://www.ubereats.com/store/good-coconut/WLOA4YTkWz2JFGy2dnesdA',DoorDash:'https://www.doordash.com/store/good-coconut-fidi-new-york-51088871/',Grubhub:'https://www.grubhub.com/restaurant/good-coconut-47-broadway-new-york/15173296'}};
export const PAGES=['/','/menu/wall-street/','/menu/','/online/','/contact-us/','/specialties/'];   // /lab/turntable/ 是跳回首页的旧地址,在 links.mjs 里单独查
export const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
// BASE=网址 测线上;不给就起本地服务器(随机端口,不和别的会话撞;env 是空的,联系表单在本地也发不出信)
export async function serve(){ if(process.env.BASE) return {base:process.env.BASE.replace(/\/$/,''),stop(){}}; const s=createApp({env:{}}); await new Promise(r=>s.listen(0,'127.0.0.1',r)); return {base:`http://127.0.0.1:${s.address().port}`,stop(){s.close();s.closeAllConnections?.();}}; }
// 挡住统计代码(检查的点击不能算成真客人)和联系表单的收信接口(检查绝不给店里发信)
export async function context(browser,opt={}){ const c=await browser.newContext(opt); await c.route(/googletagmanager|google-analytics|clarity\.ms|c\.bing\.com/,r=>r.abort()); await c.route(/feast-contact\.fynosolutions\.xyz|\/api\/contact/,r=>r.fulfill({status:200,contentType:'application/json',body:'{"success":true}'})); return c; }   // 不替它放行跨站:真跨站发会被浏览器拦,这里也要红
// 挡机器人的页面和 Google 一周营业时间:交给主仓的 site_truth.py 去看(先走数据接口,不通再开 Orca 浏览器)。只读,只在这台 Mac 上有;没跑起来就整批记「没核实」
export const truth=q=>new Promise(res=>{ let o=''; const c=spawn('python3',[process.env.SITE_TRUTH||path.join(os.homedir(),'Desktop/CC-Max-2026/tools/site_truth.py')],{stdio:['pipe','pipe','ignore']}),k=setTimeout(()=>c.kill(),150000); c.on('error',()=>{}); c.stdin.on('error',()=>{}); c.stdout.on('data',d=>o+=d); c.on('close',()=>{ clearTimeout(k); try{ res(JSON.parse(o)); }catch{ res({ok:[],note:[],fail:[],unread:[...(q.pages||[]).map(p=>p[0]),...(q.google||[]).map(g=>g.name+' Google 一周营业时间')].map(n=>n+'(site_truth.py 没跑起来)')}); } }); c.stdin.end(JSON.stringify(q)); });
export function finish(name,fail,notes=[]){ const f=[...new Set(fail)]; for(const n of notes) console.log('  '+n); console.log(f.length?`${name} FAIL x${f.length}:\n - ${f.join('\n - ')}`:`${name} PASS`); process.exit(f.length?1:0); }

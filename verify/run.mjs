// 一条命令验收官网:npm run -s verify    步骤和怎么看结果见 .claude/skills/verify/SKILL.md
// 退出码:0 = 全过 · 1 = 有新问题(先当成这次改动弄坏的) · 3 = 只剩 known.json 里登记过、等人定的老问题(也不算过) · 2 = 没跑起来
// 登记表 known.json 在主仓 restaurant/good-coconut-025-verify(本仓是公开的,不放这里)。只有毛或店里定了「先放着」才往里加,不许为了变绿自己加。
import {spawn} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.chdir(path.join(import.meta.dirname,'..'));
const DIR=process.env.GC_VERIFY_DIR||path.join(os.homedir(),'Desktop/CC-Max-2026/restaurant/good-coconut-025-verify'),two=n=>String(n).padStart(2,'0'),now=new Date();
const EV=process.env.EVIDENCE||path.join(os.homedir(),`Desktop/01_餐厅客户/025_好椰椰/10_官网/${two(now.getMonth()+1)}-${two(now.getDate())}-官网验收/${two(now.getHours())}${two(now.getMinutes())}`); fs.mkdirSync(EV,{recursive:true});
const KF=path.join(DIR,'known.json'),known=fs.existsSync(KF)?JSON.parse(fs.readFileSync(KF,'utf8')).items:[]; if(!fs.existsSync(KF)) console.log(`⚠️ 没找到登记表 ${KF},老问题会全部算成新问题`);
const t0=Date.now(),log=[];
const run=(name,cmd,env={})=>new Promise(res=>{ const s=Date.now(),c=spawn('sh',['-c',cmd],{env:{...process.env,...env},stdio:['ignore','pipe','pipe'],detached:true}); let o=''; c.stdout.on('data',d=>o+=d); c.stderr.on('data',d=>o+=d);
 const kill=setTimeout(()=>{ o+='\n - 超过 2 分钟没跑完'; try{process.kill(-c.pid);}catch{} },120000); c.on('close',code=>{ clearTimeout(kill); log.push(`===== ${name} exit=${code}\n${o}`); res({name,code:code??1,o,s:Math.round((Date.now()-s)/1000)}); }); });
// 测线上(BASE=网址)时不构建,查的就是线上那份
const build=process.env.BASE?{name:'构建(测线上,跳过)',code:0,o:'',s:0}:await run('构建','node build.mjs');
if(build.code){ console.log(build.o.slice(-1500)+'\n没跑:网站构建不出来'); process.exit(2); }
const res=[build,...await Promise.all([run('价格对收银','node verify/prices.mjs',{DETAIL:path.join(EV,'加料差异明细.tsv')}),run('按钮和链接','node verify/links.mjs'),run('走一遍+破图+溢出+地址电话营业时间','node verify/walk.mjs',{EVIDENCE:EV}),run('原有接口测试','npm test'),run('脚本语法','npm run check')])];
const issues=[]; for(const r of res) if(r.code){ const l=/ FAIL x\d+:\n/.test(r.o)||/没跑完/.test(r.o)?r.o.split('\n').filter(x=>/^ - /.test(x)).map(x=>x.slice(3).trim()):[]; issues.push(...(l.length?l:[r.name+' | '+(r.o.trim().split('\n').filter(x=>/^(not ok|# fail|.*Error)/.test(x.trim())).slice(0,3).join(' / ')||r.o.trim().split('\n').slice(-2).join(' / ')||'退出码 '+r.code)])); }
const K=new Map(known.map(k=>[k.issue,k])),I=new Set(issues),fresh=issues.filter(i=>!K.has(i)),old=issues.filter(i=>K.has(i)),gone=known.filter(k=>!I.has(k.issue));
fs.writeFileSync(path.join(EV,'完整输出.txt'),log.join('\n\n'));
for(const r of res) console.log(`${r.code?'✗':'✓'} ${r.name}(${r.s}s)${(r.o.match(/^  \S.*$/gm)||[]).filter(()=>/价格|按钮|走一遍/.test(r.name)).map(x=>'\n   '+x.trim()).join('')}`);
if(fresh.length) console.log(`\n新问题 ${fresh.length} 个:\n - ${fresh.join('\n - ')}`);
if(old.length) console.log(`\n登记过、等人定的 ${old.length} 个(明细 ${KF}):${Object.entries(old.reduce((a,i)=>{const w=K.get(i).wait;a[w]=(a[w]||0)+1;return a;},{})).map(([w,n])=>`\n   ${n} 个 · ${w}`).join('')}`);
if(gone.length) console.log(`\n已经不再出现、可以从 known.json 删掉的 ${gone.length} 个:\n - ${gone.map(k=>k.issue).join('\n - ')}`);
const code=fresh.length?1:old.length?3:0; console.log(`\n${['VERIFY PASS','VERIFY FAIL:有新问题','','VERIFY 没有新问题;还有登记过的老问题等人定'][code]} · 用时 ${Math.round((Date.now()-t0)/1000)} 秒 · 截图录屏 ${EV}`); process.exit(code);

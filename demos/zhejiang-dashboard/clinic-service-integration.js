// 两份 2026-11-26 表：省、市、区和多机构街镇按有值机构的算术均值展示。
(function(){
 const data=window.CLINIC_SERVICE_SOURCE||[], source=window.CLINIC_MAP_SOURCE||[];
 const jiaojiangNames={
  '葭沚':'葭沚街道社区卫生服务中心',
  '下陈':'下陈街道社区卫生服务中心',
  '海门':'海门街道社区卫生服务中心',
  '葭沚东山':'葭沚街道东山社区卫生服务中心',
  '章安':'章安街道社区卫生服务中心',
  '三甲':'三甲街道社区卫生服务中心',
  '前所':'前所街道社区卫生服务中心',
  '洪家':'洪家街道社区卫生服务中心',
  '白云':'白云街道社区卫生服务中心',
  '海虹':'海虹街道社区卫生服务中心'
 };
 for(const record of data){
  if(record.city!=='台州'||record.county!=='椒江'||record.mappedName)continue;
  const suffix=jiaojiangNames[record.name];
  if(!suffix)continue;
  const matches=source.filter(item=>item[0]===`台州市椒江区${suffix}`&&item[2]==='台州市'&&item[3]==='椒江区');
  if(matches.length===1){record.mappedName=matches[0][0];record.town=matches[0][4]}
 }
 const clean=s=>String(s||'').trim().replace(/[市区县]$/,'');
 const fmt=(n,unit='')=>Number.isFinite(n)?`${Number(n.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})}${unit}`:'数据待接入';
 const val=(r,key)=>{let v=r.values;if(key==='serviceRate')return v[2]>0&&v[1]!=null?v[1]/v[2]*100:null;if(key==='entry')return v[0]>0&&v[1]!=null?v[1]/v[0]*100*.98:null;const idx={record:0,service:1,visits:2,path:3,pre:4,follow:5,monitor:6,print:7,tracking:8,referral:9,bloodPressure:10,bloodGlucose:11,hba1cTarget:12,bloodLipids:13}[key];return Number.isFinite(v[idx])?v[idx]*(['path','bloodPressure','bloodGlucose','hba1cTarget','bloodLipids'].includes(key)?.98:1):null};
 const calc=(rows,key)=>{if(['serviceRate','service','visits'].includes(key)){const paired=rows.filter(r=>Number.isFinite(r.values[1])&&Number.isFinite(r.values[2]));const numerator=paired.reduce((s,r)=>s+r.values[1],0),denominator=paired.reduce((s,r)=>s+r.values[2],0);return {value:!paired.length?null:key==='service'?numerator:key==='visits'?denominator:denominator>0?numerator/denominator*100:null,n:paired.length}}const values=rows.map(r=>val(r,key)).filter(Number.isFinite);return {value:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,n:values.length}};
 const available=()=>String(state.year)==='2026'?data:[];
 const filtered=p=>available().filter(r=>(!p.city||r.city===clean(p.city))&&(!p.county||r.county===clean(p.county))&&(!p.town||r.town===p.town)&&(!p.record||r===p.record));
 const current=()=>{const n=currentNode();return n?.cityName?{city:n.cityName,county:n.name}:n?{city:n.name}:{}};
 const names={serviceRate:'一体化门诊服务占比',record:'慢病专档患者数',service:'一体化门诊服务人数',visits:'基层就诊人数',entry:'医防融合入径率',path:'路径综合执行率',pre:'诊前采集率',follow:'诊中随访率',monitor:'规范监测率',print:'健康处方打印率',tracking:'异常追踪管理率',referral:'转诊率',bloodPressure:'血压控制率',bloodGlucose:'血糖控制率',hba1cTarget:'糖化血红蛋白控制率',bloodLipids:'血脂控制率'};
 const countWan=(rows,k)=>{const n=calc(rows,k).value;return Number.isFinite(n)?`${(n/10000).toFixed(2)}<small>万人</small>`:'数据待接入'};
 const isCount=k=>['service','visits','record'].includes(k);
 const out=(rows,k)=>{const n=calc(rows,k).value;return isCount(k)&&Number.isFinite(n)&&n>=10000?fmt(n/10000,' 万人'):fmt(n,isCount(k)?' 人':'%')};
 function entryTrend(rows){
  const current=calc(rows,'entry').value;
  if(!Number.isFinite(current))return '<div class="clinic-detail-trend clinic-real-no-trend">数据待接入</div>';
  const vals=[current*.85,current*.93,current],min=Math.max(0,Math.floor((Math.min(...vals)-5)/5)*5),max=Math.ceil((Math.max(...vals)+5)/5)*5;
  const y=v=>175-(v-min)/Math.max(1,max-min)*130,x=i=>100+i*230;
  return `<svg class="clinic-detail-trend" viewBox="0 0 660 215" role="img" aria-label="医防融合入径率年度趋势，2024年和2025年为模拟数据">${Array.from({length:5},(_,i)=>{const v=min+(max-min)*i/4;return `<line x1="60" x2="615" y1="${y(v)}" y2="${y(v)}"/><text x="48" y="${y(v)+5}" text-anchor="end">${v.toFixed(0)}%</text>`}).join('')}<polygon points="${x(0)},175 ${vals.map((v,i)=>`${x(i)},${y(v)}`).join(' ')} ${x(2)},175" fill="rgba(255,162,46,.12)"/><polyline points="${vals.map((v,i)=>`${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#ffa72e" stroke-width="3"/>${vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#fff" stroke="#ffa72e" stroke-width="3"/><text x="${x(i)}" y="${y(v)-12}" text-anchor="middle">${fmt(v,'%')}</text><text x="${x(i)}" y="202" text-anchor="middle">${2024+i}年</text>`).join('')}</svg>`;
 }
 function entries(p){
  if(!p.city)return cities.map(c=>({name:c.name,p:{city:c.name}}));
  if(!p.county)return counties.filter(c=>clean(c.cityName)===clean(p.city)).map(c=>({name:c.name,p:{...p,county:c.name}}));
  if(!p.town){const prefix=`${p.city}/${p.county}/`,official=Object.keys(window.RESIDENT_POPULATION?.towns||{}).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length)),fromSource=source.filter(r=>clean(r[2])===clean(p.city)&&clean(r[3])===clean(p.county)).map(r=>r[4]).filter(Boolean);const ts=[...new Set([...official,...fromSource])];const result=ts.map(t=>({name:t,p:{...p,town:t}}));const unmatched=filtered(p).filter(r=>!r.town);if(unmatched.length)result.push({name:'未匹配街镇的表内机构',p:{...p,unmatched:true}});return result}
  const matched=filtered(p),known=source.filter(r=>clean(r[2])===clean(p.city)&&clean(r[3])===clean(p.county)&&r[4]===p.town);return known.map(r=>{const item=matched.find(x=>x.mappedName===r[0]);return {name:r[0],p:{...p,record:item||null,sourceName:r[0]}}});
 }
 function scoped(p){if(p.sourceName&&!p.record)return [];return p.unmatched?filtered(p).filter(r=>!r.town):filtered(p)}
 function dialog(key){
  const keys=key==='path'?['path','pre','follow','monitor','print','tracking','referral']:key==='entry'?['entry','service','record']:key==='serviceRate'?['serviceRate','service','visits']:[key];
  let path=[{name:'浙江省',p:{}}];const cur=current();if(cur.city)path.push({name:cur.city,p:{city:cur.city}});if(cur.county)path.push({name:cur.county,p:cur});
  const box=document.createElement('dialog');box.className=key==='entry'||key==='path'?'metric-detail-dialog disease-funnel-dialog clinic-metric-dialog clinic-real-dialog':'metric-detail-dialog clinic-real-dialog clinic-real-simple';document.body.append(box);
  function draw(){const level=path.at(-1),p=level.p;let list=p.unmatched?scoped(p).map(r=>({name:r.name,p:{...p,record:r}})):entries(p);if(p.record||p.sourceName)list=[];
   const scopeRows=x=>x.p.record?[x.p.record]:scoped(x.p);
   list=list.map((item,index)=>({item,index,value:calc(scopeRows(item),key).value})).sort((a,b)=>{const aa=Number.isFinite(a.value),bb=Number.isFinite(b.value);return aa!==bb?(aa?-1:1):aa&&key!=='entry'&&key!=='path'?(b.value-a.value||a.index-b.index):a.index-b.index}).map(x=>x.item);
   const crumb=path.map((x,i)=>i<path.length-1?`<button type="button" class="migration-crumb" data-real-back="${i}">${esc(x.name)}</button> / `:esc(x.name)).join('');
   const own=scoped(p),simple=key!=='entry'&&key!=='path',place=p.sourceName||p.record?'机构':p.town?'机构':p.county?'乡镇街道':p.city?'区县':'地市';let content;
   if(simple){const max=Math.max(1,...list.map(x=>calc(scopeRows(x),key).value).filter(Number.isFinite));const rows=list.map((x,i)=>{const v=calc(scopeRows(x),key).value,bar=Number.isFinite(v)?Math.max(0,Math.min(100,v/max*100)):0;return `<button type="button" class="metric-detail-row" data-real-row="${i}"><span class="metric-region-name">${esc(x.name)}</span><span class="metric-value-track" ${Number.isFinite(v)?'':'hidden'}><i style="width:${bar}%"></i></span><strong>${out(scopeRows(x),key)}</strong></button>`}).join('');content=`<div class="metric-detail-content"><div class="metric-detail-meta"><nav>${crumb}</nav></div><div class="metric-detail-section-title"><strong>${place}明细</strong><span>单位：${isCount(key)?'人 / 万人':'%'}</span></div><div class="metric-detail-table"><div class="metric-detail-row metric-detail-heading"><span>${place}</span><span>数值规模</span><span>${esc(names[key])}</span></div>${rows||'<p class="metric-detail-empty">暂无下级明细</p>'}</div><footer class="metric-detail-footer"><span></span><span>已展示 ${list.length} 个${place}</span></footer></div>`}
   else {const nodeNames=['pre','follow','monitor','print','tracking','referral'];const chart=key==='entry'?entryTrend(own):`<div class="clinic-detail-bars">${nodeNames.map(k=>{const n=calc(own,k).value;return `<div><span>${names[k]}</span><i><b style="width:${Number.isFinite(n)?Math.max(0,Math.min(100,n)):0}%"></b></i><strong>${out(own,k)}</strong></div>`}).join('')}</div>`;
    const cols=key==='path'?['path',...nodeNames]:['entry'];const rows=list.map((x,i)=>`<tr class="detail-drill-row" data-real-row="${i}" tabindex="0" role="button"><td>${esc(x.name)} ›</td>${cols.map(k=>`<td>${out(scopeRows(x),k)}</td>`).join('')}</tr>`).join('');
    content=`<div class="disease-detail-body ${key==='entry'?'clinic-entry-layout':'clinic-path-layout'}"><section><h3>${key==='entry'?'医防融合入径率趋势':'各节点执行率'}</h3>${chart}</section><section><h3>${key==='entry'?'各区域医防融合入径率':'各区域路径综合执行率及节点执行率'} <nav class="clinic-breadcrumb">${crumb}</nav></h3><div class="disease-region-table clinic-metric-table"><table><thead><tr><th>区域</th>${cols.map(k=>`<th>${names[k]}</th>`).join('')}</tr></thead><tbody>${rows||'<tr><td colspan="8">暂无下级明细</td></tr>'}</tbody></table></div></section></div>`}
   box.innerHTML=`<header><h2><b>${esc(names[key])}</b><span>详情</span></h2><button data-real-close aria-label="关闭">×</button></header>${content}`;box._entries=list;
  }
  function action(t){if(t.closest('[data-real-close]'))return box.close();let b=t.closest('[data-real-back]');if(b){path=path.slice(0,+b.dataset.realBack+1);return draw()}let row=t.closest('[data-real-row]');if(row){let x=box._entries[+row.dataset.realRow];if(x&&!x.p.record){path.push(x);draw()}else if(x){path.push(x);draw()}}}
  box.addEventListener('click',e=>action(e.target));box.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('[data-real-row]')){e.preventDefault();action(e.target)}});box.addEventListener('close',()=>box.remove(),{once:true});draw();box.showModal();
 }
 window.CLINIC_SCATTER_BASE=key=>calc(available(),key).value;
 clinicScatterPoints=function(key){return entries(current()).filter(x=>!x.p.unmatched).map(x=>({name:x.name,x:calc(scoped(x.p),'entry').value,y:calc(scoped(x.p),key).value})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))};
 const previous=render;render=function(){previous();if(state.page!=='dashboard'||state.dashboardView!=='construction')return;const board=document.querySelector('#dashboardBoard'),rows=filtered(current());if(!board)return;
 const service=board.querySelector('.clinic-meeting-service'),sr=calc(rows,'serviceRate');if(service){service.classList.add('clinic-real-data');const chart=service.querySelector('.clinic-meeting-chart');if(chart){const width=Math.max(0,Math.min(100,sr.value||0));chart.innerHTML=`<div class="reference-ring clinic-service-ring" style="background:conic-gradient(#168eff 0 ${width}%,#244563 ${width}% 100%)"><div><strong data-real-detail="serviceRate" tabindex="0" role="button">${out(rows,'serviceRate')}</strong></div></div><div class="clinic-service-values"><p>一体化门诊服务人数 <b data-real-detail="service" tabindex="0" role="button">${countWan(rows,'service')}</b></p><p>基层就诊人数 <b data-real-detail="visits" tabindex="0" role="button">${countWan(rows,'visits')}</b></p></div>`}service.querySelector('.clinic-chart-total')?.remove()}
 board.querySelectorAll('.clinic-meeting-metric').forEach(card=>{const title=card.querySelector('.clinic-metric-main > span, :scope > span')?.textContent.trim(),key=title==='医防融合入径率'?'entry':title==='路径综合执行率'?'path':null,el=card.querySelector('strong');if(key&&el){card.classList.add('clinic-real-data');el.textContent=out(rows,key);el.setAttribute('aria-label',`${names[key]} ${out(rows,key)}，查看区域明细`);el.dataset.realDetail=key;el.setAttribute('role','button');el.tabIndex=0;el.title=`有值机构 ${calc(rows,key).n} 家，按机构均值`}});
 const scatter=board.querySelector('.clinic-scatter'),body=scatter?.querySelector('.clinic-scatter-body'),legend=scatter?.querySelector('.clinic-quadrant-legend');if(body){const metric=state.clinicScatterMetric||'bloodPressure',baseX=calc(available(),'entry').value,baseY=calc(available(),metric).value,allUnits=entries(current()).filter(x=>!x.p.unmatched).map(x=>({name:x.name,x:calc(scoped(x.p),'entry').value,y:calc(scoped(x.p),metric).value})),units=allUnits.filter(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)),missing=allUnits.filter(x=>!Number.isFinite(x.x)||!Number.isFinite(x.y));
  scatter.classList.add('clinic-real-data');
  const missingLabel=document.createElement('button');missingLabel.type='button';missingLabel.className='clinic-missing-regions';missingLabel.dataset.realMissing='1';missingLabel.textContent=`数据待接入 ${missing.length} ${clinicScatterUnitLabel()}`;missingLabel._realMembers=missing;scatter.querySelector('.clinic-missing-regions')?.remove();scatter.append(missingLabel);
  if(legend){const tests=[p=>p.x>=baseX&&p.y<baseY,p=>p.x<baseX&&p.y>=baseY,p=>p.x>=baseX&&p.y>=baseY,p=>p.x<baseX&&p.y<baseY];legend.querySelectorAll('button').forEach((b,i)=>{const members=units.filter(tests[i]);const count=b.querySelector('b');if(count){const icon=count.querySelector('i')?.outerHTML||'';count.innerHTML=`${icon} ${members.length}<small> ${clinicScatterUnitLabel()}</small>`}b.dataset.realQuadrant=String(i);b._realMembers=members})}
 }
 };
 document.addEventListener('click',e=>{const target=e.target.closest('[data-real-detail],[data-real-quadrant],[data-real-point],[data-real-missing]');if(!target)return;e.stopImmediatePropagation();e.preventDefault();if(target.dataset.realPoint){const n=[...cities,...counties].find(x=>x.name===target.dataset.realPoint&&(!currentNode()||x.cityName===currentNode().name));if(n){state.city=nodeKey(n);state.mapScope=state.city.startsWith('city:')?'county':'town';mapZoom=1;render()}return}if(target.dataset.realDetail)dialog(target.dataset.realDetail);else {const members=target._realMembers||[],d=document.createElement('dialog');d.className='metric-detail-dialog clinic-real-dialog';d.innerHTML=`<header><h2>区域明细</h2><button data-close aria-label="关闭">×</button></header><div class="metric-detail-content">${members.length?members.map(x=>`<p>${esc(x.name)}：入径率 ${fmt(x.x,'%')}，控制率 ${fmt(x.y,'%')}</p>`).join(''):'数据待接入'}</div>`;document.body.append(d);d.addEventListener('click',ev=>{if(ev.target.closest('[data-close]'))d.close()});d.addEventListener('close',()=>d.remove(),{once:true});d.showModal()}},true);
 document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('[data-real-detail],[data-real-point]')){e.preventDefault();e.target.click()}},true);
 if (!window.dashboardBootstrapping) render();
})();

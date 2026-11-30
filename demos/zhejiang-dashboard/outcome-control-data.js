// 干预成效控制率采用 2026-11-26 表格中的机构数据，区域值为有值机构算术均值。
(function(){
 const records=window.CLINIC_SERVICE_SOURCE||[], keys=['outcomeBpTarget','outcomeGlucoseTarget','outcomeHba1cTarget','outcomeLipidTarget'], labels=['血压','血糖','糖化血红蛋白','血脂'];
 const clean=s=>String(s||'').trim().replace(/[市区县]$/,'');
 const active=()=>state.page==='dashboard'&&state.dashboardView==='outcomes'&&keys.includes(state.mapMetric);
 function value(city,county,town,index){
  if(String(state.year)!=='2026')return null;
  const values=records.filter(r=>(!city||r.city===clean(city))&&(!county||r.county===clean(county))&&(!town||r.town===town)).map(r=>r.values[10+index]).filter(Number.isFinite);
  return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
 }
 function region(node,index){return node?.cityName?value(node.cityName,node.name,null,index):node?value(node.name,null,null,index):value(null,null,null,index)}
 function fromName(name,feature,index){const p=feature?.properties||{},n=currentNode();if(state.mapScope==='town'){const city=p['市']||n?.cityName,county=p['县']||n?.name,town=p['乡']||String(name).slice(String(city||'').length+String(county||'').length);return value(city,county==='临安市'?'临安区':county,town,index)}const city=cities.find(c=>c.name===name);if(city)return region(city,index);const county=counties.find(c=>c.name===name&&(!n||!cities.includes(n)||c.cityName===n.name));return county?region(county,index):null}
 const oldMap=mapValue,oldProvince=provinceMetricValue,oldTip=mapTooltip;
 mapValue=function(node){return active()?region(node,keys.indexOf(state.mapMetric)):oldMap(node)};
 provinceMetricValue=function(){return active()?region(null,keys.indexOf(state.mapMetric)):oldProvince()};
 function tip(name,v,avg,index){return `<div class="map-tooltip home-map-tooltip"><strong class="home-map-tooltip-title">${esc(name)}</strong><div class="home-map-tooltip-body">${Number.isFinite(v)&&Number.isFinite(avg)?`<div class="map-tooltip-comparison"><span>与省均值差</span><b>${v>=avg?'+':''}${(v-avg).toFixed(2)} 个百分点</b></div>`:''}<div><span>${labels[index]}控制率</span><b>${Number.isFinite(v)?v.toFixed(2)+'%':'数据待接入'}</b></div><div><span>省均值</span><b>${Number.isFinite(avg)?avg.toFixed(2)+'%':'数据待接入'}</b></div></div></div>`}
 mapTooltip=function(node){if(!active())return oldTip(node);const i=keys.indexOf(state.mapMetric);return tip(fullName(node),region(node,i),region(null,i),i)};
 const oldMount=window.ZhejiangMap3D?.mount;
 if(oldMount)window.ZhejiangMap3D.mount=function(host,geo,values,options){if(!active())return oldMount(host,geo,values,options);const i=keys.indexOf(state.mapMetric),avg=region(null,i),features=new Map(geo.features.map(f=>[f.properties.name,f]));const updated=values.map(v=>({...v,value:fromName(v.name,features.get(v.name),i)})),extent=Math.max(.01,...updated.filter(v=>Number.isFinite(v.value)&&Number.isFinite(avg)).map(v=>Math.abs(v.value-avg)));return originalHomeMapMount(host,geo,updated.map(v=>({...v,color:dashboardHeatColor(v.value,avg,extent)})),{...options,onHover:name=>tip(name,fromName(name,features.get(name),i),avg,i)})};
 const oldRenderMap=renderProvinceMap;
 renderProvinceMap=function(){oldRenderMap();if(!active())return;const i=keys.indexOf(state.mapMetric),avg=region(null,i);if(state.mapView==='2d'&&provinceChart){const s=provinceChart.getOption().series?.[0];if(s?.data){const updated=s.data.map(v=>({...v,value:fromName(v.name,null,i)})),extent=Math.max(.01,...updated.filter(v=>Number.isFinite(v.value)&&Number.isFinite(avg)).map(v=>Math.abs(v.value-avg)));provinceChart.setOption({tooltip:{formatter:p=>tip(p.name,fromName(p.name,null,i),avg,i)},series:[{data:updated.map(v=>({...v,itemStyle:{...(v.itemStyle||{}),areaColor:Number.isFinite(avg)?dashboardHeatColor(v.value,avg,extent):'#758393'},emphasis:!Number.isFinite(v.value)?{itemStyle:{areaColor:'#758393'}}:undefined}))}]});}}const benchmark=document.querySelector('#dashboardBoard .board-map .map-benchmark, #dashboardBoard .board-map .map-average');if(benchmark)benchmark.textContent=Number.isFinite(avg)?`省均值 ${avg.toFixed(2)}%`:'省均值 数据待接入'};
 const oldRender=render;
 render=function(){oldRender();if(state.page!=='dashboard'||state.dashboardView!=='outcomes')return;
  const period=document.querySelector('#dashboardBoard .outcome-trends-panel .trend-period');if(period)period.innerHTML='<i>｜</i>季度趋势（模拟）';
  document.querySelectorAll('#dashboardBoard .outcome-meeting-trend').forEach((card,i)=>{
   const v=region(currentNode(),i),trigger=card.querySelector('[data-trend-scope="integrated"]'),b=trigger?.querySelector('b'),difference=card.querySelector('.trend-difference');
   if(trigger)trigger.dataset.realDetail=['bloodPressure','bloodGlucose','hba1cTarget','bloodLipids'][i];
   if(b)b.innerHTML=Number.isFinite(v)?`${v.toFixed(2)}<small>%</small>`:'数据待接入';
   if(difference)difference.textContent='对比待核验';
   const label=card.querySelector('[data-trend-scope="all"] .trend-scope-label');if(label)label.textContent='全口径（模拟）';
  });
 };
 if (!window.dashboardBootstrapping) render();
})();

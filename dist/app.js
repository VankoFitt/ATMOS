let lang=new URLSearchParams(location.search).get('lang')
try{lang ||= localStorage.getItem('atmos-lang')}catch{}
const bg=lang!=='en',T=(b,e)=>bg?b:e,tr=k=>bg?({"Wind":"Вятър","Precipitation":"Валежи","Temperature":"Температура","Cloud cover":"Облачност","Pressure":"Налягане","Cyclones":"Циклони","Updating…":"Обновяване…","Updated ":"Обновено в ","Retry ↻":"Нов опит ↻","Last available data":"Последни налични данни","Connection lost. Select Retry.":"Няма връзка. Опитайте отново.","Now":"Сега"," local time":" местно време","Mostly clear":"Предимно ясно","Partly cloudy":"Разкъсана облачност","Clear":"Ясно","Fog":"Мъгла","Snow":"Сняг","Rain":"Дъжд","Thunderstorms":"Гръмотевични бури","Overcast":"Облачно"," · Feels like ":" · Усеща се като ","Wind ":"Вятър ","Gusts":"Пориви","Precip. chance":"Вероятност за валеж","Humidity":"Влажност","Visibility":"Видимост","UV index":"UV индекс","Snowfall":"Снеговалеж","Sunrise ":"Изгрев "," · Sunset ":" · Залез ","Today":"Днес","L · cyclone / H · anticyclone":"L · циклон / H · антициклон","Update failed · Retry":"Грешка · Нов опит","Loading GFS…":"Зареждане на GFS…","Outside model range":"Извън обхвата на модела","GFS · 15° grid · loaded ":"GFS · мрежа 15° · заредено в "}[k]||k):k
document.documentElement.lang=T('bg','en')
const $=id=>document.getElementById(id),paths=['M2 9h12a3 3 0 1 0-3-3M2 13h17a3 3 0 1 0-3-3M5 17h8a2 2 0 1 1-2 2','M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z','M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v9','M6 18a4 4 0 0 1 0-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9Z','M3 16a10 10 0 1 1 18 0M12 14l5-6M5 19h14','M3 13Q5 1 15 4C24 7 19 18 12 16S9 6 14 9S13 23 3 18','M11 3a8 8 0 1 0 .1 0M17 17l5 5','M12 5a7 7 0 1 0 .1 0M12 2v5M12 17v5M2 12h5M17 12h5','M12 7a5 5 0 1 0 .1 0M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2','M3 8h18M5 12h14M3 16h18','M12 2v20M3 7l18 10M3 17L21 7M9 4l3 3 3-3M9 20l3-3 3 3']
const icon=i=>'<svg viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'
paths.push(paths[3]+'M7 20l-1 2M13 20l-1 2M19 20l-1 2',paths[3]+'M13 13l-4 6h5l-2 4')
const sky=c=>c>=95?12:c>=71&&c<=77||c>=85?10:c>=51?11:c>=45?9:c>=2?3:8
const labels=[tr('Wind'),tr('Precipitation'),tr('Temperature'),tr('Cloud cover'),tr('Pressure'),tr('Cyclones')],units=['km/h','mm/h','°C','%','hPa','hPa'],limits=[[0,10,20,30,45,65],[0,.1,.5,1,3,8],[-30,-15,0,15,30,45],[0,20,40,60,80,100],[970,990,1005,1015,1030,1050]],colors=['#102753 #10568c #129898 #66d499 #ffca64 #ed566b','#102546 #1c609f #18bfdf #62e297 #ffc353 #df4a9b','#6246ae #2987d4 #43cccb #99cb70 #ef9846 #ec4258','#102040 #1e4266 #456686 #7598b7 #abc3d4 #ffffff','#8535aa #345fd3 #189eb7 #66b9a2 #f2ad50 #d65060']
let layer=0,paint,point=[23.32,42.7],focusGeo=point,zoom=1,day=0,hour=0,live=true,local,grid,field,world,seq=0,timer,frameTime,city=T('София','Sofia')
for(let [id,i] of [['loc',7],['search',6],['center',7]])$(id).innerHTML=icon(i)
const api='https://api.open-meteo.com/v1/forecast?',base='temperature_2m,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation,cloud_cover',vars=base+',weather_code,relative_humidity_2m,apparent_temperature,wind_gusts_10m,snowfall',daily='weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max'
async function json(url){let r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(r.status);return r.json()}
const fmt=(time,options)=>new Date(time*1000).toLocaleString(T('bg-BG','en-GB'),{timeZone:local.timezone,...options}),hm=t=>fmt(t,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),num=(v,d=0)=>v==null?'—':Number(v.toFixed(d)),date=t=>fmt(t,{day:'2-digit',month:'2-digit'})
async function load(reset=true){
let n=++seq;if(reset){local=null;live=true;stop();for(let id of ['days','metrics','weather','desc','stamp','when','temp'])$(id).innerHTML=''}
$('place').textContent=city;$('coords').textContent=point.map((x,i)=>Math.abs(x).toFixed(2)+'° '+(i?x<0?'S':'N':x<0?'W':'E')).reverse().join('  ·  ');$('status').textContent=tr('Updating…');summaryText()
try{let data=await json(api+'latitude='+point[1]+'&longitude='+point[0]+'&timezone=auto&timeformat=unixtime&forecast_days=7&current='+vars+'&hourly='+vars+',precipitation_probability,visibility,uv_index&daily='+daily)
if(n!==seq)return;local=data;$('status').textContent=tr('Updated ')+hm(data.current.time);render()
}catch(e){if(n===seq){$('status').textContent=tr('Retry ↻');$('stamp').textContent=local?tr('Last available data'):tr('Connection lost. Select Retry.');summaryText(true);console.error(e)}}
}
$('status').onclick=()=>load(false)
function render(){
if(!local)return
let {current:c,hourly:h,daily:d}=local
if(live){day=0;hour=+hm(c.time).split(':')[0]}
let i=h.time.findIndex(t=>date(t)==date(d.time[day])&&+hm(t).split(':')[0]==hour)
if(i<0)i=day*24+hour
let v=k=>live&&k in c?c[k]:h[k][i],code=v('weather_code'),type=sky(code)
frameTime=live?c.time:h.time[i];$('hour').value=hour;$('clock').textContent=date(frameTime)+' '+hm(frameTime);$('when').textContent=(live?tr('Now'):date(frameTime))+' · '+hm(frameTime)+tr(' local time')
$('temp').textContent=num(v('temperature_2m'))+'°';$('weather').innerHTML=type===8&&(frameTime<d.sunrise[day]||frameTime>d.sunset[day])?'<svg viewBox="0 0 24 24"><path d="M19 18A10 10 0 0 1 7 3a10 10 0 1 0 12 15Z"/></svg>':icon(type)
$('desc').textContent=(code===1?tr('Mostly clear'):code===2?tr('Partly cloudy'):[tr('Clear'),tr('Fog'),tr('Snow'),tr('Rain'),tr('Thunderstorms')][type-8]||tr('Overcast'))+tr(' · Feels like ')+num(v('apparent_temperature'))+'°'
$('metrics').innerHTML=[[tr('Wind ')+['N','NE','E','SE','S','SW','W','NW'][Math.round(v('wind_direction_10m')/45)%8],num(v('wind_speed_10m'))+' km/h'],[tr('Gusts'),num(v('wind_gusts_10m'))+' km/h'],[tr('Precipitation'),num(v('precipitation'),2)+' mm'],[tr('Precip. chance'),num(v('precipitation_probability'))+'%'],[tr('Humidity'),num(v('relative_humidity_2m'))+'%'],[tr('Cloud cover'),num(v('cloud_cover'))+'%'],[tr('Pressure'),num(v('pressure_msl'))+' hPa'],[tr('Visibility'),num(v('visibility')/1000,1)+' km'],[tr('UV index'),num(v('uv_index'),1)],[tr('Snowfall'),num(v('snowfall'),1)+' cm']].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')
$('stamp').textContent=tr('Sunrise ')+(d.sunrise[day]?hm(d.sunrise[day]):'—')+tr(' · Sunset ')+(d.sunset[day]?hm(d.sunset[day]):'—')
$('days').innerHTML=d.time.map((t,j)=>'<button class="'+(j===day?'on':'')+'" onclick="choose('+j+')">'+icon(sky(d.weather_code[j]))+'<span>'+(j?fmt(t,{weekday:'short'})+' '+date(t):tr('Today'))+'</span><b>'+num(d.temperature_2m_max[j])+'° <small>'+num(d.temperature_2m_min[j])+'°</small></b><small>'+tr("Precipitation")+' '+num(d.precipitation_probability_max[j])+'%</small></button>').join('')
summaryText();update()
}
function choose(j){day=j;live=false;render()}
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶'}
$('play').onclick=()=>{if(timer)return stop();if(!local)return;$('play').textContent='Ⅱ';timer=setInterval(()=>{if(++hour>23){hour=0;day=(day+1)%7}choose(day)},1100)}
$('hour').oninput=e=>{stop();hour=+e.target.value;choose(day)}
$('now').onclick=()=>{stop();live=true;render();if(!local)load()}
$('info').onclick=()=>document.querySelector('dialog').showModal()
function select(p,name){selection++;$('notice').textContent='';drawer(true);point=focusGeo=p;city=name;load();draw()}

let selection=0,places=[],query=0
function summaryText(error=false){$('summary').textContent=city+'  ·  '+(error?tr('Retry ↻'):$('temp').textContent&&local?$('temp').textContent+'  '+$('desc').textContent.split(' · ')[0]:'…')+'   ›'}
function drawer(open){
$('drawer').hidden=!open;$('menu').setAttribute('aria-expanded',open)
if(open)$('drawer').scrollTop=0
}
$('menu').onclick=$('summary').onclick=()=>drawer(true)
$('close').onclick=()=>drawer(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog').open)drawer(false)})
$('lang').textContent=T('EN','BG')
$('lang').onclick=()=>{
let url=new URL(location.href),next=T('en','bg')
try{localStorage.setItem('atmos-lang',next)}catch{}
url.searchParams.set('lang',next);location.replace(url)}
$('q').placeholder=T('Град или село…','City or village…')
$('info').textContent=T('ⓘ Данни','ⓘ Data')
$('now').textContent=tr('Now')
for(let [id,b,e] of [['loc','Моето местоположение','My location'],['center','Центриране','Recenter'],['menu','Меню','Menu'],['close','Затвори','Close'],['search','Търсене','Search'],['plus','Приближи','Zoom in'],['minus','Отдалечи','Zoom out'],['play','Възпроизвеждане','Play forecast'],['hour','Час','Hour']]){
$(id).title=T(b,e);$(id).setAttribute('aria-label',T(b,e))}
let dialog=document.querySelector('dialog')
if(bg)dialog.innerHTML=dialog.querySelector('button').outerHTML+'<h2>Данни за времето</h2><p>Open-Meteo избира модел за точката. Текущите стойности са оценки, обновявани на 15 минути. Часовете са местни. Валежите са за последните 15 минути или за предходния час при прогнозата.</p><p>Глобусът показва интерполирани данни от NOAA GFS на мрежа през 15° с данни и за полюсите, обновявани на 6 часа. Частиците показват вятъра на 10 м. Увеличението не променя точността.</p><p>Изобарите са през 5 hPa. L и H означават ниско и високо налягане. За предупреждения следете националната метеорологична служба.</p><small>Natural Earth · D3 · Open-Meteo CC BY 4.0</small>'
dialog.insertAdjacentHTML('beforeend','<p><a href="https://www.geonames.org/">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · '+T('подбрани имена и координати','selected names and coordinates')+' · <a href="https://open-meteo.com/">Open-Meteo</a></p>')
const placeName=row=>bg&&row[3]||row[2]
const box=$('results')
function clearResults(){query++;box.textContent=''}
document.addEventListener('click',e=>{if(!e.target.closest('form'))clearResults()})
$('q').oninput=clearResults
document.querySelector('form').onsubmit=async e=>{
e.preventDefault()
let q=$('q').value.trim().toLowerCase(),id=++query
if(!q)return
box.textContent=T('Търсене…','Searching…')
let list=[],failed=false
try{let data=await json('https://geocoding-api.open-meteo.com/v1/search?language='+T('bg','en')+'&count=20&name='+encodeURIComponent(q))
list=(data.results||[]).map(r=>[r.longitude,r.latitude,r.name,[r.admin1,r.country].filter(Boolean).join(', ')])}catch{failed=true}
if(id!==query)return
for(let r of places)if([r[2],r[3]].some(n=>n.toLowerCase()===q)&&!list.some(a=>Math.hypot(a[0]-r[0],a[1]-r[1])<.002))list.push([r[0],r[1],placeName(r),r[4]+' · '+r[1].toFixed(2)+', '+r[0].toFixed(2)])
box.textContent=list.length?'':failed?T('Търсенето е недостъпно','Search unavailable'):T('Няма резултати','No results')
for(let [lon,lat,name,region] of list){
let b=document.createElement('button');b.type='button';b.textContent=name+', '+region;b.onclick=()=>{clearResults();$('q').value='';select([lon,lat],name)};box.append(b)}
}
function locate(manual=false){
const ticket=selection
function fail(){if(ticket===selection){$('notice').textContent=T('Местоположението е недостъпно. Потърсете град или село.','Location unavailable. Search for a city or village.');if(manual)drawer(true)}}
if(!navigator.geolocation)return fail()
navigator.geolocation.getCurrentPosition(p=>{if(ticket===selection)select([p.coords.longitude,p.coords.latitude],T('Моето местоположение','My location'))},fail,{timeout:12000,maximumAge:300000})}
$('loc').onclick=()=>locate(true)


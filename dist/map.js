const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),proj=d3.geoOrthographic().clipAngle(90),path=d3.geoPath(proj,ctx),graticule=d3.geoGraticule().step([15,15])(),surface=document.createElement('canvas'),g=surface.getContext('2d')
let w,h,x,y,r,scale,wind=[],drag,gridError=false,gridStamp
function resize(){
w=innerWidth;h=canvas.parentNode.clientHeight
canvas.width=w;canvas.height=h;surface.width=w;surface.height=h
x=w/2;y=h/2;scale=Math.min(w*.47,h*.43);draw()
}
const wrap=n=>(n%360+360)%360,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),at=(a,b)=>b<0?field[264]:b>10?field[265]:field[b*24+(a+24)%24]
function sample(lon,lat,k){
let a=wrap(lon+180)/15,b=clamp((lat+75)/15,-1,10.999999),i=Math.floor(a),j=Math.floor(b);a-=i;b-=j
return (at(i,j)[k]*(1-a)+at(i+1,j)[k]*a)*(1-b)+(at(i,j+1)[k]*(1-a)+at(i+1,j+1)[k]*a)*b
}
async function globalData(){
try{
let cached
try{cached=JSON.parse(localStorage.getItem('gfsPolar2'))}catch{}
if(cached&&Date.now()-cached.stamp<21600000){grid=cached.data;gridStamp=cached.stamp}
else{
let data=[]
for(let j=0;j<264;j+=66){
let ids=Array.from({length:j===198?68:66},(_,i)=>j+i)
let rows=await json(api+'latitude='+ids.map(i=>i>=264?(i===264?-90:90):-75+15*Math.floor(i/24))+'&longitude='+ids.map(i=>i>=264?0:-180+15*(i%24))+'&hourly='+base+'&models=gfs_global&timeformat=unixtime&forecast_days=8&past_days=1')
data.push(...rows.map(o=>o.hourly))}
grid=data;gridStamp=Date.now();try{localStorage.setItem('gfsPolar2',JSON.stringify({data,stamp:gridStamp}))}catch{}
}
gridError=false;update()
}catch(e){console.error(e);gridError=true;update()}
}
function update(){
let k=Math.min(layer,4),l=limits[k],c=colors[k].split(' ');paint=d3.scaleLinear(l,c).clamp(true)
$('bar').style.background='linear-gradient(90deg,'+c.join(',')+')';$('ticks').innerHTML=l.map(n=>'<span>'+n+'</span>').join('');$('unit').textContent=(layer===5?tr('L · cyclone / H · anticyclone'):labels[k])+' · '+units[k]
let idx=grid?grid[0].time.indexOf(Math.floor((frameTime||Date.now()/1000)/3600)*3600):-1
field=idx<0?null:grid.map(o=>{let v=o.wind_speed_10m[idx],a=o.wind_direction_10m[idx]*Math.PI/180;return [v,o.precipitation[idx],o.temperature_2m[idx],o.cloud_cover[idx],o.pressure_msl[idx],-v*Math.sin(a),-v*Math.cos(a)]})
$('note').textContent=gridError?tr('Update failed · Retry'):!grid?tr('Loading GFS…'):!field?tr('Outside model range'):tr('GFS · 15° grid · loaded ')+new Date(gridStamp).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
draw()
}
$('note').onclick=()=>{if(gridError)globalData()}
function layerSet(i){layer=i;$('layers').innerHTML=labels.map((n,j)=>'<button class="'+(i===j?'on':'')+'" onclick="layerSet('+j+')">'+icon(j)+n+'</button>').join('');update()}
function circle(a,b,r,c){ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function visible(p){return d3.geoDistance(focusGeo,p)<1.55}

// Render scalar data into a bounded bitmap, then filter it at display size.
const raster=document.createElement('canvas'),rc=raster.getContext('2d')
let pixels, paletteKey=-1, palette=new Uint32Array(1025)
function weatherBitmap(){
 const k=Math.min(layer,4),lo=limits[k][0],factor=1024/(limits[k][5]-lo)
 if(paletteKey!==k){
   for(let i=0;i<=1024;i++){
     let c=d3.rgb(paint(lo+i/factor))
     palette[i]=(255<<24)|(c.b<<16)|(c.g<<8)|c.r
   }
   paletteKey=k
 }
 const width=Math.min(w,2*r),height=Math.min(h,2*r)
 const step=Math.max(1,Math.sqrt(width*height/(drag?12000:125000)))
 const W=Math.ceil(width/step),H=Math.ceil(height/step)
 if(!pixels||pixels.width!==W||pixels.height!==H){
   raster.width=W;raster.height=H;pixels=rc.createImageData(W,H)
 }
 const dst=new Uint32Array(pixels.data.buffer)
 const rad=Math.PI/180,cos=Math.cos(focusGeo[1]*rad),sin=Math.sin(focusGeo[1]*rad)
 for(let j=0;j<H;j++){
   const north=(.5-(j+.5)/H)*height/r
   for(let i=0;i<W;i++){
     const east=((i+.5)/W-.5)*width/r
     const front=Math.sqrt(Math.max(0,1-east*east-north*north))
     const lat=Math.asin(clamp(north*cos+front*sin,-1,1))/rad
     const lon=focusGeo[0]+Math.atan2(east,front*cos-north*sin)/rad
     
     const value=sample(lon,lat,k)
     dst[j*W+i]=Number.isFinite(value)?palette[clamp(Math.round((value-lo)*factor),0,1024)]:0
   }
 }
 rc.putImageData(pixels,0,0)
 ctx.imageSmoothingEnabled=true
 ctx.drawImage(raster,x-width/2,y-height/2,width,height)
}
// Geographic buckets keep the population order within each cell.
const cells=new Map()
function indexPlaces(start){
 for(let i=start;i<places.length;i++){
   let [lon,lat]=places[i],key=Math.floor(lat)*360+Math.floor(lon)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(i)
 }
}
function candidates(){
 if(zoom<5)return places.slice(0,zoom<2?500:5000)
 let angle=Math.asin(Math.min(1,Math.hypot(x,y)/r))*180/Math.PI
 let [lon,lat]=focusGeo
 let span=angle+Math.abs(lat)>=90?180:Math.asin(Math.sin(angle*Math.PI/180)/Math.cos(lat*Math.PI/180))*180/Math.PI
 let ids=[]
 for(let a=Math.floor(lat-angle);a<=lat+angle;a++)
 for(let b=Math.floor(lon-span);b<=Math.min(lon+span,Math.floor(lon-span)+359);b++){
   let cell=cells.get(a*360+wrap(b+180)-180)
   if(cell)for(let id of cell){
     if(zoom<12&&id>=40000)break
     ids.push(id)
   }
 }
 return ids.sort((a,b)=>a-b).map(i=>places[i])
}
function draw(){
if(!w)return
r=scale*zoom;proj.translate([x,y]).scale(r).rotate([-focusGeo[0],-focusGeo[1]])
ctx.clearRect(0,0,w,h)
for(let i=1;i<480;i++)circle((i*891.43)%w,(i*i*31.73)%h,i%7?.55:1,'#c7e9ff50')
ctx.shadowColor='#278eff';ctx.shadowBlur=drag||r>Math.hypot(x,y)?0:32;circle(x,y,r,'#0c294d');ctx.shadowBlur=0
ctx.save();ctx.clip()
if(field)weatherBitmap()
function shape(obj,stroke,fill,width){ctx.beginPath();path(obj);if(fill){ctx.fillStyle=fill;ctx.fill()}ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
shape(graticule,'#cfecff38',null,.65)
if(world){proj.precision(drag?2:.7);shape(world.land,'#d7faffbc','#06172e49',1);shape(world.borders,'#defaff7a',null,.65)}
if(field&&layer===4&&!drag){
ctx.strokeStyle='#ffffffa1';ctx.lineWidth=.9;ctx.beginPath()
let extent=Math.asin(Math.min(1,Math.hypot(x,y)/r))*180/Math.PI+3
for(let lat=-90;lat<90;lat+=2)if(Math.abs(lat-focusGeo[1])<extent)for(let lon=-180;lon<180;lon+=2){
if(extent+Math.abs(focusGeo[1])<90&&Math.abs(wrap(lon-focusGeo[0]+180)-180)>2*extent/Math.cos(focusGeo[1]*Math.PI/180))continue
let corners=[[lon,lat],[lon+2,lat],[lon+2,lat+2],[lon,lat+2]]
if(!corners.every(visible))continue
let vals=corners.map(p=>sample(...p,4))
for(let level=5*Math.ceil(Math.min(...vals)/5);level<=Math.max(...vals);level+=5){
let start=true
for(let m=0;m<4;m++){let n=(m+1)%4;if((vals[m]<level)===(vals[n]<level))continue
let f=(level-vals[m])/(vals[n]-vals[m]),p=proj(corners[m].map((v,i)=>v+(corners[n][i]-v)*f))
if(start)ctx.moveTo(...p);else ctx.lineTo(...p);start=!start}
}}
ctx.stroke()}
let shade=ctx.createRadialGradient(x-r*.28,y-r*.34,r*.12,x,y,r);['#ffffff0d','#05112412','#020d2799','#65d7ff83'].forEach((c,i)=>shade.addColorStop([0,.56,.967,1][i],c));circle(x,y,r,shade)
ctx.restore();ctx.strokeStyle='#9cdeffbd';ctx.lineWidth=1.4;ctx.stroke()
if(field&&layer===5)for(let b=1;b<10;b++)for(let a=0;a<24;a++){
let p=[a*15-180,b*15-75],v=at(a,b)[4],low=v<1013
if(!visible(p)||![-1,0,1].every(i=>[-1,0,1].every(j=>!i&&!j||(low?at(a+i,b+j)[4]>v:at(a+i,b+j)[4]<v))))continue
let [u,z]=proj(p);circle(u,z,17,low?'#a32959':'#164b98');ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 14px Arial';ctx.fillText(low?'L':'H',u,z+1);ctx.font='10px Arial';ctx.fillText(Math.round(v),u,z+12)}

if(!drag)previousLabels=[]
hits=[]
ctx.font='600 12px Segoe UI';ctx.textAlign='left';ctx.lineWidth=3;ctx.strokeStyle='#061327';ctx.fillStyle='white'
let [px,py]=proj(point)
let checked=0
for(let row of (drag&&zoom>=5?previousLabels:candidates())){
if(hits.length>=(drag?14:w<760?38:100)||++checked>3500)break
if(Math.abs(row[1]-focusGeo[1])>95/Math.max(1,zoom/3)||!visible(row))continue
let [u,v]=proj(row)
if(u<12||u>w-20||v<72||v>h-78||Math.hypot(u-x,v-y)>r*.94)continue
let name=placeName(row),end=u+ctx.measureText(name).width+8
if(end>w-5||visible(point)&&Math.abs(v-py+15)<38&&u<px+85&&end>px-85||hits.some(a=>Math.abs(a.v-v)<30&&u<a.end+14&&end>a.u-14))continue
if(!drag)previousLabels.push(row)
hits.push({u,v,end,row});circle(u,v,2.4,'white');ctx.strokeText(name,u+6,v+4);ctx.fillText(name,u+6,v+4)
}
if(visible(point)){
let [u,z]=proj(point);circle(u,z,13,'#6fffea50');circle(u,z,7,'white');circle(u,z,4,'#087a82');ctx.font='bold 13px Segoe UI';ctx.textAlign='center';let width=ctx.measureText(city).width+18;ctx.fillStyle='#061327eb';ctx.beginPath();ctx.roundRect(u-width/2,z-42,width,25,9);ctx.fill();ctx.fillStyle='white';ctx.fillText(city,u,z-25)}
if(!drag&&layer===0&&field){g.clearRect(0,0,w,h);g.drawImage(canvas,0,0)}
wind=[]
if(field&&layer===0&&!drag)for(let i=0;i<(w<760?420:1400);i++){
let a=x+Math.min(x,r)*(Math.random()*2-1),b=y+Math.min(y,r)*(Math.random()*2-1)
if(Math.hypot(a-x,b-y)>r*.97||a<0||b<0||a>w||b>h)continue
let [lon,lat]=proj.invert([a,b]);if(Math.abs(lat)>89)continue
let dx=sample(lon,lat,5),dy=sample(lon,lat,6),[u,v]=proj([lon+dx*.06/zoom/Math.cos(lat*Math.PI/180),lat+dy*.06/zoom]);wind.push([a,b,u-a,v-b,Math.random()])}
}
let lastWind=0
function animate(t){
if(wind.length&&t-lastWind>32){lastWind=t;ctx.clearRect(0,0,w,h);ctx.drawImage(surface,0,0);ctx.strokeStyle='#e3ffffb0';ctx.lineWidth=1;ctx.beginPath()
for(let [a,b,u,v,s] of wind){let f=((s+t/2500)%1-.5)*3;ctx.moveTo(a+u*f,b+v*f);ctx.lineTo(a+u*(f+.65),b+v*(f+.65))}ctx.stroke()}
requestAnimationFrame(animate)}

let hits=[],pending=false,previousLabels=[]
const fingers=new Map()
function gesture(){
let [[a,b],[c,d]=[a,b]]=[...fingers.values()]
return [(a+c)/2,(b+d)/2,Math.hypot(c-a,d-b)]
}
canvas.onpointerdown=e=>{
canvas.setPointerCapture(e.pointerId)
fingers.set(e.pointerId,[e.offsetX,e.offsetY])
drag={start:gesture(),geo:focusGeo,z:zoom,tap:fingers.size===1}
}
canvas.onpointermove=e=>{
if(!fingers.has(e.pointerId))return
fingers.set(e.pointerId,[e.offsetX,e.offsetY])
let [a,b,d]=gesture(),[u,v,span]=drag.start
if(drag.tap&&Math.hypot(a-u,b-v)<6)return
drag.tap=false
if(span)zoom=clamp(drag.z*d/span,.7,80)
focusGeo=[wrap(drag.geo[0]-(a-u)*57/(scale*zoom*Math.max(.1,Math.cos(drag.geo[1]*Math.PI/180)))+180)-180,clamp(drag.geo[1]+(b-v)*57/(scale*zoom),-90,90)]
if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;if(drag)draw()})}
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
if(!fingers.delete(e.pointerId))return
if(fingers.size){drag={start:gesture(),geo:focusGeo,z:zoom,tap:false};return}
let tap=drag.tap&&e.type==='pointerup'
drag=null
if(tap){
if(!$('drawer').hidden)return drawer(false)
let a=e.offsetX,b=e.offsetY,hit=hits.find(o=>a>=o.u-9&&a<=o.end+4&&Math.abs(o.v-b)<15)
if(hit)return select(hit.row.slice(0,2),placeName(hit.row))
if(visible(point)){let [u,v]=proj(point);if(Math.abs(a-u)<45&&b>=v-42&&b<=v+12)return drawer(true)}
if(Math.hypot(a-x,b-y)<r)return select(proj.invert([a,b]),T('Избрана точка','Selected point'))
}
draw()
}
function adjust(n){zoom=clamp(zoom*n,.7,80);draw()}
canvas.onwheel=e=>{e.preventDefault();adjust(e.deltaY<0?1.15:1/1.15)}
$('plus').onclick=()=>adjust(1.3);$('minus').onclick=()=>adjust(1/1.3);$('center').onclick=()=>{focusGeo=point;zoom=1;draw()}
window.onresize=resize;resize();layerSet(0);load();locate();globalData();requestAnimationFrame(animate)
json('world.json').then(o=>{world={land:topojson.feature(o,o.objects.land),borders:topojson.mesh(o,o.objects.countries,(a,b)=>a!==b)};draw()})
setInterval(()=>load(false),900000);setInterval(()=>{if(!gridStamp||Date.now()-gridStamp>=21600000)globalData()},900000)


async function names(){
for(let n of [0,1])try{let rows=await json('places'+n+'.json'),start=places.length;places=places.concat(rows);indexPlaces(start);draw()}catch(e){console.warn(e)}
}
names()


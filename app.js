/* Foto de campo · lógica de la app (cámara, GPS, sello, guardado, apariencia) */
{
const KEY='fotocampo.v1';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const root=document.documentElement;

const defaults={
 projects:[
  {id:'jun',name:'Juninguillo',fields:[{l:'Obra',v:'Creación del Sistema de Abastecimiento de Agua Potable Juninguillo',on:true},{l:'CUI',v:'2410964',on:true},{l:'Partida',v:'',on:true},{l:'Responsable',v:'Ing. Alex Tello Loayza',on:true},{l:'Nota',v:'',on:true}]},
  {id:'caf',name:'Cafetal',fields:[{l:'Proyecto',v:'Seguimiento de cafetal',on:true},{l:'Parcela',v:'',on:true},{l:'Punto',v:'',on:true},{l:'Observación',v:'',on:true}]},
  {id:'gen',name:'General',fields:[{l:'Proyecto',v:'Foto de campo',on:true},{l:'Nota',v:'',on:true}]}],
 active:'jun',auto:{fecha:true,geo:true,utm:true,alt:true,acc:false},geoFmt:'gms',
 style:{pos:'bl',size:'m',bg:.6,acc:'tema',logo:null},qual:'alta',loc:null,tema:'ejecutivo',textura:'flujo'};
let S;try{S=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){S={}}
for(const k in defaults)if(S[k]===undefined)S[k]=JSON.parse(JSON.stringify(defaults[k]));
if(!S.style.acc||S.style.acc==='#f5c400')S.style.acc='tema';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){try{const l=S.style.logo;S.style.logo=null;localStorage.setItem(KEY,JSON.stringify(S));S.style.logo=l}catch(_){}}};
const proj=()=>S.projects.find(p=>p.id===S.active)||S.projects[0];

let img=null,shotDate=null,outBlob=null,outURL=null,logoImg=null,fix=null;
const hist=[];

/* ---------- burbuja de avisos ---------- */
let tt=0;
function toast(t,kind=''){const b=$('toast');clearTimeout(tt);b.className='toast '+kind;$('toastTxt').textContent=t;b.hidden=false;
 if(kind!=='bad')tt=setTimeout(()=>b.hidden=true,kind==='ok'?4500:7000)}
$('toastX').onclick=()=>{$('toast').hidden=true};

/* ---------- coordenadas ---------- */
function utm(lat,lon){const a=6378137,f=1/298.257223563,k0=.9996,e2=f*(2-f),ep=e2/(1-e2);const z=Math.floor((lon+180)/6)+1,l0=((z-1)*6-177)*Math.PI/180,p=lat*Math.PI/180,l=lon*Math.PI/180;const s=Math.sin(p),c=Math.cos(p),t=Math.tan(p);const N=a/Math.sqrt(1-e2*s*s),T=t*t,C=ep*c*c,A=c*(l-l0);const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p));const E=k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)+5e5;let n=k0*(M+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720));if(lat<0)n+=1e7;return{z,h:lat<0?'S':'N',E,N:n}}
function gms(v,pos,neg){const a=Math.abs(v),d=Math.floor(a),m=Math.floor((a-d)*60),s=((a-d)*60-m)*60;return `${d}°${String(m).padStart(2,'0')}'${s.toFixed(1).padStart(4,'0')}"${v<0?neg:pos}`}
const geoText=L=>S.geoFmt==='dec'?`${L.lat.toFixed(6)}, ${L.lon.toFixed(6)}`:`${gms(L.lat,'N','S')}  ${gms(L.lon,'E','W')}`;
const utmText=L=>{const u=utm(L.lat,L.lon);return `${u.z}${u.h}  ${Math.round(u.E)} E  ${Math.round(u.N)} N`};

function setLoc(L,src){S.loc=L?{...L,src}:null;save();showLoc();render()}
function showLoc(){const L=S.loc;
 if(!L){['vLat','vLon','vAlt','vAcc'].forEach(i=>$(i).textContent='—');$('utmOut').innerHTML='UTM WGS84 · <b>—</b>';return}
 $('vLat').textContent=S.geoFmt==='dec'?L.lat.toFixed(6):gms(L.lat,'N','S');
 $('vLon').textContent=S.geoFmt==='dec'?L.lon.toFixed(6):gms(L.lon,'E','W');
 $('vAlt').textContent=L.alt!=null?Math.round(L.alt):'—';
 $('vAcc').textContent=L.acc!=null?'±'+Math.round(L.acc):'—';
 $('utmOut').innerHTML='UTM WGS84 · zona <b>'+esc(utmText(L))+'</b> · '+esc({gps:'GPS del equipo',foto:'GPS de la foto',manual:'coordenadas manuales'}[L.src]||'');
 if(document.activeElement!==$('coord'))$('coord').value=`${L.lat.toFixed(6)}, ${L.lon.toFixed(6)}`;
 if(document.activeElement!==$('alt'))$('alt').value=L.alt!=null?Math.round(L.alt):'';
 if(document.activeElement!==$('acc'))$('acc').value=L.acc!=null?Math.round(L.acc):''}
function gpsPill(cls,t){$('gps').className='gps '+cls;$('gpsTxt').textContent=t}
function gpsNow(quiet){return new Promise(res=>{
 if(!navigator.geolocation){quiet||toast('Este navegador no da acceso al GPS. Escribe o pega las coordenadas.','bad');return res(false)}
 navigator.geolocation.getCurrentPosition(p=>{fix={lat:p.coords.latitude,lon:p.coords.longitude,alt:p.coords.altitude,acc:p.coords.accuracy,t:Date.now()};setLoc(fix,'gps');quiet||toast(`Ubicación actualizada (±${Math.round(fix.acc)} m).`,'ok');res(true)},
  ()=>{quiet||toast('No se pudo leer el GPS. Activa la ubicación del equipo y da permiso al navegador para esta app.','bad');res(false)},{enableHighAccuracy:true,timeout:10000,maximumAge:15000})})}
$('gpsNow').onclick=()=>gpsNow(false);

/* ---------- EXIF ---------- */
function readExif(dataURL){try{if(!window.piexif)return{};const ex=piexif.load(dataURL),g=ex.GPS||{},r=v=>v[0]/v[1];let L=null;
 const la=g[piexif.GPSIFD.GPSLatitude],lo=g[piexif.GPSIFD.GPSLongitude];
 if(la&&lo){let lat=r(la[0])+r(la[1])/60+r(la[2])/3600,lon=r(lo[0])+r(lo[1])/60+r(lo[2])/3600;
  if(g[piexif.GPSIFD.GPSLatitudeRef]==='S')lat=-lat;if(g[piexif.GPSIFD.GPSLongitudeRef]==='W')lon=-lon;
  const al=g[piexif.GPSIFD.GPSAltitude];if(lat||lon)L={lat,lon,alt:al?r(al):null,acc:null}}
 const dt=(ex.Exif||{})[piexif.ExifIFD.DateTimeOriginal];let d=null;
 if(dt){const m=/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(dt);if(m)d=new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6])}
 return{L,d}}catch(e){return{}}}
const ascii=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\x20-\x7e\n]/g,'');
const rat=x=>{const a=Math.abs(x),d=Math.floor(a),m=Math.floor((a-d)*60),s=Math.round(((a-d)*60-m)*6000);return[[d,1],[m,1],[s,100]]};
const p2=n=>String(n).padStart(2,'0');
function exifStamp(dataURL,lines){if(!window.piexif)return dataURL;try{const z={'0th':{},Exif:{},GPS:{}},d=shotDate;
 const ds=`${d.getFullYear()}:${p2(d.getMonth()+1)}:${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
 z['0th'][piexif.ImageIFD.ImageDescription]=ascii(lines.join(' | ')).slice(0,1500);z['0th'][piexif.ImageIFD.Software]='Foto de campo';z['0th'][piexif.ImageIFD.Orientation]=1;
 z.Exif[piexif.ExifIFD.DateTimeOriginal]=ds;
 const L=S.loc;if(L){z.GPS[piexif.GPSIFD.GPSLatitudeRef]=L.lat<0?'S':'N';z.GPS[piexif.GPSIFD.GPSLatitude]=rat(L.lat);z.GPS[piexif.GPSIFD.GPSLongitudeRef]=L.lon<0?'W':'E';z.GPS[piexif.GPSIFD.GPSLongitude]=rat(L.lon);
  if(L.alt!=null){z.GPS[piexif.GPSIFD.GPSAltitudeRef]=L.alt<0?1:0;z.GPS[piexif.GPSIFD.GPSAltitude]=[Math.round(Math.abs(L.alt)*100),100]}}
 return piexif.insert(piexif.dump(z),dataURL)}catch(e){return dataURL}}
const fmtDate=d=>`${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;

/* ---------- sello ---------- */
function stampLines(){const P=proj(),out=[];let first=true;
 for(const f of P.fields){if(!f.on||!String(f.v).trim())continue;out.push(first?{t:f.v,b:true}:{t:`${f.l}: ${f.v}`});first=false}
 const L=S.loc,A=S.auto;
 if(A.fecha&&shotDate)out.push({t:'Fecha: '+fmtDate(shotDate),m:true});
 if(L&&A.geo)out.push({t:geoText(L),m:true});
 if(L&&A.utm)out.push({t:'UTM WGS84 '+utmText(L),m:true});
 if(L&&A.alt&&L.alt!=null)out.push({t:`Altitud: ${Math.round(L.alt)} m s.n.m.`,m:true});
 if(L&&A.acc&&L.acc!=null)out.push({t:`Precisión GPS: ±${Math.round(L.acc)} m`,m:true});
 return out}
const QMAX={max:4096,alta:3200,ligera:2048};
const stampAcc=()=>S.style.acc==='tema'?getComputedStyle(root).getPropertyValue('--accent').trim()||'#DCA54A':S.style.acc;
function fontOf(l,fs){return l.b?`600 ${fs*1.12}px Outfit, "Segoe UI", sans-serif`:l.m?`500 ${fs*.94}px "IBM Plex Mono", ui-monospace, monospace`:`500 ${fs}px "Public Sans", "Segoe UI", sans-serif`}
function draw(maxSide){const sc=Math.min(1,maxSide/Math.max(img.width,img.height)),W=Math.round(img.width*sc),H=Math.round(img.height*sc);
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');x.drawImage(img,0,0,W,H);
 const st=S.style,base=Math.min(W,H),fs=base*{s:.026,m:.034,l:.044}[st.size],pad=fs*.8,lh=fs*1.34,acc=stampAcc();
 const maxW=(W>H?W*.55:W*.9)-2*pad,lines=[];
 for(const l of stampLines()){x.font=fontOf(l,fs);let cur='';
  for(const w of String(l.t).split(/ (?! )/)){const t=cur?cur+' '+w:w;if(x.measureText(t).width>maxW&&cur){lines.push({...l,t:cur});cur=w}else cur=t}
  if(cur)lines.push({...l,t:cur})}
 let lgH=0,lgW=0;if(logoImg){lgH=fs*2.4;lgW=Math.min(maxW,logoImg.width*lgH/logoImg.height);lgH=lgW*logoImg.height/logoImg.width}
 if(!lines.length&&!logoImg)return cv;
 let tw=lgW;for(const l of lines){x.font=fontOf(l,fs);tw=Math.max(tw,x.measureText(l.t).width)}
 const bw=tw+2*pad,bh=2*pad+(lgH?lgH+pad*.6:0)+(lines.length?(lines.length-1)*lh+fs*1.2:0),m=base*.025;
 const bx=st.pos[1]==='l'?m:W-m-bw,by=st.pos[0]==='t'?m:H-m-bh,r=fs*.7;
 // cápsula curva: esquinas suaves y una más amplia, como las superficies de Control Contractual
 const rr=st.pos==='bl'?[r,r,r,r*2.6]:st.pos==='br'?[r,r,r*2.6,r]:st.pos==='tl'?[r*2.6,r,r,r]:[r,r*2.6,r,r];
 x.save();x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=fs*.9;x.shadowOffsetY=fs*.3;
 x.fillStyle=`rgba(12,15,22,${st.bg})`;x.beginPath();x.roundRect?x.roundRect(bx,by,bw,bh,rr):x.rect(bx,by,bw,bh);x.fill();x.restore();
 x.fillStyle=acc;x.fillRect(bx+pad,by+pad*.45,Math.min(bw-2*pad,fs*2.6),fs*.13);
 let y=by+pad;if(logoImg){x.drawImage(logoImg,bx+pad,y,lgW,lgH);y+=lgH+pad*.6}
 x.textBaseline='top';x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=fs*.15;
 for(const l of lines){x.font=fontOf(l,fs);x.fillStyle=l.b?acc:'#fff';x.fillText(l.t,bx+pad,y+(l.m?fs*.04:0));y+=lh}
 return cv}
function toBlob(cv,q){return new Promise(r=>{try{const d=exifStamp(cv.toDataURL('image/jpeg',q),stampLines().map(l=>l.t)),bin=atob(d.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);r(new Blob([u],{type:'image/jpeg'}))}catch(e){cv.toBlob(r,'image/jpeg',q)}})}
let rt=0;function render(){clearTimeout(rt);rt=setTimeout(renderNow,120)}
async function renderNow(){if(!img)return;
 try{await Promise.all(['600 20px Outfit','500 20px "Public Sans"','500 20px "IBM Plex Mono"'].map(f=>document.fonts.load(f)))}catch(e){}
 outBlob=await toBlob(draw(QMAX[S.qual]),.9);if(outURL)URL.revokeObjectURL(outURL);outURL=URL.createObjectURL(outBlob);
 $('stage').innerHTML=`<img alt="Foto con sello de datos" src="${outURL}">`;$('dl').disabled=false;$('toDrive').disabled=false}
const slug=s=>ascii(s).replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'foto';
const fname=()=>{const d=shotDate;return `${d.getFullYear()}${p2(d.getMonth()+1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}_${slug(proj().name)}.jpg`};

/* ---------- foto ---------- */
async function onFile(f){if(!f)return;toast('Procesando foto…');
 const dataURL=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});
 const ex=readExif(dataURL);shotDate=ex.d||new Date(f.lastModified||Date.now());
 try{img=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){img=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=dataURL})}
 if(fix&&Date.now()-fix.t<120000){setLoc(fix,'gps');toast(`Foto lista · GPS ±${Math.round(fix.acc)} m.`,'ok')}
 else if(ex.L){setLoc(ex.L,'foto');toast('Foto lista · ubicación leída de la foto.','ok')}
 else if(await gpsNow(true))toast('Foto lista · ubicación del GPS.','ok');
 else if(S.loc){S.loc.src='manual';showLoc();render();toast('Sin GPS: se usaron las últimas coordenadas. Revísalas en «Ubicación».')}
 else{render();toast('Sin GPS. Pega las coordenadas en «Ubicación» y el sello se actualiza.','bad')}}
$('cam').onchange=e=>{onFile(e.target.files[0]);e.target.value=''};
$('gal').onchange=e=>{onFile(e.target.files[0]);e.target.value=''};

/* ---------- guardar y enviar ---------- */
function addHist(n,st){hist.unshift({name:n,url:URL.createObjectURL(outBlob),st});
 $('hist').innerHTML=hist.map(h=>`<div class="it"><img alt="" src="${h.url}"><div><b>${esc(h.name)}</b><span>${esc(h.st)}</span></div></div>`).join('');
 $('histSub').textContent=hist.length===1?'1 foto':hist.length+' fotos'}
function saveLocal(){if(!outBlob)return;const n=fname(),a=document.createElement('a');a.href=outURL;a.download=n;document.body.appendChild(a);a.click();a.remove();addHist(n,'Guardada en Descargas');toast('Foto guardada en la carpeta Descargas.','ok')}
$('dl').onclick=saveLocal;
$('toDrive').onclick=async()=>{if(!outBlob)return;const n=fname(),f=new File([outBlob],n,{type:'image/jpeg'});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:n});addHist(n,'Enviada');toast(`En Drive elige la carpeta Fotos de campo › ${proj().name} y pulsa Guardar.`,'ok')}catch(e){if(e.name!=='AbortError')toast('No se pudo abrir el menú para compartir. Usa «Guardar en el equipo».','bad')}}
 else{saveLocal();toast('Este navegador no permite compartir archivos: la foto se guardó en Descargas para subirla a Drive.')}};

/* ---------- proyecto y campos ---------- */
function drawProj(){$('projs').innerHTML=S.projects.map(p=>`<button class="chip" type="button" aria-pressed="${p.id===S.active}" data-p="${esc(p.id)}">${esc(p.name)}</button>`).join('');
 $('projs').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{S.active=b.dataset.p;save();drawProj();render()});
 const P=proj();$('projSub').textContent='Activo: '+P.name;
 $('fields').innerHTML=P.fields.map((f,i)=>`<div class="row"><span class="sw-chk"><input type="checkbox" aria-label="Mostrar ${esc(f.l)}" data-i="${i}" data-k="on" ${f.on?'checked':''}></span><span class="st"><input type="text" class="lb" aria-label="Nombre del campo" data-i="${i}" data-k="l" value="${esc(f.l)}"><input type="text" aria-label="Valor" placeholder="Vacío: no se muestra" data-i="${i}" data-k="v" value="${esc(f.v)}"></span><button class="x" type="button" aria-label="Quitar campo" data-x="${i}">×</button></div>`).join('');
 $('fields').querySelectorAll('input').forEach(n=>n.oninput=()=>{const f=P.fields[+n.dataset.i];f[n.dataset.k]=n.type==='checkbox'?n.checked:n.value;save();render()});
 $('fields').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{P.fields.splice(+b.dataset.x,1);save();drawProj();render()})}
$('addField').onclick=()=>{proj().fields.push({l:'Campo',v:'',on:true});save();drawProj()};
$('addProj').onclick=()=>{const n=$('newName').value.trim();if(!n){$('newName').focus();return}
 const id='p'+Date.now().toString(36);S.projects.push({id,name:n,fields:[{l:'Proyecto',v:n,on:true},{l:'Nota',v:'',on:true}]});S.active=id;$('newName').value='';save();drawProj();render();toast(`Proyecto «${n}» creado.`,'ok')};
let delArm=0;$('delProj').onclick=()=>{if(S.projects.length<2){toast('Debe quedar al menos un proyecto.');return}
 if(Date.now()-delArm>4000){delArm=Date.now();$('delProj').textContent='Pulsa de nuevo';return}
 S.projects=S.projects.filter(p=>p.id!==S.active);S.active=S.projects[0].id;$('delProj').textContent='Eliminar proyecto';save();drawProj();render()};

/* ---------- ajustes del sello ---------- */
function seg(id,opts,get,set,after){const el=$(id);const d=()=>{el.innerHTML=opts.map(([v,t])=>`<button type="button" aria-pressed="${get()===v}" data-v="${v}">${t}</button>`).join('');el.querySelectorAll('button').forEach(b=>b.onclick=()=>{set(b.dataset.v);save();d();after&&after();render()})};d()}
seg('geoFmt',[['gms','Grados ° \' "'],['dec','Decimal']],()=>S.geoFmt,v=>S.geoFmt=v,showLoc);
seg('pos',[['tl','Arriba izq.'],['tr','Arriba der.'],['bl','Abajo izq.'],['br','Abajo der.']],()=>S.style.pos,v=>S.style.pos=v);
seg('size',[['s','Pequeña'],['m','Mediana'],['l','Grande']],()=>S.style.size,v=>S.style.size=v);
seg('qual',[['max','Máxima'],['alta','Alta'],['ligera','Ligera']],()=>S.qual,v=>S.qual=v);
const ACC=[['tema','Del tema'],['#ffffff','Blanco'],['#f5c400','Amarillo'],['#ff8a3d','Naranja'],['#6fe08f','Verde']];
function drawAcc(){$('accs').innerHTML=ACC.map(([c,n])=>c==='tema'?`<button class="chip" type="button" aria-pressed="${S.style.acc===c}" data-c="${c}">${n}</button>`:`<button class="swc" type="button" style="background:${c}" aria-label="${n}" aria-pressed="${S.style.acc===c}" data-c="${c}"></button>`).join('');
 $('accs').querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{S.style.acc=b.dataset.c;save();drawAcc();render()})}
const AUT=[['fecha','Fecha y hora'],['geo','Coordenadas geográficas'],['utm','Coordenadas UTM (WGS84)'],['alt','Altitud'],['acc','Precisión del GPS']];
$('autos').innerHTML=AUT.map(([k,t])=>`<label class="chk"><input type="checkbox" data-a="${k}" ${S.auto[k]?'checked':''}>${t}</label>`).join('');
$('autos').querySelectorAll('[data-a]').forEach(n=>n.onchange=()=>{S.auto[n.dataset.a]=n.checked;save();render()});
$('bg').value=S.style.bg;$('bg').oninput=e=>{S.style.bg=+e.target.value;save();render()};
$('coord').oninput=e=>{const m=e.target.value.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/);if(!m)return;const lat=+m[1].replace(',','.'),lon=+m[2].replace(',','.');
 if(Math.abs(lat)>90||Math.abs(lon)>180)return;setLoc({lat,lon,alt:S.loc?S.loc.alt:null,acc:null},'manual')};
$('alt').oninput=e=>{if(!S.loc)return;S.loc.alt=e.target.value===''?null:+e.target.value;save();showLoc();render()};
$('acc').oninput=e=>{if(!S.loc)return;S.loc.acc=e.target.value===''?null:+e.target.value;save();showLoc();render()};
function loadLogo(){logoImg=null;if(!S.style.logo)return;const i=new Image();i.onload=()=>{logoImg=i;render()};i.src=S.style.logo}
$('logoIn').onchange=e=>{const f=e.target.files[0];if(!f)return;const i=new Image();i.onload=()=>{const c=document.createElement('canvas'),k=Math.min(1,400/Math.max(i.width,i.height));c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);S.style.logo=c.toDataURL('image/png');save();loadLogo();toast('Logo agregado al sello.','ok')};i.src=URL.createObjectURL(f)};
$('logoOff').onclick=()=>{S.style.logo=null;save();loadLogo();render()};

/* ---------- apariencia: 5 temas y texturas ---------- */
const TEMAS=[['ejecutivo','Ejecutivo','#121723','#2B3852','#DCA54A'],['marfil','Marfil','#DDD8CF','#FFFFFF','#9A6A1E'],['selva','Selva','#0F1A16','#24402F','#9BD36A'],['acero','Acero','#14181C','#2E3740','#4CC9E0'],['arcilla','Arcilla','#E3D4C4','#FFFBF6','#B5532A']];
const HEX='M32 3 L58 18 L58 48 L32 63 L6 48 L6 18 Z';
function drawTemas(){$('temas').innerHTML=TEMAS.map(([k,n,bg,sh,ac])=>`<button class="tema" type="button" aria-pressed="${S.tema===k}" data-t="${k}"><svg viewBox="0 0 64 66" aria-hidden="true"><path d="${HEX}" fill="${bg}"/><path d="M32 13 L49 23 L49 43 L32 53 L15 43 L15 23 Z" fill="${sh}"/><circle cx="32" cy="33" r="7" fill="${ac}"/><path class="ring" d="${HEX}" fill="none" stroke="rgba(128,128,128,.35)" stroke-width="1.5"/></svg>${n}</button>`).join('');
 $('temas').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{S.tema=b.dataset.t;save();applyLook();drawTemas();drawTex();render()})}
const TEX=[['flujo','Flujo','<path d="M-4 60 C 20 40 30 20 64 8"/><path d="M-4 66 C 26 48 36 30 64 20"/><path d="M10 70 C 34 56 44 40 70 34"/>'],
 ['panal','Panal','<path d="M16 4 L30 12 L30 28 L16 36 L2 28 L2 12 Z M44 4 L58 12 L58 28 L44 36 L30 28 M30 28 L30 44 L16 52 L2 44 L2 28 M30 44 L44 52 L58 44 L58 28 M16 52 L16 64 M44 52 L44 64"/>'],
 ['celosia','Celosía','<path d="M0 0 L60 60 M20 0 L60 40 M40 0 L60 20 M0 20 L40 60 M0 40 L20 60 M60 0 L0 60 M40 0 L0 40 M20 0 L0 20 M60 20 L20 60 M60 40 L40 60"/>'],
 ['topo','Curvas de nivel','<path d="M30 14 C 46 12 52 26 46 38 C 40 50 18 50 14 36 C 10 22 18 15 30 14 Z"/><path d="M30 6 C 54 4 62 26 54 44 C 46 60 14 60 6 40 C 0 20 12 7 30 6 Z"/><path d="M30 22 C 38 21 41 28 38 33 C 35 39 24 39 22 32 C 20 26 24 22 30 22 Z"/>'],
 ['lisa','Lisa','']];
function drawTex(){$('texs').innerHTML=TEX.map(([k,n,svg])=>`<button class="texb" type="button" aria-pressed="${S.textura===k}" data-x="${k}"><span><svg viewBox="0 0 60 60" aria-hidden="true">${svg}</svg></span>${n}</button>`).join('');
 $('texs').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{S.textura=b.dataset.x;save();applyLook();drawTex()})}
function applyLook(){root.dataset.tema=S.tema;root.dataset.textura=S.textura;
 const t=TEMAS.find(x=>x[0]===S.tema);const m=document.querySelector('meta[name=theme-color]');if(m&&t)m.content=t[2]}
// curvas de nivel generadas una vez: tres cerros con anillos irregulares
(function topo(){const g=[];const hills=[[1180,220,9],[1450,620,7],[300,860,6]];
 for(const [cx,cy,n] of hills)for(let k=1;k<=n;k++){const R=k*46,pts=[];for(let a=0;a<=48;a++){const t=a/48*Math.PI*2,w=1+.13*Math.sin(3*t+k*.7+cx)+.08*Math.sin(5*t+cy);pts.push([cx+Math.cos(t)*R*1.35*w,cy+Math.sin(t)*R*w])}
  g.push(`<path class="${k%4===0?'k':''}" d="M${pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L')} Z"/>`)}
 $('topo').innerHTML=g.join('')})();
$('apaBtn').onclick=()=>{const d=$('apa');d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})};

drawProj();drawAcc();drawTemas();drawTex();applyLook();showLoc();loadLogo();

/* ---------- GPS en vivo y modo sin conexión ---------- */
if(navigator.geolocation){navigator.geolocation.watchPosition(p=>{fix={lat:p.coords.latitude,lon:p.coords.longitude,alt:p.coords.altitude,acc:p.coords.accuracy,t:Date.now()};
  gpsPill(fix.acc<=15?'ok':'warn',`GPS ±${Math.round(fix.acc)} m`);
  if(!img&&(!S.loc||S.loc.src!=='manual')){S.loc={...fix,src:'gps'};save();showLoc()}},
 ()=>gpsPill('bad','GPS sin permiso'),{enableHighAccuracy:true,maximumAge:10000,timeout:60000})}
else gpsPill('bad','Sin GPS');
// botón de instalación propio: aparece cuando el navegador permite instalar la app
let instEv=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;$('instBtn').hidden=false});
$('instBtn').onclick=async()=>{if(!instEv)return;instEv.prompt();const r=await instEv.userChoice.catch(()=>null);instEv=null;$('instBtn').hidden=true;if(r&&r.outcome==='accepted')toast('App instalada: búscala en tu pantalla de inicio como «Foto campo».','ok')};
addEventListener('appinstalled',()=>{$('instBtn').hidden=true});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}

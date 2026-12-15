// Cliente sin frameworks: mapa, formularios y llamadas JSON al servidor.
const $ = id => document.getElementById(id), csrf = document.querySelector('meta[name=csrf]').content;
let user = null, current = null, pick = null, center = null, busy = false;
const status = t => $('status').textContent = t;
async function api(path, method = 'GET', data, signal) {
    const r = await fetch('/api/' + path, { method, signal, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, ...(data ? { body: JSON.stringify(data) } : {}) });
    const j = await r.json();
    if (!r.ok)
        throw Error(j.error || 'Error del servidor');
    return j;
}
const icons = {
    'Colegio': ['#AE91FF', 'M3 21V10l9-7 9 7v11H3 M9 21v-6h6v6 M12 7v4 M10 9h4'],
    'Universidad': ['#AE91FF', 'M2 9l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 9v8'],
    'Instituto': ['#AE91FF', 'M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3z M12 7v14'],
    'Parque': ['#76FFE0', 'M12 2l-6 8h3l-5 7h16l-5-7h3z M12 17v5'],
    'Plaza': ['#76FFE0', 'M3 20h18 M5 17h14l-2 3H7z M12 17V5 M5 12q0-7 7-7 7 0 7 7 M9 12q0-5 3-7 3 2 3 7'],
    'Hospital': ['#FF765C', 'M8 3h8v5h5v8h-5v5H8v-5H3V8h5z'],
    'Clínica': ['#FF765C', 'M8 3h8v5h5v8h-5v5H8v-5H3V8h5z'],
    'Farmacia': ['#FF765C', 'M5 19a5 5 0 0 1 0-7l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7 0 M9 9l6 6'],
    'Mercado': ['#D7FF00', 'M2 4h3l3 12h11l3-9H6 M9 21h.1 M18 21h.1'],
    'Supermercado': ['#D7FF00', 'M2 4h3l3 12h11l3-9H6 M9 21h.1 M18 21h.1'],
    'Banco': ['#FFD166', 'M2 8l10-5 10 5z M5 10v9 M12 10v9 M19 10v9 M2 21h20'],
    'Municipalidad': ['#FFD166', 'M2 8l10-5 10 5z M5 10v9 M12 10v9 M19 10v9 M2 21h20'],
    'Grifo': ['#FFAA55', 'M3 21V3h10v18 M3 10h10 M13 12h3v6a2 2 0 0 0 4 0V9l-3-3 M2 21h13'],
    'Templo': ['#FFD166', 'M12 2v6 M9 5h6 M4 21V12l8-5 8 5v9z M10 21v-6h4v6'],
    'Terminal': ['#FFAA55', 'M4 17V5q8-4 16 0v12z M4 11h16 M7 17v4 M17 17v4 M7 14h1 M16 14h1'],
    'Biblioteca': ['#AE91FF', 'M3 4h5v16H3z M10 4h5v16h-5z M17 5l4-1 3 15-4 1z'],
    'Comisaría': ['#8BCBFF', 'M12 2l9 4v7q-2 6-9 9-7-3-9-9V6z M8 12l3 3 5-6'],
    'Centro deportivo': ['#76FFE0', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M2 12h20 M12 2v20'],
    'Zona de juegos': ['#76FFE0', 'M3 21l5-17h8l5 17 M8 4h8 M10 4v10h4V4 M9 14h6'],
    'Club nocturno': ['#FF91D7','M9 18V5l12-3v13 M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0 M21 15a3 2 0 1 1-6 0 3 2 0 1 1 6 0'],
    'Restaurante': ['#FFD166','M4 3v8h6V3 M7 11v10 M18 3v18 M18 3q-6 5 0 10'],
    'Hotel': ['#8BCBFF','M3 21V4h18v17 M7 8h3 M14 8h3 M7 12h3 M14 12h3 M10 21v-5h4v5'],
    'Cementerio': ['#D5DBD0','M12 3v18 M6 9h12 M4 21h16'],
    'Playa': ['#8BCBFF', 'M2 8q5-5 10 0t10 0 M2 14q5-5 10 0t10 0 M2 20q5-5 10 0t10 0']
};
const selected = {};
let localPlaces = [], popup = null, rotating = false;
const cfg = JSON.parse(document.getElementById('map-config').textContent);
const ll = p => [p[1],p[0]];
const map = new maplibregl.Map({container:'map',style:cfg.style,center:[-71.34,-17.64],zoom:13,minZoom:2,maxZoom:19,maxPitch:0,pixelRatio:Math.max(1.5,Math.min(2,window.devicePixelRatio||1)),fadeDuration:0,dragRotate:false,touchPitch:false});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
const controlPaths = {rotate:'M20 11a8 8 0 1 0-2 7 M20 4v7h-7', north:'M12 21V3 M5 10l7-7 7 7'};
const controls={onAdd(){
    const el=document.createElement('div');
    el.className='maplibregl-ctrl maplibregl-ctrl-group trip-orientation-controls';
    for(const [key,title,fn] of [['rotate','Activar rotación',()=>{rotating=!rotating; if(rotating) map.dragPan.disable();else map.dragPan.enable(); el.firstChild.setAttribute('aria-pressed',String(rotating));}],['north','Restablecer norte',()=>map.setBearing(0)]]){
        const b=document.createElement('button'); b.type='button'; b.title=title; b.setAttribute('aria-label',title);
        if(key==='rotate') b.setAttribute('aria-pressed','false');
        b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter"><path d="${controlPaths[key]}"/></svg>`;
        b.onclick=fn;el.append(b);
    }return el;
},onRemove(){}};
map.addControl(controls,'top-left');
let drag=null; const canvas=map.getCanvas();
canvas.addEventListener('pointerdown',e=>{if(rotating){drag={x:e.clientX,b:map.getBearing()};canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('pointermove',e=>{if(drag)map.setBearing(drag.b+(e.clientX-drag.x)*.5);});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>drag=null);
let poiLayers=[], hover=null, pendingRoute=null;
const empty=()=>({type:'FeatureCollection',features:[]});
function category(p){const s=String(p.subclass||p.class||p.type||'').toLowerCase();return ({school:'Colegio',university:'Universidad',college:'Instituto',hospital:'Hospital',clinic:'Clínica',pharmacy:'Farmacia',park:'Parque',square:'Plaza',marketplace:'Mercado',supermarket:'Supermercado',place_of_worship:'Templo',church:'Templo',restaurant:'Restaurante',hotel:'Hotel',fuel:'Grifo',police:'Comisaría',bank:'Banco',library:'Biblioteca',nightclub:'Club nocturno',bus_station:'Terminal',cemetery:'Cementerio',beach:'Playa'})[s]||'Lugar';}
function item(f){const p=f.properties||{},n=p['name:es']||p.name||p.name_en||p['name:latin'];if(!n||f.geometry.type!=='Point')return null;const [lon,lat]=f.geometry.coordinates;return {name:String(n),lat,lon,category:category(p)};}
function hit(pt){if(!poiLayers.length)return null;return map.queryRenderedFeatures([[pt.x-10,pt.y-10],[pt.x+10,pt.y+10]],{layers:poiLayers}).map(item).find(Boolean);}
function closePopup(){popup?.remove();popup=null;}
function openMenu(p){closePopup();popup=new maplibregl.Popup({closeOnClick:false,offset:12}).setLngLat([p.lon,p.lat]).setDOMContent(pointMenu(p.name,[p.lat,p.lon],p.category)).addTo(map);}
function syncPlaces(){if(!poiLayers.length)return;localPlaces=map.queryRenderedFeatures({layers:poiLayers}).map(item).filter(Boolean);}
map.on('load',()=>{poiLayers=map.getStyle().layers.filter(l=>l.type==='symbol'&&(/poi|point.of.interest/i.test(l.id)||/poi/i.test(l['source-layer']||''))).map(l=>l.id); for(const id of poiLayers){if(map.getLayoutProperty(id,'icon-image')!=null)map.setLayoutProperty(id,'icon-size',1);} map.addSource('trip-route',{type:'geojson',data:empty()});map.addLayer({id:'trip-route',type:'line',source:'trip-route',paint:{'line-color':'#d7ff00','line-width':5}});if(pendingRoute)map.getSource('trip-route').setData(pendingRoute);syncPlaces();status(poiLayers.length?'Mapa vectorial listo.':'Mapa listo; el estilo no contiene capas POI reconocidas.');});
map.on('idle',syncPlaces);
map.on('error',e=>status('Error de mapa: '+(e.error?.message||'servicio no disponible')));
// v34: modificar exclusivamente la capa original, sin marcadores ni capas duplicadas.
let activeHover=null, pointerFrame=0, latestPoint=null, animTimer=0, glowSerial=0;
let hoverReady=false;
const hoverPreparedLayers=new Set();
const palette={school:'#54e5f2',college:'#54e5f2',university:'#54e5f2',hospital:'#ff5265',clinic:'#ff5265',pharmacy:'#ff5265',park:'#a4f52c',square:'#a4f52c',restaurant:'#ffb36b',cafe:'#ffb36b',fast_food:'#ffb36b',food:'#ffb36b',hotel:'#e99aff',guest_house:'#e99aff',bank:'#ffda58',atm:'#ffda58',marketplace:'#e7ba91',supermarket:'#e7ba91',shop:'#e7ba91',fuel:'#52a8ff',bus_station:'#52a8ff',place_of_worship:'#c6a0ff',church:'#c6a0ff',townhall:'#d1d9e4',government:'#d1d9e4',nightclub:'#ff65d4'};
function poiColor(p){return palette[String(p.subclass||'').toLowerCase()]||palette[String(p.class||'').toLowerCase()]||palette[String(p.type||'').toLowerCase()]||'#d1d9e4';}
const colorExpression=['type','class','subclass'].reduce((fallback,k)=>['match',['downcase',['to-string',['coalesce',['get',k],'']]],...Object.entries(palette).flat(),fallback],'#d1d9e4');
function prepareColors(){
    for(const id of poiLayers){
        const l=map.getStyle().layers.find(x=>x.id===id);
        if(l?.layout?.['text-field']!=null)map.setPaintProperty(id,'text-color',colorExpression);
        if(l?.layout?.['icon-image']!=null)map.setPaintProperty(id,'icon-color',colorExpression);
    }
}
map.on('load',()=>{prepareColors(); normalizeSprites();});
// v44: normalize sprite artwork itself, independently of style expressions.
function normalizeSprites(){
    const names=map.listImages().slice();
    const replacements=new Map();

    const ratio=6, side=192, target=132;
    for(const name of names){
        const im=map.style?.imageManager?.getImage(name), d=im?.data;
        if(!d?.width||!d?.height||d.data?.length!==d.width*d.height*4)continue;
        let x0=d.width,y0=d.height,x1=-1,y1=-1;
        const threshold=im.sdf?128:45;
        for(let y=0;y<d.height;y++)for(let x=0;x<d.width;x++)if(d.data[(y*d.width+x)*4+3]>=threshold){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
        if(x1<0)continue;
        const scale=target/Math.max(x1-x0+1,y1-y0+1);
        const src=document.createElement('canvas');src.width=d.width;src.height=d.height;
        const ctx=src.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(d.data),d.width,d.height),0,0);
        const dst=document.createElement('canvas');dst.width=dst.height=side;
        const out=dst.getContext('2d');out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
        out.drawImage(src,(side-(x1-x0+1)*scale)/2-x0*scale,(side-(y1-y0+1)*scale)/2-y0*scale,d.width*scale,d.height*scale);
        const key='trip-uniform-'+name;
        try{map.addImage(key,out.getImageData(0,0,side,side),{pixelRatio:ratio,sdf:!!im.sdf});replacements.set(name,key);

        }catch(e){console.warn('Sprite uniforme',name,e);}
    }
    // Rewrite image-valued branches, retaining original fallbacks and zoom rules.
    function rename(v){
        if(typeof v==='string'){
            if(!v.includes('{'))return replacements.get(v)||v;
            v=['concat',...v.split(/(\{[^}]+\})/).filter(Boolean).map(x=>x.startsWith('{')?['to-string',['get',x.slice(1,-1)]]:x)];
        }
        if(!Array.isArray(v))return v;
        if(v[0]==='image')return ['image',rename(v[1])];
        if(v[0]==='coalesce')return ['coalesce',...v.slice(1).map(rename)];
        if(v[0]==='case')return v.map((x,i)=>i>0&&(i%2===0||i===v.length-1)?rename(x):x);
        if(v[0]==='match')return v.map((x,i)=>i>=3&&(i%2===1||i===v.length-1)?rename(x):x);
        if(v[0]==='step')return v.map((x,i)=>i>=2&&i%2===0?rename(x):x);
        return replacements.size?['match',['to-string',v],...[...replacements].flat(),['to-string',v]]:v;
    }
    for(const id of poiLayers){
        let image=map.getLayoutProperty(id,'icon-image');if(image==null)continue;
        try{if(typeof image==='object'&&!Array.isArray(image))image=legacyExpression(image);
            map.setLayoutProperty(id,'icon-image',rename(image));
            map.setLayoutProperty(id,'icon-size',1);
        }catch(e){console.warn('Normalización POI',id,e);}
    }
    window.tripSpriteStats=()=>({originals:names.length,normalized:replacements.size,targetPixels:target/ratio});
}
// Raster glow uses the original alpha silhouette, not a circular spot.
const glowCache=new Map();
function rasterGlowImage(name,color){
    const key=name+'|'+color;if(glowCache.has(key))return glowCache.get(key);
    const im=map.style?.imageManager?.getImage(name),d=im?.data;if(!d?.width||!d?.height)return null;
    const ratio=im.pixelRatio||1,pad=Math.ceil(12*ratio),w=d.width+2*pad,h=d.height+2*pad;
    const mask=document.createElement('canvas');mask.width=d.width;mask.height=d.height;
    const m=mask.getContext('2d');m.putImageData(new ImageData(new Uint8ClampedArray(d.data),d.width,d.height),0,0);
    m.globalCompositeOperation='source-in';m.fillStyle=color;m.fillRect(0,0,d.width,d.height);
    const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
    ctx.filter=`blur(${3.2*ratio}px)`;ctx.globalAlpha=.65;ctx.drawImage(mask,pad,pad);ctx.drawImage(mask,pad,pad);
    ctx.filter=`blur(${1.6*ratio}px)`;ctx.globalAlpha=.8;ctx.drawImage(mask,pad,pad);
    const id='trip-neon-raster-'+glowCache.size;map.addImage(id,ctx.getImageData(0,0,w,h),{pixelRatio:ratio});glowCache.set(key,id);return id;
}
function spriteName(f){try{const l=map.style.getLayer(f.layer.id);const v=l.layout.get('icon-image').evaluate(f,{},map.listImages());return typeof v==='string'?v:v?.name;}catch(e){const v=f.layer.layout?.['icon-image'];return typeof v==='string'&&!v.includes('{')?v:null;}}
function visiblePOI(f){if(!item(f)||!poiLayers.includes(f.layer.id))return false;const l=map.getLayer(f.layer.id);if(!l||map.getLayoutProperty(f.layer.id,'visibility')==='none')return false;const z=map.getZoom();return z>=(l.minzoom??0)&&z<(l.maxzoom??24);}
function samePoint(a,b){return a.layer.id===b.layer.id&&JSON.stringify(a.geometry.coordinates)===JSON.stringify(b.geometry.coordinates)&&item(a)?.name===item(b)?.name;}

const nativeStats={updates:0,totalMs:0,maxMs:0,unsupported:0,hits:0,lastError:null};
map.on('error',e=>{nativeStats.lastError=e.error?.message||String(e.error);});
window.tripHoverStats=()=>({...nativeStats,meanMs:nativeStats.totalMs/Math.max(1,nativeStats.updates)});
function scaledSize(value, scale) {
    if (typeof value === 'number') return value * scale;
    if (Array.isArray(value)) {
        // Las expresiones de cámara deben conservar zoom en el nivel superior.
        if (value[0] === 'interpolate' || value[0] === 'interpolate-hcl' || value[0] === 'interpolate-lab') {
            return value.map((v,i) => i >= 4 && i % 2 === 0 ? scaledSize(v,scale) : v);
        }
        if (value[0] === 'step') return value.map((v,i) => i >= 2 && i % 2 === 0 ? scaledSize(v,scale) : v);
        return ['*', value, scale];
    }
    if (value && Array.isArray(value.stops)) return {...value, stops:value.stops.map(([z,v])=>[z,scaledSize(v,scale)]), ...(typeof value.default==='number'?{default:value.default*scale}:{})};
    return scale;
}
function neonColor(value){
    const ctx=document.createElement('canvas').getContext('2d');
    if(value && typeof value.r==='number') value=`rgb(${Math.round(value.r*255)},${Math.round(value.g*255)},${Math.round(value.b*255)})`;
    ctx.fillStyle='#b8d8e8'; if(typeof value==='string')ctx.fillStyle=value;
    ctx.fillRect(0,0,1,1); const [r,g,b]=ctx.getImageData(0,0,1,1).data;
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b);
    if(hi-lo<12)return `rgb(${r},${g},${b})`;
    return `rgb(${[r,g,b].map(x=>Math.round(35+220*(x-lo)/(hi-lo))).join(',')})`;
}

function expressionFilter(f){if(!Array.isArray(f))return f;const [op,k,...v]=f;if(['all','any','none'].includes(op))return op==='none'?['!', ['any',...f.slice(1).map(expressionFilter)]]:[op,...f.slice(1).map(expressionFilter)];if(typeof k!=='string')return f;const get=k==='$id'?['id']:k==='$type'?['geometry-type']:['get',k];if(['==','!=','>','>=','<','<='].includes(op))return [op,get,v[0]];if(op==='in'||op==='!in'){const x=['in',get,['literal',v]];return op==='in'?x:['!',x];}if(op==='has'||op==='!has')return op==='has'?['has',k]:['!',['has',k]];return f;}
function nativeMatch(f){
    if(typeof f.id==='string'||Number.isSafeInteger(f.id)) return ['==',['id'],f.id];
    const p=f.properties||{};
    const keys=['name:es','name','name_en','name:latin','class','subclass','type','rank','osm_id','wikidata'];
    const clauses=keys.filter(k=>typeof p[k]==='string'||typeof p[k]==='number').map(k=>['==',['get',k],p[k]]);
    if(!clauses.length)return null;
    // Reject ambiguous matches among currently rendered points.
    const peers=map.queryRenderedFeatures({layers:[f.layer.id]}).filter(g=>keys.every(k=>p[k]===g.properties?.[k]));
    const locations=new Set(peers.map(g=>JSON.stringify(g.geometry.coordinates.map(v=>Math.round(v*1e5)))));
    if(locations.size>1)return null;
    return ['all',...clauses];
}
function legacyExpression(v){
    if(!v||!Array.isArray(v.stops)||!v.stops.length)throw Error('Función de estilo no reconocida');
    const stops=v.stops, input=v.property?['get',v.property]:['zoom'];
    if(typeof stops[0][0]==='object'){
        const groups=new Map();for(const [k,x] of stops){if(!groups.has(k.zoom))groups.set(k.zoom,[]);groups.get(k.zoom).push([k.value,x]);}
        const pairs=[...groups].sort((a,b)=>a[0]-b[0]).map(([z,ss])=>[z,legacyExpression({...v,stops:ss})]);
        return ['interpolate',['linear'],['zoom'],...pairs.flat()];
    }
    if(v.type==='categorical')return ['match',input,...stops.flat(),v.default??stops[0][1]];
    if(v.type==='interval')return ['step',input,stops[0][1],...stops.slice(1).flat()];
    if(v.type==='identity')return input;
    return ['interpolate',['exponential',v.base??1],v.property?['number',input,stops[0][0]]:input,...stops.flat()];
}
function conditional(base,match,transform){
    if(base&&typeof base==='object'&&!Array.isArray(base))base=legacyExpression(base);
    if(Array.isArray(base)&&['interpolate','interpolate-hcl','interpolate-lab'].includes(base[0])&&base[2]?.[0]==='zoom')
        return base.map((v,i)=>i>=4&&i%2===0?conditional(v,match,transform):v);
    if(Array.isArray(base)&&base[0]==='step'&&base[1]?.[0]==='zoom')
        return base.map((v,i)=>i>=2&&i%2===0?conditional(v,match,transform):v);
    return ['case',match,transform(base),base];
}
// QueryRenderedFeatures can include symbols with zero paint opacity.
function hasVisiblePaint(f){
    try {
        const layer=map.style.getLayer(f.layer.id);
        const state=f.id==null?{}:map.getFeatureState({source:f.source,sourceLayer:f.sourceLayer,id:f.id});
        const visible=(name)=>{const v=layer.paint.get(name).evaluate(f,state);return typeof v==='number'&&v>0.01;};
        return (Boolean(spriteName(f))&&visible('icon-opacity'))|| (map.getLayoutProperty(f.layer.id,'text-field')!=null&&visible('text-opacity'));
    } catch(e){return false;}
}
function vectorHit(pt){
    if(!hoverReady||!poiLayers.length||map.isMoving()||map.isZooming())return null;
    return map.queryRenderedFeatures(pt,{layers:poiLayers}).find(f=>visiblePOI(f)&&Boolean(spriteName(f))&&hasVisiblePaint(f))||null;
}
function applyNative(h,amount,layoutDue=true){
    const start=performance.now();
    for(const x of h.props){
        if(x.layout&&!layoutDue)continue;
        const setter=x.layout?'setLayoutProperty':'setPaintProperty';
        map[setter](h.layer,x.name,amount===0?(x.original??null):conditional(x.base,h.match,v=>x.transform(v,amount)));
    }
    if(h.foreground&&map.getLayer(h.foreground)){
        const x=h.props.find(x=>x.name==='text-size');
        if(x&&layoutDue)map.setLayoutProperty(h.foreground,'text-size',x.transform(x.base,amount));
        map.setPaintProperty(h.foreground,'text-halo-width',1.4*(1+.25*amount));
        map.setPaintProperty(h.foreground,'text-halo-blur',0);
    }
    if(h.glow&&map.getLayer(h.glow)){
        for(const x of h.props.filter(x=>x.layout))if(layoutDue)map.setLayoutProperty(h.glow,x.name,x.transform(x.base,amount));
        map.setPaintProperty(h.glow,'text-opacity',amount*.85);
        map.setPaintProperty(h.glow,'icon-opacity',amount*.9);
        if(h.rasterGlow&&map.getLayer(h.rasterGlow))map.setPaintProperty(h.rasterGlow,'circle-opacity',amount*.65);
    }
    nativeStats.updates++;const ms=performance.now()-start;nativeStats.totalMs+=ms;nativeStats.maxMs=Math.max(nativeStats.maxMs,ms);
}
function removeHover(){
    cancelAnimationFrame(animTimer);animTimer=0;
    const h=activeHover;activeHover=null;
    if(h?.foreground&&map.getLayer(h.foreground))map.removeLayer(h.foreground);
    if(h?.glow&&map.getLayer(h.glow))map.removeLayer(h.glow);
    if(h?.rasterGlow&&map.getLayer(h.rasterGlow))map.removeLayer(h.rasterGlow);
    if(h&&map.getLayer(h.layer))applyNative(h,0);
}
function animateNative(h,target){
    cancelAnimationFrame(animTimer);const from=h.amount, start=performance.now();
    const duration=Math.max(32,75*Math.abs(target-from));
    let lastLayout=-Infinity;
    function tick(now){
        if(activeHover!==h)return;
        const t=Math.min(1,(now-start)/duration);
        h.amount=from+(target-from)*(t*t*(3-2*t));
        const layoutDue=t===1||now-lastLayout>=24;
        try{applyNative(h,h.amount,layoutDue);if(layoutDue)lastLayout=now;}catch(e){nativeStats.lastError=String(e);console.warn('Hover nativo',e);removeHover();return;}
        if(t<1)animTimer=requestAnimationFrame(tick);else if(target===0){if(h.glow&&map.getLayer(h.glow))map.removeLayer(h.glow);if(h.foreground&&map.getLayer(h.foreground))map.removeLayer(h.foreground);activeHover=null;}
    }
    animTimer=requestAnimationFrame(tick);
}
function updateHover(pt){
    if(!pt||!hoverReady||rotating||map.isMoving()||map.isZooming()){removeHover();canvas.style.cursor='';return;}
    const f=vectorHit(pt), match=f&&nativeMatch(f); if(f)nativeStats.hits++;
    canvas.style.cursor=f?'pointer':'';
    const key=match?JSON.stringify([f.layer.id,match]):null;
    if(key&&activeHover?.key===key){if(activeHover.target===0){activeHover.target=1;animateNative(activeHover,1);}return;}
    if(!key){if(activeHover&&activeHover.target!==0){if(activeHover.glow&&map.getLayer(activeHover.glow))map.removeLayer(activeHover.glow);activeHover.glow=null;if(activeHover.rasterGlow&&map.getLayer(activeHover.rasterGlow))map.removeLayer(activeHover.rasterGlow);activeHover.rasterGlow=null;activeHover.target=0;animateNative(activeHover,0);}return;}
    removeHover();
    const layer=f.layer.id, props=[];
    const hues={Colegio:'#80e5ed',Universidad:'#80e5ed',Instituto:'#80e5ed',Parque:'#a4ef27',Plaza:'#a4ef27',Hospital:'#ff515d','Clínica':'#ff515d',Farmacia:'#ff515d',Hotel:'#ed8bd8',Mercado:'#e9a36b',Supermercado:'#e9a36b'};
    const color=poiColor(f.properties||{});
    if(!hoverPreparedLayers.has(layer)){
        for(const name of ['text-opacity','text-color','text-halo-color','text-halo-width','text-halo-blur','icon-halo-color','icon-halo-width','icon-halo-blur'])map.setPaintProperty(layer,name+'-transition',{duration:0,delay:0});
        hoverPreparedLayers.add(layer);
    }
    function add(name,layout,def,transform){const original=map[layout?'getLayoutProperty':'getPaintProperty'](layer,name);const base=original??def;conditional(base,match,v=>transform(v,1));props.push({name,layout,original,base,transform});}
    try{
        add('icon-size',true,1,(v,a)=>scaledSize(v,1+.45*a));
        const sprite=spriteName(f);const sdf=!!(sprite&&map.style?.imageManager?.getImage(sprite)?.sdf);
        
        if(map.getLayoutProperty(layer,'text-field')!=null){
            const neon=color;
            add('text-size',true,16,(v,a)=>scaledSize(v,1+.25*a));
            add('text-opacity',false,1,()=>0);
            
            add('text-halo-color',false,'rgba(0,0,0,0)',(v,a)=>['interpolate',['linear'],a,0,['to-color',v],1,['to-color','#10151d']]);
            add('text-halo-width',false,0,(v,a)=>scaledSize(v,1+.25*a));
            add('text-halo-blur',false,0,(v,a)=>['+', ['*',v,1-a],0*a]);
            // Keep the native dark outline; a single native halo cannot be both dark and luminous.
            add('icon-halo-color',false,'rgba(0,0,0,0)',(v,a)=>['interpolate',['linear'],a,0,['to-color',v],1,['to-color','#10151d']]);
            add('icon-halo-width',false,0,(v,a)=>scaledSize(v,1+.45*a));
            add('icon-halo-blur',false,0,(v,a)=>['+', ['*',v,1-a],0*a]);
        }
        activeHover={key,layer,match,props,amount:0,target:1,feature:f};
        // A rear-only glow pass, excluded from hit testing; foreground remains native.
        const original=map.getStyle().layers.find(l=>l.id===layer);
        const glow='trip-poi-rear-glow-'+(++glowSerial);
        const layout={...original.layout,'icon-ignore-placement':true,'text-ignore-placement':true,'icon-allow-overlap':true,'text-allow-overlap':true};
        const paint={...original.paint,'text-color':color,'text-halo-color':color,'text-halo-width':3.5,'text-halo-blur':2.8,'text-opacity':0,'icon-color':color,'icon-halo-color':color,'icon-halo-width':3.8,'icon-halo-blur':2.8,'icon-opacity':0};
        // The active feature was already visible in the original layer.
        for(const name of ['text-opacity','icon-opacity','text-color','icon-color','text-halo-color','icon-halo-color','text-halo-width','icon-halo-width','text-halo-blur','icon-halo-blur'])paint[name+'-transition']={duration:0,delay:0};
        map.addLayer({...original,id:glow,filter:original.filter?['all',expressionFilter(original.filter),match]:match,layout,paint},layer);
        activeHover.glow=glow;
        if(original.layout?.['text-field']!=null){
            const fid=glow+'-foreground';
            // Force only the hovered label to render, independently of native collision.
            // Keep the original icon in its native layer; no duplicate icon here.
            const fl={...layout,'text-optional':true,'text-allow-overlap':true,'text-ignore-placement':true};
            const fp={...paint,'icon-opacity':0,'text-opacity':1,'text-color':color,'text-halo-color':'#10151d','text-halo-width':1.4,'text-halo-blur':0};
            map.addLayer({...original,id:fid,filter:original.filter?['all',expressionFilter(original.filter),match]:match,layout:fl,paint:fp});
            activeHover.foreground=fid;
        }
        const imageName=spriteName(f);
        activeHover.sdf=typeof imageName==='string' && !!map.style?.imageManager?.getImage(imageName)?.sdf;
        if(imageName&&!activeHover.sdf){
            const raster=rasterGlowImage(imageName,color);
            if(raster)map.setLayoutProperty(glow,'icon-image',raster);
        }
        animateNative(activeHover,1);
    }catch(e){nativeStats.unsupported++;nativeStats.lastError=String(e);console.warn('POI sin estilo compatible',e);removeHover();}
}
// Never use auxiliary glow/foreground layers as evidence of visibility.
map.on('render',()=>{
    const h=activeHover;if(!h)return;
    if(!hoverReady||map.isMoving()||map.isZooming()||!visiblePOI(h.feature)){removeHover();return;}
    const p=map.project(h.feature.geometry.coordinates);
    const hits=map.queryRenderedFeatures([[p.x-2,p.y-2],[p.x+2,p.y+2]],{layers:[h.layer]});
    if(!hits.some(f=>samePoint(f,h.feature)&&hasVisiblePaint(f)))removeHover();
});
map.on('mousemove',e=>{if(!hoverReady||map.isMoving())return;latestPoint=e.point;if(!pointerFrame)pointerFrame=requestAnimationFrame(()=>{pointerFrame=0;if(latestPoint)updateHover(latestPoint);});});
function clearPointer(){cancelAnimationFrame(pointerFrame);pointerFrame=0;latestPoint=null;removeHover();canvas.style.cursor='';}
function suspendHover(){hoverReady=false;clearPointer();}
canvas.addEventListener('mouseleave',clearPointer);
for(const event of ['movestart','zoomstart','rotatestart','dragstart','move','zoom'])map.on(event,suspendHover);
// Wait for final tile loading and symbol placement; require a fresh mouse event.
map.on('idle',()=>{if(!map.isMoving()&&!map.isZooming())hoverReady=true;});
map.on('click',e=>{if(rotating||e.originalEvent?.target?.closest?.('.endpoint'))return;const p=hit(e.point);openMenu(p||{name:[e.lngLat.lat,e.lngLat.lng].map(x=>x.toFixed(6)).join(', '),lat:e.lngLat.lat,lon:e.lngLat.lng});});
const route={clearLayers(){pendingRoute=empty();map.getSource('trip-route')?.setData(pendingRoute);}};
let endpointMarkers=[];
let travelSeconds = null;

// La fecha se usa internamente para gestionar el cambio de día.
function setDepartureNow() {
    const now = new Date();
    $('departureHour').value = String(now.getHours() % 12 || 12);
    $('departureMinute').value = String(now.getMinutes());
    $('departurePeriod').value = now.getHours() >= 12 ? 'PM' : 'AM';
}

function updateArrival() {
    if (travelSeconds === null) return;
    const h = $('departureHour').value;
    const m = $('departureMinute').value;
    const period = $('departurePeriod').value;
    if (!h || !m || !period) {
        $('arrival').textContent = 'Ingresa una hora válida.';
        return;
    }
    const hours = Number(h) % 12 + (period === 'PM' ? 12 : 0);
    const minutes = Number(m);
    const departure = new Date();
    departure.setHours(hours, minutes, 0, 0);
    const arrival = new Date(departure.getTime() + Math.ceil(travelSeconds / 60) * 60000);
    $('arrival').textContent = arrival.toLocaleTimeString('es-PE', {
        hour: '2-digit', minute: '2-digit', hour12: true
    });
    const days = Math.round((Date.UTC(arrival.getFullYear(), arrival.getMonth(), arrival.getDate()) -
        Date.UTC(departure.getFullYear(), departure.getMonth(), departure.getDate())) / 86400000);
    if (days > 0) $('arrival').textContent += ` (+${days} ${days === 1 ? 'día' : 'días'})`;
}

function enableDeparture(enabled) {
    for (const id of ['departureHour', 'departureMinute', 'departurePeriod', 'departureNow']) {
        $(id).disabled = !enabled;
    }
}

$('departureNow').onclick = () => {
    setDepartureNow();
    updateArrival();
};
for (const id of ['departureHour', 'departureMinute', 'departurePeriod']) {
    $(id).addEventListener('change', updateArrival);
}

let revision = 0;
let routeController = null;
function switchPanel(saved) {
    $('navPanel').hidden = saved;
    $('savedPanel').hidden = !saved;
    $('navTab').setAttribute('aria-pressed', String(!saved));
    $('savedTab').setAttribute('aria-pressed', String(saved));
}
$('navTab').onclick = () => switchPanel(false);
$('savedTab').onclick = () => switchPanel(true);
$('cancelRoute').onclick = () => routeController?.abort();
function invalidateRoute() {
    revision++;
    route.clearLayers();
    current = null;
    $('save').disabled = true;
    $('distance').textContent = '— km';
    $('duration').textContent = '—';
    $('arrival').textContent = '—';
    travelSeconds = null;
    enableDeparture(false);
    for (const id of ['departureHour', 'departureMinute', 'departurePeriod']) {
        $(id).value = '';
    }
    $('detail').textContent = 'Selecciona dos puntos y calcula la ruta.';
}
function drawEndpoints(){
    endpointMarkers.forEach(m=>m.remove());
    endpointMarkers=[];
    for(const field of ['origin','destination']){
        const coords=pointCoords(field);
        if(!coords)continue;
        const el=document.createElement('div');
        el.className='endpoint '+field;
        el.textContent=field==='origin'?'O':'D';
        el.tabIndex=0;
        el.setAttribute('role','button');
        el.setAttribute('aria-label', (field==='origin'?'Origen: ':'Destino: ')+selected[field].value);
        const activate=e=>{
            e.stopPropagation();
            if(rotating)return;
            const point=pointCoords(field);
            if(!point)return;
            openMenu({name:selected[field].value,lat:point[0],lon:point[1]});
        };
        el.addEventListener('click',activate);
        el.addEventListener('keydown',e=>{
            if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e);}
        });
        endpointMarkers.push(new maplibregl.Marker({element:el}).setLngLat(ll(coords)).addTo(map));
    }
}
function setPoint(field, value, coords = null) {
    invalidateRoute();
    selected[field] = coords ? {value, coords} : null;
    closeSuggestions(field);
    $(field).value = value;
    pick = null;
    drawEndpoints();
    if (coords && !map.getBounds().contains(ll(coords))) map.panTo(ll(coords));
    switchPanel(false);
    status('Punto seleccionado.');
}
function pointMenu(name, coords, category = null) {
    const content = document.createElement('div');
    content.className = 'point-menu';
    const title = document.createElement('strong');
    title.textContent = name;
    content.append(title);
    if (category) {
        const type = document.createElement('small');
        type.className = 'place-category';
        type.textContent = category;
        type.style.color = icons[category]?.[0] || '#76FFE0';
        content.append(type);
    }
    const actions = document.createElement('div');
    for (const [field, label] of [['origin','Origen'], ['destination','Destino']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = field;
        button.textContent = label;
        button.onclick = () => { setPoint(field, name, coords); closePopup(); if(mobileLayout.matches)setSheet(true); };
        actions.append(button);
    }
    content.append(actions);
    return content;
}
for (const [id, field] of [['pickA', 'origin'], ['pickB', 'destination']])
    $(id).onclick = () => {
        pick = field;
        status('Haz clic en el mapa para seleccionar ' + (field === 'origin' ? 'origen' : 'destino'));
    };
function load(){map.jumpTo({center:[-71.34,-17.64],zoom:15});}
function show(r, canSave) {
    current = canSave ? r : null;
    route.clearLayers();
    pendingRoute={type:'Feature',properties:{},geometry:r.geometry};map.getSource('trip-route')?.setData(pendingRoute);
    selected.origin = {value: $('origin').value, coords: r.a};
    selected.destination = {value: $('destination').value, coords: r.b};
    drawEndpoints();
    $('distance').textContent = (r.distance / 1000).toFixed(3) + ' km';
    const seconds = r.duration;
    const valid = Number.isFinite(seconds) && seconds >= 0;
    const minutes = valid ? Math.ceil(seconds / 60) : 0;
    $('duration').textContent = valid ? (minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`) : 'No disponible';
    travelSeconds = valid ? seconds : null;
    enableDeparture(valid);
    if (valid) {
        setDepartureNow();
        updateArrival();
    } else {
        $('arrival').textContent = 'No disponible';
    }
    $('detail').textContent = (r.mode === 'drive' ? 'Automóvil' : 'Caminata') + (valid ? ' · Estimación sin tráfico en vivo.' : ' · Ruta antigua sin duración.');
    $('save').disabled = !canSave;
    const bounds=new maplibregl.LngLatBounds(); for(const line of (r.geometry.type==='MultiLineString'?r.geometry.coordinates:[r.geometry.coordinates]))for(const p of line)bounds.extend(p);if(!bounds.isEmpty())map.fitBounds(bounds,{padding:45,maxZoom:17});
}
$('planner').onsubmit = async (e) => {
    e.preventDefault();
    if (busy)
        return;
    closeSuggestions('origin');
    closeSuggestions('destination');
    busy = true;
    $('account').disabled = true;
    $('calculate').disabled = true;
    $('save').disabled = true;
    invalidateRoute();
    const version = revision;
    const controller = new AbortController();
    routeController = controller;
    let seconds = 0;
    let timedOut = false;
    $('cancelRoute').hidden = false;
    $('calculate').classList.add('calculating');
    $('calculate').textContent = 'Calculando… 0 s';
    status('Consultando red vial. Puedes cancelar la espera.');
    const ticker = setInterval(() => {
        $('calculate').textContent = `Calculando… ${++seconds} s`;
    }, 1000);
    const deadline = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, 25000);
    try {
        const r = await api('calculate', 'POST', { origin: $('origin').value, destination: $('destination').value, origin_coords: pointCoords('origin'), destination_coords: pointCoords('destination'), mode: document.querySelector('[name=mode]:checked').value }, controller.signal);
        if (version !== revision) return;
        show(r, true);
        status('Ruta calculada correctamente.');
    }
    catch (e) {
        status(e.name === 'AbortError' ? (timedOut ? 'Tiempo de espera agotado. Reintenta cuando termine la descarga en el servidor.' : 'Espera cancelada. La descarga del servidor puede continuar.') : e.message);
    }
    finally {
        clearInterval(ticker);
        clearTimeout(deadline);
        routeController = null;
        $('cancelRoute').hidden = true;
        $('calculate').classList.remove('calculating');
        $('calculate').textContent = 'Calcular ruta ↗';
        busy = false;
        $('account').disabled = false;
        $('calculate').disabled = false;
    }
};
$('swap').onclick = () => {
    [selected.origin, selected.destination] = [selected.destination, selected.origin];
    closeSuggestions('origin');
    closeSuggestions('destination');
    [$('origin').value, $('destination').value] = [$('destination').value, $('origin').value];
    invalidateRoute();
    drawEndpoints();
};
$('clear').onclick = () => {
    if (busy)
        return;
    invalidateRoute();
    for (const field of ['origin','destination']) {
        $(field).value = '';
        selected[field] = null;
        closeSuggestions(field);
    }
    pick = null;
    drawEndpoints();
    status('Selecciona un lugar del mapa.');
};
async function refresh() {
    try {
        user = (await api('me')).user;
        $('user').textContent = user || 'Invitado';
        $('account').textContent = user ? 'Cerrar sesión' : 'Iniciar sesión';
        $('saved').replaceChildren();
        if (!user) {
            $('saved').textContent = 'Inicia sesión para guardar recorridos.';
            return;
        }
        const r = await api('routes');
        if (!r.routes.length)
            $('saved').textContent = 'Todavía no tienes rutas guardadas.';
        for (const item of r.routes) {
            const box = document.createElement('div');
            box.className = 'saveditem';
            const title = document.createElement('strong');
            title.textContent = item.title;
            const p = document.createElement('p');
            p.textContent = `${item.origin} → ${item.destination} · ${(item.distance / 1000).toFixed(3)} km · ${item.mode === 'drive' ? 'Auto' : 'A pie'}`;
            box.append(title, p);
            for (const [label, fn] of [['Ver', async () => {
                        if (busy)
                            return;
                        const r = await api('routes/' + item.id);
                        setPoint('origin', r.origin, r.a);
                        setPoint('destination', r.destination, r.b);
                        document.querySelector(`[name=mode][value=${r.mode}]`).checked = true;
                        show(r, false);
                        switchPanel(false);
                    }], ['Eliminar', async () => {
                        if (confirm('¿Eliminar esta ruta?')) {
                            await api('routes/' + item.id, 'DELETE');
                            await refresh();
                        }
                    }]]) {
                const b = document.createElement('button');
                b.textContent = label;
                b.onclick = () => fn().catch(e => status(e.message));
                box.append(b);
            }
            $('saved').append(box);
        }
    }
    catch (e) {
        status(e.message);
    }
}
$('account').onclick = async () => {
    try {
        if (user) {
            await api('logout', 'POST');
            current = null;
            $('save').disabled = true;
            await refresh();
        }
        else
            $('login').showModal();
    }
    catch (e) {
        status(e.message);
    }
};
$('cancel').onclick = () => $('login').close();
$('auth').onsubmit = async (e) => {
    e.preventDefault();
    try {
        await api('auth', 'POST', { name: $('name').value, password: $('password').value, register: e.submitter.value === 'register' });
        $('login').close();
        $('password').value = '';
        current = null;
        $('save').disabled = true;
        await refresh();
        status('Sesión iniciada. Calcula una ruta para guardarla.');
    }
    catch (e) {
        $('authError').textContent = e.message;
    }
};
$('save').onclick = async () => {
    if (!current)
        return;
    if (!user) {
        $('login').showModal();
        return;
    }
    const title = prompt('Nombre de la ruta', current.origin + ' → ' + current.destination);
    if (!title?.trim())
        return;
    try {
        await api('routes', 'POST', { title });
        await refresh();
        switchPanel(true);
        status('Ruta guardada.');
    }
    catch (e) {
        status(e.message);
    }
};

// Mostrar u ocultar la contraseña sin enviar el formulario.
const passwordInput = $('password');
const togglePassword = $('togglePassword');
const eyeSlash = $('eyeSlash');
function setPasswordVisibility(visible) {
    passwordInput.type = visible ? 'text' : 'password';
    eyeSlash.style.display = visible ? 'block' : 'none';
    togglePassword.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
    togglePassword.setAttribute('aria-pressed', String(visible));
}
togglePassword.addEventListener('click', () => {
    setPasswordVisibility(passwordInput.type === 'password');
});
$('login').addEventListener('close', () => setPasswordVisibility(false));

// Autocompletado global: Photon (datos OSM), no Nominatim público.
const suggestionStates = {};
function pointCoords(field) {
    const item = selected[field];
    return item && item.value === $(field).value ? item.coords : null;
}
function closeSuggestions(field) {
    const s = suggestionStates[field];
    if (!s) return;
    clearTimeout(s.timer);
    s.controller?.abort();
    s.version++;
    s.list.hidden = true;
    s.input.setAttribute('aria-expanded', 'false');
    s.input.removeAttribute('aria-activedescendant');
}
function normalizePlace(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function setupSuggestions() {
    for (const field of ['origin', 'destination']) {
        const input = $(field);
        const list = document.createElement('div');
        list.className = 'suggestions';
        list.id = field + '-suggestions';
        list.setAttribute('role', 'listbox');
        list.hidden = true;
        input.parentElement.after(list);
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-autocomplete', 'list');
        input.setAttribute('aria-controls', list.id);
        input.setAttribute('aria-expanded', 'false');
        const s = suggestionStates[field] = {input, list, version: 0, active: -1};
        const render = (items, message) => {
            list.replaceChildren();
            s.active = -1;
            input.removeAttribute('aria-activedescendant');
            for (const [i, item] of items.entries()) {
                const option = document.createElement('button');
                option.type = 'button';
                option.id = list.id + '-' + i;
                option.setAttribute('role', 'option');
                option.setAttribute('aria-selected', 'false');
                const title = document.createElement('strong');
                title.textContent = item.name;
                const detail = document.createElement('small');
                detail.textContent = item.detail;
                option.append(title, detail);
                option.addEventListener('pointerdown', e => e.preventDefault());
                option.onclick = () => setPoint(field, item.name, item.coords);
                list.append(option);
            }
            if (message) {
                const note = document.createElement('div');
                note.className = 'suggestion-note';
                note.textContent = message;
                list.append(note);
            }
            list.hidden = !list.childElementCount;
            input.setAttribute('aria-expanded', String(!list.hidden));
        };
        input.addEventListener('input', () => {
            selected[field] = null;
            invalidateRoute();
            drawEndpoints();
            closeSuggestions(field);
            const q = input.value.trim();
            if (q.length < 3 || /^[-+\d.]+\s*,/.test(q)) return;
            const version = s.version;
            const local = localPlaces.filter(p => normalizePlace(p.name).includes(normalizePlace(q)))
                .slice(0, 4).map(p => ({name: p.name, detail: 'Ilo, Perú · ' + p.category, coords: [p.lat, p.lon]}));
            render(local, 'Buscando lugares…');
            s.timer = setTimeout(async () => {
                s.controller = new AbortController();
                try {
                    const c = map.getCenter().wrap();
                    const params = new URLSearchParams({q, limit: '7', lat: c.lat, lon: c.lng});
                    const response = await fetch('https://photon.komoot.io/api/?' + params, {signal: s.controller.signal});
                    if (!response.ok) throw Error('Servicio no disponible');
                    const data = await response.json();
                    if (version !== s.version) return;
                    const remote = (data.features || []).filter(f => f.geometry?.type === 'Point').map(f => {
                        const p = f.properties || {};
                        const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || p.country;
                        return {name, detail: [...new Set([p.street, p.city, p.state, p.country].filter(x => x && x !== name))].join(', '), coords: [f.geometry.coordinates[1], f.geometry.coordinates[0]]};
                    }).filter(p => p.name && p.coords.every(Number.isFinite));
                    const items = [...local, ...remote].slice(0, 9);
                    render(items, items.length ? '' : 'Sin coincidencias. Prueba ciudad y país.');
                } catch (e) {
                    if (version === s.version && e.name !== 'AbortError') render(local, 'Búsqueda global no disponible. Puedes escribir el lugar completo.');
                }
            }, 650);
        });
        input.addEventListener('keydown', e => {
            if (list.hidden) return;
            const options = [...list.querySelectorAll('button')];
            if (e.key === 'Escape') { closeSuggestions(field); return; }
            if (e.key === 'Enter' && s.active >= 0 && options[s.active]) {
                e.preventDefault(); options[s.active].click(); return;
            }
            if (!options.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            s.active = s.active < 0 ? (e.key === 'ArrowDown' ? 0 : options.length - 1) : (s.active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
            options.forEach((o, i) => o.setAttribute('aria-selected', String(i === s.active)));
            input.setAttribute('aria-activedescendant', options[s.active].id);
            options[s.active].scrollIntoView({block: 'nearest'});
        });
        input.addEventListener('blur', () => setTimeout(() => closeSuggestions(field), 150));
    }
}

for (const input of document.querySelectorAll('[name=mode]')) {
    input.addEventListener('change', invalidateRoute);
}
setupSuggestions();
load();
refresh();



// v50: seguimiento GPS explícito, independiente de la sesión.
let locationMarker = null, locationPoint = null, locationPopup = null;
let locationWatch = null, locationGeneration = 0;
const locateButton = $('locate');
locateButton.setAttribute('aria-pressed','false');
function showLocationMenu(){
    if(!locationPoint) return;
    openMenu(locationPoint);
    locationPopup = popup;
}
function stopLocation(message){
    ++locationGeneration;
    if(locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
    locationWatch = null;
    if(locationPopup && popup === locationPopup) closePopup();
    locationPopup = null;
    locationMarker?.remove(); locationMarker = null; locationPoint = null;
    locateButton.textContent = 'Mi ubicación';
    locateButton.setAttribute('aria-pressed','false');
    if(message) status(message);
}
function gpsDistance(a, lat, lon){
    const r = Math.PI/180;
    const h = Math.sin((lat-a.lat)*r/2)**2 + Math.cos(a.lat*r)*Math.cos(lat*r)*Math.sin((lon-a.lon)*r/2)**2;
    return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
}
locateButton.onclick = () => {
    if(locationWatch !== null) return stopLocation('Seguimiento de ubicación desactivado.');
    if(!window.isSecureContext || !navigator.geolocation) return status('La ubicación requiere HTTPS y un navegador compatible.');
    const generation = ++locationGeneration;
    locateButton.textContent = 'Desactivar ubicación';
    locateButton.setAttribute('aria-pressed','true');
    status('Buscando tu ubicación precisa…');
    locationWatch = navigator.geolocation.watchPosition(position => {
        if(generation !== locationGeneration) return;
        const {latitude:lat, longitude:lon, accuracy, speed} = position.coords;
        if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(accuracy)) return;
        // No presentar una estimación regional como una posición GPS fiable.
        if(accuracy > 100){
            if(locationPopup && popup === locationPopup) closePopup();
            locationPopup = null;
            locationMarker?.remove(); locationMarker = null; locationPoint = null;
            status('Precisión insuficiente: '+Math.round(accuracy)+' m. Activa la ubicación de Windows o el GPS del celular; mantén Wi-Fi activo. Puedes elegir un punto manualmente.');
            return;
        }
        const first = !locationPoint;
        // Umbral adaptativo: reduce saltos por ruido sin bloquear desplazamientos acumulados.
        const threshold = Math.max(3, Math.min(30, Math.max(accuracy,locationPoint?.accuracy||0)*0.5));
        if(!first && accuracy >= locationPoint.accuracy && gpsDistance(locationPoint,lat,lon)<(speed>1?3:threshold)) return;
        locationPoint = {name:'Mi ubicación',lat,lon,accuracy,category:'Precisión aproximada: '+Math.round(accuracy)+' m'};
        if(!locationMarker){
            const el = document.createElement('button');
            el.type = 'button'; el.className = 'user-location-marker';
            el.title = 'Mi ubicación'; el.setAttribute('aria-label','Mi ubicación: elegir origen o destino');
            el.addEventListener('click',e=>{e.stopPropagation();showLocationMenu();});
            locationMarker = new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([lon,lat]).addTo(map);
        } else locationMarker.setLngLat([lon,lat]);
        if(first){
            map.jumpTo({center:[lon,lat],zoom:Math.max(15,map.getZoom())});
            showLocationMenu(); status('Ubicación activa. Elige origen o destino.');
        } else if(locationPopup && popup===locationPopup && locationPopup.isOpen()){
            locationPopup.setLngLat([lon,lat]).setDOMContent(pointMenu(locationPoint.name,[lat,lon],locationPoint.category));
        }
    }, error => {
        if(generation !== locationGeneration) return;
        if(error.code===1) stopLocation('Permiso de ubicación denegado. Habilítalo en el navegador.');
        else status(error.code===3?'Esperando señal GPS… Puedes desactivar la ubicación.':'Ubicación temporalmente no disponible. Esperando señal…');
    }, {enableHighAccuracy:true,timeout:20000,maximumAge:0});
};
window.addEventListener('pagehide',()=>stopLocation());
new ResizeObserver(() => map.resize()).observe(document.getElementById('map'));

// v54: responsive route sheet and optional browser installation.
const sheet = document.getElementById('routeSheet');
const sheetToggle = document.getElementById('sheetToggle');
const mobileLayout = matchMedia('(max-width: 900px) and (pointer: coarse), (max-width: 760px)');
function setSheet(open){sheet.classList.toggle('expanded',open);sheetToggle.setAttribute('aria-expanded',String(open));sheetToggle.textContent=open?'Ocultar panel ▾':'Planificar ruta ▴';requestAnimationFrame(()=>map.resize());}
sheetToggle.addEventListener('click',()=>setSheet(!sheet.classList.contains('expanded')));
for(const id of ['pickA','pickB']) document.getElementById(id).addEventListener('click',()=>{if(mobileLayout.matches)setSheet(false);});
let installPrompt=null;
const installButton=document.getElementById('installApp');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;installButton.hidden=false;});
installButton.addEventListener('click',async()=>{if(!installPrompt)return;const prompt=installPrompt;installPrompt=null;installButton.hidden=true;await prompt.prompt();});
window.addEventListener('appinstalled',()=>{installButton.hidden=true;installPrompt=null;});

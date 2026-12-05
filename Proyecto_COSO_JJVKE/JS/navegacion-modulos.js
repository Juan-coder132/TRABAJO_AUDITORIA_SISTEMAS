
// Navegación interactiva; typed DOM and lifecycle adapter.
function mountMorph(morph, stages) {
    const geometry = morph.querySelector('.geometry');
    const curve = morph.querySelector('.curve');
    const indicator = morph.querySelector('.indicator');
    const buttons = Array.from(morph.querySelectorAll('.morph-stage'));
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let selected = 0, animation = 0, cursor = 340 / (2 * stages.length), hasGeometry = false;
    const liquid = { center: cursor, bubbleX: cursor, fusion: 0, stretch: 0, skew: 0, lift: stages.map((_, i) => i === 0 ? 1 : 0) };
    const clamp = (value) => Math.max(0, Math.min(1, value));
    const smooth = (value) => {
        const p = clamp(value);
        return p * p * (3 - 2 * p);
    };
    const mix = (a, b, p) => a + (b - a) * p;
    function draw(x) {
        const width = geometry.clientWidth;
        if (width <= 0)
            return;
        const step = width / stages.length;
        const scale = width / 340;
        const center = x * scale;
        const radius = Math.min(21, step * 0.32);
        const half = Math.min(57, step * 0.87);
        const top = 36;
        const baseY = 44;
        const restingY = 63;
        const fusion = clamp(liquid.fusion);
        const leftHalf = half * (1 + liquid.stretch + liquid.skew);
        const rightHalf = half * (1 + liquid.stretch - liquid.skew);
        const normalDepth = baseY + radius + 9;
        // La onda se aplana durante la fusion
        // y recupera su profundidad al separarse.
        const depth = mix(normalDepth, top, fusion);
        geometry.setAttribute('viewBox', '0 0 ' + width + ' 100');
        curve.setAttribute('d', [
            'M-100 ' + top,
            'H' + (center - leftHalf),
            'C' + (center - leftHalf * 0.40) + ' ' + top +
                ' ' + (center - leftHalf * 0.60) + ' ' + depth +
                ' ' + center + ' ' + depth,
            'C' + (center + rightHalf * 0.60) + ' ' + depth +
                ' ' + (center + rightHalf * 0.40) + ' ' + top +
                ' ' + (center + rightHalf) + ' ' + top,
            'H' + (width + 100),
            'V100 H-100 Z'
        ].join(' '));
        const bubbleRadius = radius * (1 - fusion * 0.25);
        // Limite inferior fijo: el circulo nunca lo atraviesa.
        const bubbleY = Math.min(mix(baseY, restingY, fusion), 100 - bubbleRadius);
        indicator.setAttribute('cx', String(liquid.bubbleX * scale));
        indicator.setAttribute('cy', String(bubbleY));
        indicator.setAttribute('r', String(bubbleRadius));
        indicator.setAttribute('opacity', String(1 - smooth((fusion - 0.72) / 0.28)));
        const activeIcon = morph.querySelector('.active-icon');
        const bx = liquid.bubbleX * scale;
        const vertical = matchMedia('(min-width:951px)').matches;
        const iconSize = Math.min(22, bubbleRadius * 1.35);
        activeIcon.setAttribute('href', stages[selected].src);
        activeIcon.setAttribute('width', String(iconSize));
        activeIcon.setAttribute('height', String(iconSize));
        activeIcon.setAttribute('x', String(bx - iconSize / 2));
        activeIcon.setAttribute('y', String(bubbleY - iconSize / 2));
        activeIcon.setAttribute('opacity', indicator.getAttribute('opacity') ?? '1');
        activeIcon.setAttribute('transform', vertical ? `rotate(-90 ${bx} ${bubbleY})` : '');
        buttons.forEach((button, index) => {
            const image = button.firstElementChild;
            image.style.transform = 'translate(-50%, -50%)' + (vertical ? ' rotate(-90deg)' : '');
            image.style.opacity = index === selected ? '0' : '1';
            button.classList.toggle('is-selected', index === selected);
        });
    }
    function settleLiquid(index) {
        cursor = (index + 0.5) * 340 / stages.length;
        liquid.center = cursor;
        liquid.bubbleX = cursor;
        liquid.fusion = 0;
        liquid.stretch = 0;
        liquid.skew = 0;
        liquid.lift = stages.map((_, i) => i === index ? 1 : 0);
        draw(cursor);
    }
    function animateTo(index) {
        cancelAnimationFrame(animation);
        animation = 0;
        const destination = (index + 0.5) * 340 / stages.length;
        if (!hasGeometry || reducedMotion.matches) {
            hasGeometry = true;
            settleLiquid(index);
            return;
        }
        if (Math.abs(cursor - destination) < 0.1 &&
            liquid.fusion < 0.01) {
            settleLiquid(index);
            return;
        }
        const origin = cursor;
        const previous = {
            bubbleX: liquid.bubbleX,
            fusion: liquid.fusion,
            stretch: liquid.stretch,
            skew: liquid.skew,
            lift: [...liquid.lift]
        };
        const direction = Math.sign(destination - origin);
        const duration = 440;
        const started = performance.now();
        function frame(now) {
            const p = clamp((now - started) / duration);
            const down = smooth(p / 0.34);
            const travel = smooth((p - 0.08) / 0.84);
            const up = smooth((p - 0.46) / 0.54);
            const energy = Math.sin(Math.PI * p);
            cursor = mix(origin, destination, travel);
            liquid.center = cursor;
            liquid.stretch =
                previous.stretch * (1 - p) +
                    energy * 0.20;
            liquid.skew =
                previous.skew * (1 - p) +
                    direction * energy * 0.12;
            // Fusion continua, sin saltos entre fases.
            liquid.fusion = p <= 0.34
                ? mix(previous.fusion, 1, down)
                : 1 - up;
            const relocation = smooth((p - 0.22) / 0.30);
            liquid.bubbleX = mix(previous.bubbleX, destination, relocation);
            liquid.lift = previous.lift.map((value, i) => clamp(value * (1 - down) +
                (i === index ? up : 0)));
            draw(cursor);
            if (p >= 1 || reducedMotion.matches) {
                settleLiquid(index);
                animation = 0;
                return;
            }
            animation = requestAnimationFrame(frame);
        }
        animation = requestAnimationFrame(frame);
    }
    const resize = () => { if (matchMedia('(min-width:951px)').matches)
        morph.style.setProperty('--rail-length', morph.clientHeight + 'px');
    else
        morph.style.removeProperty('--rail-length'); draw(cursor); };
    const observer = new ResizeObserver(resize);
    observer.observe(morph);
    observer.observe(geometry);
    return { select(index) { if (index < 0 || index >= stages.length)
            return; const old = selected; selected = index; if (old !== index || !hasGeometry)
            animateTo(index);
        else
            draw(cursor); }, destroy() { observer.disconnect(); cancelAnimationFrame(animation); } };
}

const names=['Inicio','Componentes','Principios','Explorador','Biblioteca','Práctica'];const ids=['inicio','componentes','principios','explorador','biblioteca','practica'];const paths=['M3 11 12 3 21 11 M5 10V21H19V10 M9 21V14H15V21','M2 7 12 2 22 7 12 12Z M2 12 12 17 22 12 M2 17 12 22 22 17','M3 5H5 M8 5H21 M3 12H5 M8 12H21 M3 19H5 M8 19H21','M12 2 22 7V17L12 22 2 17V7Z M2 7 12 12 22 7 M12 12V22','M3 4H10L12 7 14 4H21V20H14L12 22 10 20H3Z M12 7V22','M2 8 12 3 22 8 12 13Z M6 11V17Q12 23 18 17V11'];
const items=names.map((label,i)=>({label,src:'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${paths[i]}" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}));
const rail=document.querySelector('.morph'),list=rail.querySelector('.stage-list'),main=document.querySelector('main'),context=document.querySelector('#context');list.innerHTML=items.map((m,i)=>`<button class="morph-stage" type="button" aria-label="${m.label}" title="${m.label}"><img src="${m.src}" alt="" aria-hidden="true"></button>`).join('');const buttons=[...list.querySelectorAll('button')];const motor=mountMorph(rail,items);let active=0,suppress=0,gesture=null,wheelDistance=0,wheelTime=-Infinity,lastWheelMove=-Infinity;
const comps=['Ambiente de control','Evaluación de riesgos','Actividades de control','Información y comunicación','Actividades de supervisión'];const desc=['Cultura, integridad y responsabilidades que sostienen el control interno.','Identificación y análisis de riesgos frente a los objetivos.','Acciones y procedimientos para reducir riesgos.','Información pertinente y comunicación oportuna.','Evaluación del funcionamiento del sistema de control interno.'];const principles=['Integridad y valores éticos','Supervisión independiente','Estructura, autoridad y responsabilidad','Competencia profesional','Responsabilidad por el control interno','Objetivos adecuados','Identificación y análisis de riesgos','Riesgo de fraude','Cambios significativos','Selección de actividades de control','Controles generales sobre tecnología','Políticas y procedimientos','Información relevante y de calidad','Comunicación interna','Comunicación externa','Evaluaciones continuas o independientes','Comunicación de deficiencias'];
function cube(sel=-1){return `<svg class="cube" viewBox="0 0 320 250" role="img" aria-label="Esquema de cinco capas del control interno">${comps.map((c,i)=>`<g transform="translate(160 ${42+i*35})" stroke="#80d9d2" stroke-width="1"><path d="M0 -30 100 0 0 30 -100 0Z" fill="${sel===i?'#5eead4':'#256079'}"/><path d="M-100 0 0 30V43L-100 13Z" fill="#173852"/><path d="M0 30 100 0V13L0 43Z" fill="#0d9488"/></g>`).join('')}</svg>`}
let detail=-1, group=0;
const ranges=[0,5,9,12,15,17];
const glyph=(i)=>`<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i%6]}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const heading=(n,t)=>`<div class="section-head"><span class="eyebrow">${n}</span><h2>${t}</h2></div>`;
function choose(i,push=true){if(i<0||i>=items.length)return;active=i;buttons.forEach((b,j)=>{b.tabIndex=i===j?0:-1;b.setAttribute('aria-pressed',String(i===j))});context.textContent=names[i];motor.select(i);render();if(push&&location.hash!=='#'+ids[i])history.pushState(null,'','#'+ids[i]);}function move(d){const i=active+d;if(i<0||i>=items.length)return;choose(i);buttons[i].focus({preventScroll:true})}buttons.forEach((b,i)=>{b.addEventListener('click',()=>{if(performance.now()>=suppress)choose(i)});b.addEventListener('pointerenter',()=>context.textContent=names[i]);b.addEventListener('pointerleave',()=>context.textContent=names[active]);b.addEventListener('focus',()=>context.textContent=names[i]);b.addEventListener('blur',()=>context.textContent=names[active])});list.addEventListener('keydown',e=>{const keys=matchMedia('(min-width:951px)').matches?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight'];if(keys.includes(e.key)){e.preventDefault();move(e.key===keys[0]?-1:1)}else if(['Home','End'].includes(e.key)){e.preventDefault();choose(e.key==='Home'?0:5);buttons[active].focus()}});list.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0){suppress=0;gesture={id:e.pointerId,x:e.clientX,y:e.clientY}}});window.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;const v=matchMedia('(min-width:951px)').matches,a=v?e.clientY-g.y:e.clientX-g.x,c=v?e.clientX-g.x:e.clientY-g.y;if(Math.abs(a)>=35&&Math.abs(a)>Math.abs(c)*1.25){suppress=performance.now()+400;move(a<0?1:-1)}});window.addEventListener('pointercancel',()=>gesture=null);window.addEventListener('blur',()=>gesture=null);rail.addEventListener('wheel',e=>{if(e.ctrlKey||(!e.shiftKey&&Math.abs(e.deltaX)<=Math.abs(e.deltaY)))return;const raw=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY,delta=raw*(e.deltaMode===1?16:e.deltaMode===2?100:1),dir=Math.sign(delta);if(!delta||active+dir<0||active+dir>=6){wheelDistance=0;return}e.preventDefault();const now=performance.now();if(now-wheelTime>180||Math.sign(wheelDistance)!==dir)wheelDistance=0;wheelTime=now;wheelDistance+=delta;if(Math.abs(wheelDistance)>=30&&now-lastWheelMove>=440){move(dir);lastWheelMove=now;wheelDistance=0}},{passive:false});const artPaths=['M12 3 21 7V13Q21 19 12 22Q3 19 3 13V7Z M8 12 11 15 16 9','M3 19H21 M5 19V11H9V19 M10 19V5H14V19 M15 19V8H19V19','M4 4H20V20H4Z M8 8H16 M8 12H16 M8 16H13','M12 3 15 9 22 10 17 15 18 22 12 19 6 22 7 15 2 10 9 9Z','M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3 M8 12 11 15 16 9','M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3 M12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7 M12 11V13','M3 19 12 3 21 19Z M12 9V13 M12 16V17','M12 2 22 20H2Z M9 9 15 15 M15 9 9 15','M3 8H19L15 4 M21 16H5L9 20','M3 5H21V19H3Z M7 12 10 15 17 8','M3 4H21V16H3Z M8 21H16 M12 16V21','M6 3H18V21H6Z M9 7H15 M9 11H15 M9 15H15','M4 6Q12 0 20 6V18Q12 24 4 18Z M4 6Q12 12 20 6 M4 12Q12 18 20 12','M2 4H17V14H8L4 18V14H2Z M19 8H22V19H15L12 22V16','M12 3V21 M3 12H21 M5 5 19 19 M19 5 5 19 M12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8','M3 12Q12 2 21 12Q12 22 3 12Z M12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8','M4 3H20V17H12L7 22V17H4Z M12 6V10 M12 13V14'];
const explanations=['Promover la conducta ética en las decisiones.','Supervisar el control con independencia de la gestión.','Definir funciones y líneas de autoridad.','Desarrollar capacidades acordes con las responsabilidades.','Asignar y exigir responsabilidades de control.','Definir objetivos claros para evaluar riesgos.','Identificar riesgos y analizar su impacto.','Considerar posibles situaciones de fraude.','Evaluar cambios que afectan al control.','Elegir controles que reduzcan los riesgos.','Establecer controles sobre los recursos tecnológicos.','Aplicar controles mediante políticas y procedimientos.','Utilizar información pertinente y de calidad.','Compartir información necesaria dentro de la organización.','Comunicar asuntos relevantes a partes externas.','Evaluar el funcionamiento de los controles.','Informar deficiencias a quienes puedan corregirlas.'];
function art(i){return `<svg class="art" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" fill="#0d9488" opacity=".12"/><circle cx="50" cy="50" r="39" fill="none" stroke="#5eead4" stroke-dasharray="2 5" opacity=".5"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="#5eead4" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="${artPaths[i]}"/></g></svg>`}
const resources=[{name:'COSO',text:'Fuente oficial del marco integrado de control interno.',url:'https://www.coso.org/',icon:11},{name:'CAIGG',text:'Referencia académica sobre COSO 2013, en formato PDF.',url:'https://www.auditoriainternadegobierno.gob.cl/wp-content/upLoads/2014/12/COSO-2013.pdf',icon:12}];
const chevron=d=>d<0?'Anterior':'Siguiente';
let homeMode=1,layer=0,assembled=false,qi=0,answer=-1,score=0;
const objectives=['Operaciones','Información','Cumplimiento'];

const cosoChapterUnits=[43,73,106,126,144];
const cosoPrincipleChapter=[43,43,43,43,43,73,73,73,73,106,106,106,126,126,126,144,144];
function cosoReferenceButton(unit,label='Consultar en Biblioteca'){
 return `<button type="button" class="action secondary coso-source-link" data-source-unit="${unit}" aria-label="${label}">${label}</button>`;
}

function principleWheel(){return `<div class="coso-wheel-wrap"><svg class="coso-wheel" viewBox="0 0 320 270" role="group" aria-label="Rueda interactiva de 17 principios"><circle cx="160" cy="135" r="101" fill="none" stroke="#3a8d91" stroke-dasharray="3 6"/>${principles.map((name,i)=>{const a=2*Math.PI*i/17-Math.PI/2,x=160+101*Math.cos(a),y=135+101*Math.sin(a);return `<g class="coso-wheel-node" role="button" tabindex="0" data-principle="${i}" aria-label="Principio ${i+1}: ${name}"><line x1="160" y1="135" x2="${x}" y2="${y}" stroke="#327784"/><circle cx="${x}" cy="${y}" r="13" fill="#14596a" stroke="#5eead4"/><text x="${x}" y="${y+4}" text-anchor="middle" fill="white" font-size="11" pointer-events="none">${i+1}</text><title>${name}</title></g>`}).join('')}<circle cx="160" cy="135" r="36" fill="#0d9488"/><text x="160" y="141" text-anchor="middle" fill="white" font-size="26">17</text></svg><div class="coso-wheel-tip" aria-live="polite">Toca un número para abrir su principio</div></div>`}
function openPrinciple(i){group=Math.max(0,ranges.findIndex((n,j)=>j<5&&i>=n&&i<ranges[j+1]));choose(2);requestAnimationFrame(()=>{const cards=[...main.querySelectorAll('.cover-card')];const selected=cards[i-ranges[group]];selected?.querySelector('.flip-open')?.click()})}
function scene(){if(homeMode===0)return cube();if(homeMode===1)return `<svg viewBox="0 0 320 250" class="cube">${principles.map((_,i)=>{let a=i*2*Math.PI/17,x=160+95*Math.cos(a),y=125+95*Math.sin(a);return `<path d="M160 125L${x} ${y}" stroke="#367b89"/><circle cx="${x}" cy="${y}" r="12" fill="#194d60" stroke="#5eead4"/><text x="${x}" y="${y+4}" text-anchor="middle" fill="white" font-size="10">${i+1}</text>`}).join('')}<circle cx="160" cy="125" r="34" fill="#0d9488"/><text x="160" y="134" text-anchor="middle" fill="white" font-size="25">17</text></svg>`;return `<svg viewBox="0 0 320 250" class="cube"><path d="M160 45 65 175 255 175Z" fill="none" stroke="#5eead4" stroke-dasharray="5 6"/>${objectives.map((n,i)=>`<g transform="translate(${[160,65,255][i]} ${[45,175,175][i]})"><circle r="33" fill="#194d60" stroke="#5eead4"/><path d="${artPaths[[5,11,0][i]]}" transform="translate(-18 -18) scale(1.5)" stroke="#5eead4" fill="none"/><text y="49" text-anchor="middle" fill="white" font-size="12">${n}</text></g>`).join('')}</svg>`}
const studyQuestions=[
 ...comps.map((name,i)=>({category:'Componentes',q:`¿Cuál de estos es el componente ${i+1} del marco COSO 2013?`,o:[name,comps[(i+1)%5],comps[(i+2)%5]],c:0,why:desc[i],unit:cosoChapterUnits[i]})),
 ...principles.map((name,i)=>({category:'Principios',q:`¿Qué denominación corresponde al principio ${i+1}?`,o:[principles[(i+3)%17],name,principles[(i+7)%17]],c:1,why:explanations[i],unit:cosoPrincipleChapter[i]})),
 ...objectives.map((name,i)=>({category:'Objetivos',q:`¿Cuál de estas es la categoría de objetivo ${i+1} del marco?`,o:[objectives[(i+1)%3],objectives[(i+2)%3],name],c:2,why:`Categoría de objetivos: ${name}.`,unit:14}))
];
const questions=studyQuestions;

function render(){let h='';if(active===0)h=`<section class="hero"><div class="hero-copy"><div class="eyebrow">Aprende · Comprende · Aplica</div><h1>Control interno, explicado con claridad.</h1><p>Conoce cómo se organiza el marco COSO 2013 y consulta sus fundamentos en la biblioteca documental.</p><button class="action" data-home-open>Comenzar a explorar</button></div><div class="scene" ${homeMode===1?'':'aria-hidden="true"'}>${homeMode===1?principleWheel():scene()}</div></section>`;
if(active===1||active===2||active===4)h=heading(active===1?'01 / Fundamentos':active===2?'02 / Referencia':'04 / Fuentes',active===1?'Cinco componentes':active===2?'17 principios':'Biblioteca')+(active===2?`<div class="pager"><button class="action secondary" data-group="-1" aria-label="Grupo anterior" ${group===0?'disabled':''}>${chevron(-1)}</button><b>${comps[group]} · Grupo ${group+1} de 5 · 17 principios en total</b><button class="action secondary" data-group="1" aria-label="Grupo siguiente" ${group===4?'disabled':''}>${chevron(1)}</button></div>`:'')+`<div id="cover" class="coverflow"></div>`+(active===1?`<div class="coso-mobile-component-picker" aria-label="Seleccionar componente">${comps.map((name,i)=>`<button type="button" data-mobile-component="${i}" aria-label="Componente ${i+1}: ${name}" title="${name}">${i+1}</button>`).join('')}</div>`:'')+(active===2?`<div class="coso-principle-picker" aria-label="Seleccionar cualquiera de los 17 principios">${principles.map((name,i)=>`<button type="button" class="coso-principle-number" data-jump-principle="${i}" title="Principio ${i+1}: ${name}" aria-label="Principio ${i+1}: ${name}">${i+1}</button>`).join('')}</div>`:'')+(active===2?'<label class="search-label">Buscar principio <input id="filter" type="search" placeholder="Buscar…"></label>':active===4?'<small>Fuentes externas · Sin copias alojadas</small>':'');
if(active===3)h=heading('03 / Modelo conceptual','Explorador')+`<div class="explore"><div id="cube"><div class="coso-explorer-emblem" aria-hidden="true"><div class="coso-emblem-ring"><svg viewBox="0 0 80 80" width="66" height="66" fill="none"><path d="M40 7 66 17v21c0 19-12 29-26 36C26 67 14 57 14 38V17L40 7Z" stroke="#63e6d5" stroke-width="3" fill="#134b58"/><path d="m27 39 9 9 18-20" stroke="#63e6d5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div><span>5 COMPONENTES · UN SISTEMA</span></div><svg viewBox="0 0 360 320" class="cube">${comps.map((n,i)=>`<g class="interactive-layer" data-layer="${i}" role="button" tabindex="0" aria-label="${n}" style="transform:translate(${assembled?180:i===layer?220:145}px,${assembled?100+i*17:48+i*51}px)"><path d="M-80 0 0 25V39L-80 14Z" fill="#173852" stroke="#80d9d2"/><path d="M0 25 80 0V14L0 39Z" fill="#0d9488" stroke="#80d9d2"/><path class="top" d="M-80 0 0 -25 80 0 0 25Z" fill="${i===layer?'#5eead4':'#256079'}" stroke="#80d9d2"/></g>`).join('')}</svg></div><div class="layer-list"><div class="layer-picks">${comps.map((n,i)=>`<button class="action secondary" data-layer="${i}" aria-label="${n}" aria-pressed="${i===layer}">${art([0,6,9,13,15][i])}</button>`).join('')}</div><div class="panel layer-info"><h3 id="layer-title">${comps[layer]}</h3><p id="layer-desc">${desc[layer]}</p><small id="layer-count">${ranges[layer+1]-ranges[layer]} principios asociados</small></div><button class="action secondary" data-assemble>${glyph(3)} <span>${assembled?'Separar capas':'Ensamblar modelo'}</span></button><button class="action" data-layer-principles>Consultar principios</button></div></div><small>Representación didáctica de los cinco componentes</small>`;
if(active===5){let q=questions[qi];h=heading('05 / Autoevaluación','COSO Challenge')+(q?`<div class="coso-quiz-head"><span>${q.category}</span><strong>Reto ${qi+1} de ${questions.length}</strong><span>${score} aciertos</span></div><div class="coso-quiz-meter" aria-label="Progreso ${qi+1} de ${questions.length}"><span style="width:${(qi+1)/questions.length*100}%"></span></div><div class="challenge coso-quiz"><h3>${q.q}</h3><div class="answers">${q.o.map((v,i)=>`<button class="tile answer ${answer>=0?(i===q.c?'correct':i===answer?'wrong':''):''}" data-answer="${i}" ${answer>=0?'disabled':''}><span class="coso-option-mark" aria-hidden="true">${i+1}</span><b>${v}</b></button>`).join('')}</div><div class="feedback" role="status">${answer>=0?`<b>${answer===q.c?'Respuesta correcta':'Revisa el concepto'}</b><p>${q.why}</p><div class="coso-quiz-actions">${cosoReferenceButton(q.unit,'Consultar Biblioteca')}<button class="action" data-next-question>${qi===questions.length-1?'Ver resultados':'Siguiente reto'}</button></div>`:'Selecciona una respuesta'}</div></div>`:`<div class="challenge result"><h3>Reto completado</h3><p>${score} aciertos de ${questions.length} · ${Math.round(score/questions.length*100)}%</p><button class="action" data-reset>Repetir evaluación</button></div>`)}

if(active===4)h='';const reader=document.getElementById('coso-reader');if(reader&&reader.parentElement===main)document.body.append(reader);main.innerHTML=h;if(active===4&&reader){main.append(reader);reader.hidden=false}else if(reader){reader.hidden=true}main.classList.remove('enter');void main.offsetWidth;main.classList.add('enter');if([1,2].includes(active))setupCover();main.querySelector('#filter')?.addEventListener('input',e=>setupCover(e.target.value.trim().toLowerCase()));}
function setupCover(q=''){const root=main.querySelector('#cover'),component=active===1,library=active===4;const entries=(library?resources.map(x=>x.name):component?comps:principles).map((name,i)=>({name,i})).filter(x=>component||library||(q?x.name.toLowerCase().includes(q):x.i>=ranges[group]&&x.i<ranges[group+1]));let pos=0;root.innerHTML=`<div class="cover-stage">${entries.map(x=>`<article class="cover-card"><div class="flip-inner"><div class="face front"><small>${library?'FUENTE':component?'COMPONENTE':'PRINCIPIO'} ${String(x.i+1).padStart(2,'0')}</small>${art(library?resources[x.i].icon:component?[0,6,9,13,15][x.i]:x.i)}<b>${x.name}</b><button class="action flip-open">Explorar</button></div><div class="face back" inert><small>${library?'RECURSO':'CONCEPTO CLAVE'}</small><b>${x.name}</b><p>${library?resources[x.i].text:component?desc[x.i]:explanations[x.i]}</p>${!library?`<div class="coso-detail-actions">${cosoReferenceButton(component?cosoChapterUnits[x.i]:cosoPrincipleChapter[x.i],'Fundamento')}<button type="button" class="action secondary" data-show-objectives="${x.i}" aria-label="Consultar categorías de objetivos del marco">Objetivos</button></div><p class="coso-relation-note">Los principios apoyan el logro de las tres categorías de objetivos; no existe una asignación exclusiva de un principio a un único objetivo.</p>`:''}${library?`<a class="action" href="${resources[x.i].url}" target="_blank" rel="noopener noreferrer">Consultar</a>`:component?`<button class="action" data-principles="${x.i}">Ver principios</button>`:''}<button class="action secondary flip-close">Volver</button></div></div></article>`).join('')}</div><div class="cover-controls"><button class="action secondary" data-prev aria-label="Tarjeta anterior">${chevron(-1)}</button><span class="cover-count" aria-live="polite"></span><button class="action secondary" data-next aria-label="Tarjeta siguiente">${chevron(1)}</button></div>`;const cards=[...root.querySelectorAll('.cover-card')];function flip(c,on){c.classList.toggle('flipped',on);c.querySelector('.front').inert=on;c.querySelector('.back').inert=!on}function update(){cards.forEach((c,i)=>{let d=i-pos;c.style.setProperty('--offset',d);c.hidden=Math.abs(d)>1;c.classList.toggle('current',d===0);flip(c,false);c.querySelector('.front').inert=d!==0;c.tabIndex=d===0?0:-1});root.querySelector('.cover-count').textContent=cards.length?`${pos+1} / ${cards.length}`:'Sin resultados';root.querySelector('[data-prev]').disabled=pos===0;root.querySelector('[data-next]').disabled=pos>=cards.length-1}function move(d){pos=Math.max(0,Math.min(cards.length-1,pos+d));update()}if(component){const picker=main.querySelector('.coso-mobile-component-picker');const sync=()=>picker?.querySelectorAll('button').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===pos));b.classList.toggle('selected',i===pos)});const originalUpdate=update;picker?.addEventListener('click',e=>{const b=e.target.closest('[data-mobile-component]');if(!b)return;pos=+b.dataset.mobileComponent;originalUpdate();sync()});root.addEventListener('click',()=>requestAnimationFrame(sync));root.addEventListener('pointerup',()=>requestAnimationFrame(sync));const observer=new MutationObserver(sync);observer.observe(root.querySelector('.cover-count'),{childList:true});requestAnimationFrame(sync)}root.querySelector('[data-prev]').onclick=()=>move(-1);root.querySelector('[data-next]').onclick=()=>move(1);cards.forEach((c,i)=>{c.onclick=e=>{if(i!==pos){pos=i;update()}else if(e.target.closest('.flip-open')){flip(c,true);c.querySelector('.flip-close').focus()}else if(e.target.closest('.flip-close')){flip(c,false);c.querySelector('.flip-open').focus()}}});root.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);cards[pos]?.focus()}};let start;root.onpointerdown=e=>start=e.clientX;root.onpointerup=e=>{if(start!==undefined&&Math.abs(e.clientX-start)>35)move(e.clientX<start?1:-1);start=undefined};update()}
function updateLayer(){main.querySelectorAll('.interactive-layer').forEach(el=>{let i=+el.dataset.layer;el.style.transform=`translate(${assembled?180:i===layer?220:145}px,${assembled?100+i*17:48+i*51}px)`;el.querySelector('.top').setAttribute('fill',i===layer?'#5eead4':'#256079')});main.querySelectorAll('.layer-picks button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.layer===layer)));main.querySelector('#layer-title').textContent=comps[layer];main.querySelector('#layer-desc').textContent=desc[layer];main.querySelector('#layer-count').textContent=`${ranges[layer+1]-ranges[layer]} principios asociados`;main.querySelector('[data-assemble] span').textContent=assembled?'Separar capas':'Ensamblar modelo'}
main.addEventListener('click',e=>{const b=e.target.closest('button,[data-layer]');if(!b)return;const d=b.dataset;if(d.jumpPrinciple!==undefined){openPrinciple(+d.jumpPrinciple)}else if(d.showObjectives!==undefined){const existing=main.querySelector('.coso-objectives-panel');existing?.remove();const panel=document.createElement('div');panel.className='coso-objectives-panel';panel.setAttribute('role','status');panel.innerHTML='<strong>Objetivos del marco</strong><span>Operaciones · Información · Cumplimiento</span><small>Relación transversal: los principios contribuyen al sistema de control interno, no a una única categoría de objetivo.</small><button type="button" class="action secondary" data-close-objectives>Cerrar</button>';main.querySelector('#cover')?.after(panel)}else if(d.closeObjectives!==undefined){main.querySelector('.coso-objectives-panel')?.remove()}else if(d.wheelShow!==undefined){homeMode=1;render()}else if(d.sourceUnit!==undefined){window.cosoOpenDocumentUnit?.(+d.sourceUnit)}else if(d.home!==undefined){homeMode=+d.home;if(homeMode===0)choose(1);else if(homeMode===1)choose(2);else choose(3)}else if(d.openLibrary!==undefined){choose(4)}else if(d.homeOpen!==undefined){if(homeMode<2)choose(homeMode+1);else{const dialog=document.createElement('dialog');dialog.innerHTML='<h2>Objetivos</h2><p>Operaciones: eficacia y eficiencia.</p><p>Información: calidad de los informes.</p><p>Cumplimiento: leyes y regulaciones.</p><button class="action">Cerrar</button>';document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal()}}else if(d.group!==undefined){group=Math.max(0,Math.min(4,group+ +d.group));render()}else if(d.principles!==undefined||d.layerPrinciples!==undefined){group=d.principles!==undefined?+d.principles:layer;choose(2)}else if(d.layer!==undefined){layer=+d.layer;assembled=false;updateLayer()}else if(d.assemble!==undefined){assembled=!assembled;updateLayer()}else if(d.answer!==undefined&&answer<0){answer=+d.answer;if(answer===questions[qi].c)score++;render()}else if(d.nextQuestion!==undefined){qi++;answer=-1;render()}else if(d.reset!==undefined){qi=0;answer=-1;score=0;render()}});main.addEventListener('keydown',e=>{if(e.target.matches('.interactive-layer')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
main.addEventListener('pointerover',e=>{const n=e.target.closest('[data-principle]');if(n){const t=main.querySelector('.coso-wheel-tip');if(t)t.textContent=`${+n.dataset.principle+1}. ${principles[+n.dataset.principle]}`}});
main.addEventListener('click',e=>{const n=e.target.closest('[data-principle]');if(n)openPrinciple(+n.dataset.principle)});
main.addEventListener('keydown',e=>{const n=e.target.closest('[data-principle]');if(n&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openPrinciple(+n.dataset.principle)}});
function fromHash(){choose(Math.max(0,ids.indexOf(location.hash.slice(1))),false)}window.addEventListener('popstate',fromHash);window.addEventListener('hashchange',fromHash);fromHash();window.addEventListener('pagehide',()=>motor.destroy(),{once:true});

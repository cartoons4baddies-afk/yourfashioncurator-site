(() => {
'use strict';
const count=100, ratio=595.5/842.25;
const $=id=>document.getElementById(id);
const reader=$('reader'), viewport=$('viewport'), stage=$('stage'), book=$('book'), left=$('left'), right=$('right'), input=$('page');
let page=1,zoom=1,spread=true,animating=false,pointer=null,animationTimer=0,turnToken=0,finishTurn=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const src=n=>'issue-001/'+String(n).padStart(3,'0')+'.webp';
function valid(n){return n>=1&&n<=count}
function pages(n,wide=spread){if(!wide)return [0,n];return n===1?[0,1]:[n,n+1<=count?n+1:0]}
function normalize(n){n=Math.min(count,Math.max(1,Math.round(n)||1));return spread&&n>1?n-n%2:n}
function image(n){const im=new Image();im.src=src(n);im.alt='Magazine page '+n;im.draggable=false;return im}
function paint(el,n){el.replaceChildren();el.classList.toggle('empty',!valid(n));if(!valid(n))return;const im=image(n);im.addEventListener('error',()=>{const msg=document.createElement('button');msg.className='failed';msg.textContent='Page '+n+' — tap to retry';msg.onclick=()=>paint(el,n);el.replaceChildren(msg)},{once:true});el.append(im)}
const cache=new Map();
function preload(n){if(!valid(n)||cache.has(n))return;cache.set(n,image(n));if(cache.size>12)cache.delete(cache.keys().next().value)}
function setControls(){const [l,r]=pages(page);input.value=page;$('status').textContent='Page'+(l&&r?'s '+l+'–'+r:' '+(l||r))+' of '+count;$('prev').disabled=page===1;$('first').disabled=page===1;$('next').disabled=(l||r)===count;$('last').disabled=(l||r)===count;$('minus').disabled=zoom<=1;$('plus').disabled=zoom>=3;$('fit').textContent=Math.round(zoom*100)+'%'}
function update(){setControls();for(let n=page-2;n<=page+4;n++)preload(n)}
function render(){const [l,r]=pages(page);paint(left,l);paint(right,r);update()}
function resize(){const oldSpread=spread;spread=viewport.clientWidth>=560;book.classList.toggle('spread',spread);book.classList.toggle('single',!spread);if(oldSpread!==spread){stopAnimation();page=normalize(page);render()}const px=viewport.clientWidth<=540?58:76;const py=viewport.clientWidth<=540?20:36;let w=Math.max(70,Math.min((viewport.clientWidth-px)/(spread?2:1),(viewport.clientHeight-py)*ratio));const h=w/ratio;book.style.setProperty('--page-w',w*zoom+'px');book.style.setProperty('--page-h',h*zoom+'px');viewport.classList.toggle('zoomed',zoom>1)}
function stopAnimation(){
 ++turnToken;
 clearTimeout(animationTimer);
 const finish=finishTurn;finishTurn=null;
 if(finish)finish();
 book.querySelector('.sheet')?.remove();
 animating=false;
}
// Decode every surface BEFORE exposing it, so no blank or wrong facing page flashes.
async function prepare(n){
 if(!valid(n))return null;
 const im=image(n);
 if(im.decode)await im.decode();
 else if(!im.complete)await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject});
 if(!im.naturalWidth)throw Error('Page image unavailable');
 return im;
}
function mount(el,n,im){
 el.classList.toggle('empty',!valid(n));el.replaceChildren();
 if(im){im.alt='Magazine page '+n;el.append(im)}
}
function face(im,cls){
 const el=document.createElement('div');el.className='face '+cls;
 if(im){im.alt='';el.append(im)}
 return el;
}
async function go(n,flip=true){
 if(animating)return;
 const dest=normalize(n);if(dest===page)return;
 const previous=page,wide=spread,old=pages(previous,wide),target=pages(dest,wide),forward=dest>previous;
 const adjacent=wide?Math.abs(dest-previous)<=2:Math.abs(dest-previous)===1;
 const front=forward?old[1]:(wide?old[0]:old[1]);
 if(!flip||!adjacent||reduced.matches||zoom>1||!valid(front)){page=dest;render();return}
 animating=true;const token=++turnToken;
 const back=wide?(forward?target[0]:target[1]):0;
 const under=wide?(forward?target[1]:target[0]):target[1];
 let frontIm,backIm,underIm;
 try{[frontIm,backIm,underIm]=await Promise.all([prepare(front),prepare(back),prepare(under)])}
 catch{if(token===turnToken){animating=false;page=dest;render()}return}
 if(token!==turnToken)return;
 const sheet=document.createElement('div');sheet.className='sheet '+(forward?'forward':'backward');
 sheet.setAttribute('aria-hidden','true');
 sheet.append(face(frontIm,'front'));
 if(wide)sheet.append(face(backIm,'back'));
 // Only expose the page BELOW the turning leaf. The other page remains stationary.
 const underneath=wide?(forward?right:left):right;
 const landing=forward?left:right;
 // Insert the opaque leaf and update the underlying surface in the same frame.
 book.append(sheet);mount(underneath,under,underIm);
 finishTurn=()=>{
  if(wide)mount(landing,back,backIm);
  page=dest;update();
 };
 sheet.addEventListener('animationend',stopAnimation,{once:true});
 animationTimer=setTimeout(stopAnimation,1100);
}
function next(){go(spread?page===1?2:page+2:page+1)}
function prev(){go(spread?page===2?1:page-2:page-1)}
$('next').onclick=next;$('prev').onclick=prev;$('first').onclick=()=>go(1,false);$('last').onclick=()=>go(count,false);
$('jump').onsubmit=e=>{e.preventDefault();if(input.checkValidity())go(Number(input.value),false);input.value=page};
input.addEventListener('change',()=>{if(input.checkValidity())go(Number(input.value),false);input.value=page});
function setZoom(n){stopAnimation();zoom=Math.min(3,Math.max(1,n));resize();setControls();viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;viewport.scrollTop=(viewport.scrollHeight-viewport.clientHeight)/2}
$('minus').onclick=()=>setZoom(zoom-.5);$('plus').onclick=()=>setZoom(zoom+.5);$('fit').onclick=()=>setZoom(1);
$('full').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen?.();return}try{if(!reader.requestFullscreen)throw Error('unsupported');await reader.requestFullscreen()}catch{if(window.parent!==window)window.open(location.href,'_blank','noopener');else $('status').textContent='Fullscreen is not supported on this device.'}};
document.addEventListener('fullscreenchange',()=>{$('full').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen');resize()});
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();next()}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();prev()}else if(e.key==='Home'){e.preventDefault();go(1,false)}else if(e.key==='End'){e.preventDefault();go(count,false)}});
book.addEventListener('pointerdown',e=>{if(zoom!==1||e.button!==0||e.target.closest('button'))return;pointer={x:e.clientX,y:e.clientY,id:e.pointerId};book.setPointerCapture?.(e.pointerId)});
book.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)){dx<0?next():prev()}else if(Math.abs(dx)<9&&Math.abs(dy)<9){const midpoint=book.getBoundingClientRect().left+book.clientWidth/2;e.clientX<midpoint?prev():next()}});
book.addEventListener('pointercancel',()=>pointer=null);
new ResizeObserver(resize).observe(viewport);resize();render();
})();

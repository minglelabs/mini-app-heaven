/* The home page is a feed: every game sits in a frame of its own (index.html), plays by itself while it waits, is handed to the player on a tap
   and can stand still at any moment. server.js puts this file at the very top of every game page. It has to come first, because it
   takes over the page's clock, timers and sound: a paused game stops exactly where it is and later goes on from there without noticing.
   A game page offers one function for it, feed(self): start again from the first scene, played by itself (true) or by the player (false).
   feed(false) runs inside the player's tap, so it is the place to switch the sound on. An opening that is already running just goes on.
   A game with levels gets the one to start with as feed(false,l), counted from 0: the player goes on after the last one they beat.
   A game page opened on its own (solo, without ?feed=1) only uses adslop.pause() and go(), for the button that starts a round over (again.js). */
(()=>{
// Cloudflare puts a script of its own into every page it passes on to a browser. A game page may not load it, and that failure must not look like a broken game (the pages report every failed load, and the feed then closes them)
addEventListener('error',e=>{if(/(^|\.)cloudflareinsights\.com$/.test((()=>{try{return new URL(e.target.src).hostname}catch{return''}})()))e.stopImmediatePropagation()},true);
const W=window,root=document.documentElement,solo=W.parent===W||!/[?&]feed=1/.test(location.search);
if(!solo)root.classList.add('feed','demo');
const own=n=>W[n].bind(W),raf=own('requestAnimationFrame'),caf=own('cancelAnimationFrame'),set=own('setTimeout'),clear=own('clearTimeout'),real=performance.now.bind(performance);
let paused=false,since=0,off=0,T=0,id=0,self=!solo,ended=false;
// frames asked for and timers running. While paused they are only kept, with the time each timer still has to go
const frames=new Map(),timers=new Map();
const ask=f=>{f.h=raf(t=>{f.h=0;if(paused)return;frames.delete(f.id);f.cb(T=Math.max(T,t-off))})};
const arm=t=>{t.at=real();t.h=set(()=>{if(t.every){t.left=t.ms;arm(t)}else timers.delete(t.id);t.f(...t.a)},t.left)};
const add=(f,ms,a,every)=>{ms=Math.max(every?4:0,+ms||0);const t={id:++id,f,a,every,ms,left:ms};timers.set(t.id,t);if(!paused)arm(t);return t.id};
performance.now=()=>(paused?since:real())-off;
W.requestAnimationFrame=cb=>{const f={id:++id,cb,h:0};frames.set(f.id,f);if(!paused)ask(f);return f.id};
W.cancelAnimationFrame=i=>{const f=frames.get(i);if(f){caf(f.h);frames.delete(i)}};
W.setTimeout=(f,ms,...a)=>add(f,ms,a,false);W.setInterval=(f,ms,...a)=>add(f,ms,a,true);
W.clearTimeout=W.clearInterval=i=>{const t=timers.get(i);if(t){clear(t.h);timers.delete(i)}};
// sound and films. A game wakes its sound by itself when the page comes back to the front; not while it is paused
const sounds=new Set(),media=new Set(),M=HTMLMediaElement.prototype,play=M.play;
for(const n of['AudioContext','webkitAudioContext']){const C=W[n];if(C)W[n]=class extends C{constructor(...a){super(...a);sounds.add(this)}resume(){return paused?Promise.resolve():super.resume()}}}
M.play=function(){media.add(this);if(paused){this.held=true;return Promise.resolve()}return play.call(this)};
// a game that plays by itself must not make the phone buzz
const buzz=navigator.vibrate?.bind(navigator);if(buzz)navigator.vibrate=p=>!self&&!paused&&buzz(p);
// graphics memory is given back at once when the frame goes: phones allow only a few at a time
const gls=new Set(),C=HTMLCanvasElement.prototype,get=C.getContext;
C.getContext=function(k,...a){const c=get.call(this,k,...a);if(c&&/webgl/.test(k))gls.add(c);return c};

const css=document.createElement('style');
css.textContent='.feed #start,.feed button#lv,.feed #endM{display:none!important}.demo #tip,.demo #stick,.demo #end{visibility:hidden!important}';document.head.append(css);
// the end card: the feed lets go of the game when it comes up. A game that plays by itself starts over instead
if(!solo)addEventListener('DOMContentLoaded',()=>{const e=document.getElementById('end');if(e)new MutationObserver(()=>{const on=e.style.display==='flex';if(on===ended)return;ended=on;
 if(!self)adslopSays({adslop:'end',on},'*');else if(on)W.setTimeout(()=>{if(self&&ended)W.feed(true)},1500)}).observe(e,{attributes:true,attributeFilter:['style']})});
if(!solo)addEventListener('keydown',e=>{if(e.key==='Escape')adslopSays({adslop:'esc'},'*')});
// a key that is down when the game is held is let go: its keyup goes elsewhere
const down=new Map();addEventListener('keydown',e=>down.set(e.code,e.key),true);addEventListener('keyup',e=>down.delete(e.code),true);
// a paused picture has to be drawn again when its size changes; no time passes in that frame
addEventListener('resize',()=>set(()=>{if(!paused)return;const held=[...frames.values()];for(const f of held){frames.delete(f.id);f.cb(T)}},80));

W.adslop={
 pause(){if(paused)return;for(const[code,key]of[...down])W.dispatchEvent(new KeyboardEvent('keyup',{key,code}));since=real();paused=true;for(const f of frames.values()){caf(f.h);f.h=0}for(const t of timers.values()){clear(t.h);t.left=Math.max(0,t.left-(since-t.at))}
  for(const s of sounds)if(s.state==='running')s.suspend().catch(()=>{});for(const m of media)if(!m.paused){m.held=true;m.pause()}},
 go(){if(!paused)return;off+=real()-since;paused=false;for(const f of frames.values())ask(f);for(const t of timers.values())arm(t);
  for(const s of sounds)s.resume().catch(()=>{});for(const m of media)if(m.held){m.held=false;play.call(m).catch(()=>{})}},
 demo(){self=true;root.classList.add('demo');W.feed(true)},
 play(l=0){self=false;root.classList.remove('demo');this.go();W.feed(false,l);W.focus()},
 // the end card's button under the finger (x and y from 0 to 1), or its main one
 press(x,y){this.go();(document.elementFromPoint(x*innerWidth,y*innerHeight)?.closest('#end button')||document.getElementById('endB')).click();W.focus()},
 // the same round over, for the player
 again(){this.go();W.replay();W.focus()},
 drop(){this.pause();for(const s of sounds)s.close().catch(()=>{});for(const c of gls)c.getExtension('WEBGL_lose_context')?.loseContext()}};
})();

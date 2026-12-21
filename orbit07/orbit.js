'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const film=$('#film'), watch=$('#watch'), drawer=$('#drawer'), shelf=$('#chapters'), nav=$('nav'), menu=$('#menu'), tuner=$('#signal iframe');
const D=DATA.episode1.chapters,pad=n=>('0'+n).slice(-2),fmt=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const smooth=matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
let current=-1, ambient=false, active='', held=false;
const bed=$('#bed'),sfx=$('#sfx');
bed.volume=.48;
function sound(){if(ambient&&!document.hidden&&!watch.open&&!drawer.open)bed.play().catch(()=>{ambient=false;updateSound()});else bed.pause()}
function updateSound(){$('#amb').setAttribute('aria-pressed',ambient);$('#soundLabel').textContent=ambient?'环境音开':'环境音'}
$('#amb').onclick=()=>{ambient=!ambient;updateSound();sound()};
document.addEventListener('visibilitychange',sound);
const fs=$('#full');fs.hidden=!document.fullscreenEnabled;
fs.onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})};
document.addEventListener('fullscreenchange',()=>{const y=!!document.fullscreenElement;fs.title=y?'退出全屏':'全屏';fs.setAttribute('aria-label',fs.title);fs.querySelector('use').setAttribute('href',y?'#i-reduce':'#i-expand')});
function closeMenu(){nav.classList.remove('open');menu.setAttribute('aria-expanded',false)}
menu.onclick=()=>menu.setAttribute('aria-expanded',nav.classList.toggle('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!nav.contains(e.target))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
$('#brand').onclick=e=>{e.preventDefault();closeMenu();scrollTo({top:0,behavior:smooth})};
function openPanel(id){
 closeMenu();if(id==='home'){$('#brand').click();return}
 active=id;
 const [name,code]={records:['飞船档案','SHIP LOG'],next:['下集预告','EPISODE 02'],signal:['信号解码','RADIO 071']}[id];
 $('#panelTitle').textContent=name;$('#label').textContent=code;
 $$('#drawer section').forEach(el=>el.hidden=el.id!==id);
 if(id==='signal')tuner.src='signal.html';
 drawer.showModal();drawer.scrollTop=0;sound()
}
$$('[data-go]').forEach(el=>el.onclick=()=>openPanel(el.dataset.go));
for(const d of [drawer,watch]){
 d.querySelector('.exit').onclick=()=>d.close();
 d.onclick=e=>{if(e.target!==d)return;let b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}
}
drawer.onclose=()=>{tuner.removeAttribute('src');sfx.pause();active='';sound()};
$('#ep2text').textContent=DATA.episode2.intro;
$('#files').innerHTML=DATA.files.map((f,i)=>'<article><img alt="" src="media/'+[1,3,6][i]+'.jpg"><div><h3>'+f.name+'</h3><p>'+f.text+'</p></div></article>').join('');
$('#knock').onclick=()=>{sfx.currentTime=0;sfx.play()};sfx.onplaying=()=>$('#knock span').textContent='正在播放…';sfx.onpause=()=>$('#knock span').textContent='试听三声敲击';
function play(t=0){
 closeMenu();
 if(!watch.open)watch.showModal();
 sound();film.currentTime=t;film.play().catch(()=>{});
 mark();
}
$('#play').onclick=()=>play();
watch.onclose=()=>{film.pause();sound()};
function mark(){
 let i=D.findLastIndex(c=>c.t<=film.currentTime+.01);
 if(i===current&&$('#now').textContent)return;
 current=i;$('#now').innerHTML=i<0?'片头　·　敲门声':'<b>'+pad(i+1)+'</b>　'+D[i].title;
 $('#backCh').disabled=i<0;$('#nextCh').disabled=i===D.length-1;
 [...shelf.children].forEach((b,j)=>b.classList.toggle('on',j===i))
}
film.ontimeupdate=mark;film.onseeked=mark;
$('#backCh').onclick=()=>play(current>0?D[current-1].t:0);
$('#nextCh').onclick=()=>{if(current+1<D.length)play(D[current+1].t)};
D.forEach((c,i)=>{
 let b=document.createElement('button');b.className='ch';b.title=c.desc;b.setAttribute('aria-label','播放第'+(i+1)+'章 '+c.title+' '+fmt(c.t));
 b.innerHTML='<img src="media/'+i+'.jpg" alt=""><time>'+fmt(c.t)+'</time><strong><i>'+pad(i+1)+'</i>'+c.title+'</strong><svg><use href="#i-play"/></svg>';
 b.onclick=()=>play(c.t);shelf.appendChild(b)
});
const step=()=>shelf.children[1].offsetLeft-shelf.children[0].offsetLeft;
function chapterUpdate(){
 const x=shelf.scrollLeft,m=shelf.scrollWidth-shelf.clientWidth;
 $('#prev').disabled=x<=2;$('#forward').disabled=x>=m-2;
 $('#first').textContent=pad(1+Math.round(x/step()));
 $('.track i').style.width=(12.5+87.5*x/Math.max(1,m))+'%';
}
function move(d){shelf.scrollBy({left:d*step()*Math.max(1,Math.floor((shelf.clientWidth+1)/step())),behavior:smooth})}
$('#prev').onclick=()=>move(-1);$('#forward').onclick=()=>move(1);
shelf.onscroll=chapterUpdate;window.addEventListener('resize',chapterUpdate);chapterUpdate();
const canvas=$('#dust'),ctx=canvas.getContext('2d');
let w,h,ratio;
function size(){ratio=Math.min(2,devicePixelRatio);w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*ratio;canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0)}
size();window.addEventListener('resize',size);
const points=Array.from({length:280},()=>[Math.random(),Math.random()*.84,Math.random(),Math.random()*6.28]);
let px=0,py=0,mx=0,my=0,last=-99;
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}});
function stars(t){
 if(smooth==='smooth')requestAnimationFrame(stars);
 if(t-last<33||document.hidden||watch.open||drawer.open)return;last=t;
 px+=.045*(mx-px);py+=.045*(my-py);
 ctx.clearRect(0,0,w,h);
 for(const [x,y,z,p] of points){
  const a=(x+t*(.0000014+z*.000001))%1,b=(y+t*.0000009*z)%.84;
  if(a>.5&&a<.9&&b>.075)continue;
  ctx.globalAlpha=(.14+.21*z+.1*Math.sin(p+t*.001))*Math.min(1,(.84-b)*6);
  ctx.fillStyle=z>.94?'#ff915b':'#d0e2ff';
  ctx.beginPath();ctx.arc(a*w+px*34*z,b*h+py*28*z,.32+z*z*1.15,0,6.3);ctx.fill()
 }
}
stars(0);
const start=Date.now();setInterval(()=>{$('#mission').textContent='02:16:'+pad(Math.floor((Date.now()-start)/1000)%60)},1000);

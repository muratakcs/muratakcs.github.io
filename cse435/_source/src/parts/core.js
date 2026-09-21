/* ---------- theme ---------- */
(function(){
  var KEY='cse435-theme';
  function apply(t){ if(t) document.documentElement.setAttribute('data-theme',t);
                     else document.documentElement.removeAttribute('data-theme'); }
  try{ var saved=localStorage.getItem(KEY); if(saved) apply(saved); }catch(e){}
  window.cycleTheme=function(){
    var cur=document.documentElement.getAttribute('data-theme');
    var next = cur==='dark' ? 'light' : (cur==='light' ? null : 'dark');
    apply(next);
    try{ next?localStorage.setItem(KEY,next):localStorage.removeItem(KEY); }catch(e){}
    var b=document.getElementById('themeBtn');
    if(b) b.textContent = next===null ? 'theme: auto' : 'theme: '+next;
    window.dispatchEvent(new Event('themechange'));
  };
  document.addEventListener('DOMContentLoaded',function(){
    var b=document.getElementById('themeBtn');
    if(b){ var cur=document.documentElement.getAttribute('data-theme');
           b.textContent = cur ? 'theme: '+cur : 'theme: auto';
           b.addEventListener('click',window.cycleTheme); }
  });
})();
/* ---------- tiny helpers ---------- */
function $(id){ return document.getElementById(id); }
function el(tag,cls,txt){ var e=document.createElement(tag); if(cls)e.className=cls;
  if(txt!==undefined)e.textContent=txt; return e; }
function css(name){ return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function setCells(host,str,opts){
  opts=opts||{}; host.textContent='';
  if(!str.length){ var e=el('span','chip','ε (empty string)'); host.appendChild(e); return; }
  for(var i=0;i<str.length;i++){
    var c=el('span','cell',str[i]);
    if(opts.now===i) c.className='cell now';
    else if(opts.done!==undefined && i<opts.done) c.className='cell done';
    if(opts.classes && opts.classes[i]) c.className='cell '+opts.classes[i];
    host.appendChild(c);
  }
}

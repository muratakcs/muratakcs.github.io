/* =========================================================================
   Machine — canvas renderer + light editor for state diagrams.
   Works for DFA / NFA / PDA / TM: it only ever draws states and labelled
   arrows, so the label text is whatever the caller puts there.
   ========================================================================= */
function Machine(canvas, opts){
  this.c = canvas; this.ctx = canvas.getContext('2d');
  this.opts = opts || {};
  this.states = [];          // {id,name,x,y,accept}
  this.start = null;
  this.edges = [];           // {from,to,label}
  this.active = [];          // ids to highlight
  this.flash = null;         // id drawn with the "live" ring
  this.mode = 'move';
  this.drag = null; this.linkFrom = null;
  this.R = 24;
  var self = this;
  ['pointerdown','pointermove','pointerup','pointerleave','dblclick'].forEach(function(ev){
    canvas.addEventListener(ev, function(e){ self['on_'+ev](e); });
  });
  window.addEventListener('resize', function(){ self.resize(); });
  window.addEventListener('themechange', function(){ self.draw(); });
  this.resize();
}
Machine.prototype.resize = function(){
  var r = this.c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  this.c.width = Math.max(1, Math.round(r.width * d));
  this.c.height = Math.max(1, Math.round(r.height * d));
  this.ctx.setTransform(d,0,0,d,0,0);
  this.W = r.width; this.H = r.height;
  this.draw();
};
Machine.prototype.setModel = function(m){
  var old = {}; this.states.forEach(function(s){ old[s.id] = s; });
  var self = this, n = m.states.length;
  this.states = m.states.map(function(s, i){
    var prev = old[s.id];
    var ang = -Math.PI/2 + i * 2*Math.PI/Math.max(1,n);
    var rad = Math.min(self.W, self.H)*0.33;
    return { id:s.id, name:s.name!==undefined?s.name:s.id, accept:!!s.accept,
             x: prev? prev.x : self.W/2 + rad*Math.cos(ang),
             y: prev? prev.y : self.H/2 + rad*Math.sin(ang) };
  });
  this.start = m.start; this.edges = m.edges || [];
  this.draw();
};
Machine.prototype.setActive = function(ids){ this.active = ids || []; this.draw(); };
Machine.prototype.byId = function(id){ return this.states.filter(function(s){return s.id===id;})[0]; };
Machine.prototype.hit = function(x,y){
  for(var i=this.states.length-1;i>=0;i--){ var s=this.states[i];
    if((x-s.x)*(x-s.x)+(y-s.y)*(y-s.y) <= (this.R+4)*(this.R+4)) return s; }
  return null;
};
Machine.prototype.pos = function(e){
  var r = this.c.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
Machine.prototype.on_pointerdown = function(e){
  var p = this.pos(e), s = this.hit(p.x,p.y);
  if(this.mode === 'link'){
    if(s){ if(this.linkFrom===null){ this.linkFrom = s.id; } 
           else { var f=this.linkFrom; this.linkFrom=null;
                  if(this.opts.onLink) this.opts.onLink(f, s.id); } }
    else this.linkFrom = null;
    this.draw(); return;
  }
  if(this.mode === 'accept'){ if(s && this.opts.onAccept) this.opts.onAccept(s.id); return; }
  if(this.mode === 'start'){ if(s && this.opts.onStart) this.opts.onStart(s.id); return; }
  if(this.mode === 'erase'){ if(s && this.opts.onErase) this.opts.onErase(s.id); return; }
  if(s){ this.drag = { s:s, dx:p.x-s.x, dy:p.y-s.y }; this.c.setPointerCapture(e.pointerId); }
  else if(this.mode==='add' && this.opts.onAdd){ this.opts.onAdd(p.x, p.y); }
};
Machine.prototype.on_pointermove = function(e){
  if(!this.drag) return;
  var p = this.pos(e);
  this.drag.s.x = Math.max(this.R+2, Math.min(this.W-this.R-2, p.x - this.drag.dx));
  this.drag.s.y = Math.max(this.R+2, Math.min(this.H-this.R-2, p.y - this.drag.dy));
  this.draw();
};
Machine.prototype.on_pointerup = function(){ this.drag = null; };
Machine.prototype.on_pointerleave = function(){ this.drag = null; };
Machine.prototype.on_dblclick = function(e){
  var p = this.pos(e), s = this.hit(p.x,p.y);
  if(s && this.opts.onAccept) this.opts.onAccept(s.id);
};
Machine.prototype.arrange = function(){
  var n = this.states.length, self = this;
  var rad = Math.min(this.W, this.H)*0.34;
  this.states.forEach(function(s,i){
    var a = -Math.PI/2 + i*2*Math.PI/Math.max(1,n);
    s.x = self.W/2 + rad*Math.cos(a); s.y = self.H/2 + rad*Math.sin(a);
  });
  this.draw();
};
Machine.prototype.draw = function(){
  var g = this.ctx, self = this;
  if(!g) return;
  var INK=css('--ink'), INK2=css('--ink-2'), RULE=css('--rule-2'),
      SURF=css('--surface'), AC=css('--accent'), ACS=css('--accent-soft'),
      LV=css('--live'), LVS=css('--live-soft'), BG=css('--bg');
  g.clearRect(0,0,this.W,this.H);
  g.fillStyle = BG; g.fillRect(0,0,this.W,this.H);

  // group parallel edges so they fan out instead of overlapping
  var groups = {};
  this.edges.forEach(function(e){
    var k = e.from<e.to ? e.from+'~'+e.to : e.to+'~'+e.from;
    (groups[k] = groups[k] || []).push(e);
  });
  Object.keys(groups).forEach(function(k){
    groups[k].forEach(function(e,i){ e._i = i; e._n = groups[k].length; });
  });

  g.lineWidth = 1.6; g.font = '12px '+ (css('--mono')||'monospace');
  this.edges.forEach(function(e){
    var a = self.byId(e.from), b = self.byId(e.to);
    if(!a || !b) return;
    g.strokeStyle = INK2; g.fillStyle = INK2;
    if(a === b){ self._loop(a, e.label, INK2, SURF); return; }
    var dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L;
    var off = (e._i - (e._n-1)/2) * 30 + (a.id<b.id? 0 : 0);
    var mx=(a.x+b.x)/2 - uy*off, my=(a.y+b.y)/2 + ux*off;
    var sx=a.x+ux*self.R, sy=a.y+uy*self.R, ex=b.x-ux*self.R, ey=b.y-uy*self.R;
    // pull the endpoints onto the curve
    var t=0.08;
    sx = a.x + (mx-a.x)*t + ux*self.R*(1-t); sy = a.y + (my-a.y)*t + uy*self.R*(1-t);
    g.beginPath(); g.moveTo(sx,sy); g.quadraticCurveTo(mx,my,ex,ey); g.stroke();
    // arrowhead, aimed along the tangent at the end
    var tx=ex-mx, ty=ey-my, TL=Math.hypot(tx,ty)||1; tx/=TL; ty/=TL;
    self._head(ex,ey,tx,ty,INK2);
    var lx = 0.25*sx + 0.5*mx + 0.25*ex, ly = 0.25*sy + 0.5*my + 0.25*ey;
    self._label(e.label, lx, ly, SURF, INK);
  });

  this.states.forEach(function(s){
    var live = self.active.indexOf(s.id) >= 0;
    g.beginPath(); g.arc(s.x,s.y,self.R,0,6.284);
    g.fillStyle = live ? LVS : SURF; g.fill();
    g.lineWidth = live ? 2.6 : 1.6; g.strokeStyle = live ? LV : INK; g.stroke();
    if(s.accept){ g.beginPath(); g.arc(s.x,s.y,self.R-4.5,0,6.284);
                  g.lineWidth = live?2:1.4; g.strokeStyle = live?LV:INK; g.stroke(); }
    if(self.linkFrom === s.id){ g.beginPath(); g.arc(s.x,s.y,self.R+5,0,6.284);
                  g.setLineDash([4,3]); g.lineWidth=1.6; g.strokeStyle=AC; g.stroke(); g.setLineDash([]); }
    g.fillStyle = live ? LV : INK;
    g.font = '600 12px '+(css('--sans')||'sans-serif');
    g.textAlign='center'; g.textBaseline='middle';
    var nm = s.name.length>6 ? s.name.slice(0,5)+'…' : s.name;
    g.fillText(nm, s.x, s.y);
    if(self.start === s.id){
      g.strokeStyle = AC; g.fillStyle = AC; g.lineWidth = 2;
      g.beginPath(); g.moveTo(s.x-self.R-26, s.y); g.lineTo(s.x-self.R-3, s.y); g.stroke();
      self._head(s.x-self.R-3, s.y, 1, 0, AC);
    }
  });
};
Machine.prototype._head = function(x,y,ux,uy,col){
  var g=this.ctx, a=7, w=3.6;
  g.fillStyle=col; g.beginPath();
  g.moveTo(x,y);
  g.lineTo(x-ux*a - uy*w, y-uy*a + ux*w);
  g.lineTo(x-ux*a + uy*w, y-uy*a - ux*w);
  g.closePath(); g.fill();
};
Machine.prototype._loop = function(s,label,col,surf){
  var g=this.ctx, R=this.R, cx=s.x, cy=s.y-R-13;
  g.strokeStyle=col; g.lineWidth=1.6;
  g.beginPath(); g.arc(cx,cy,15,0.62*Math.PI,2.38*Math.PI); g.stroke();
  this._head(cx+15*Math.cos(0.62*Math.PI), cy+15*Math.sin(0.62*Math.PI), -0.55, 0.84, col);
  this._label(label, cx, cy-20, surf, css('--ink'));
};
Machine.prototype._label = function(text,x,y,bg,fg){
  var g=this.ctx;
  g.font='12px '+(css('--mono')||'monospace'); g.textAlign='center'; g.textBaseline='middle';
  var w=g.measureText(text).width;
  g.fillStyle=bg; g.globalAlpha=0.92;
  g.fillRect(x-w/2-3, y-8, w+6, 16); g.globalAlpha=1;
  g.fillStyle=fg; g.fillText(text,x,y);
};

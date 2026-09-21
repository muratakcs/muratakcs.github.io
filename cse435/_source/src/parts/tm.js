/* =========================================================================
   Turing machines.  Two-way infinite tape, Sipser-style transitions:
        start: q0
        accept: qacc
        reject: qrej
        blank: _
        q0, 0 -> q0, 0, R
   A missing transition halts and rejects (and the page says so).
   ========================================================================= */
function parseTM(text){
  var M = { states:[], index:{}, start:null, acc:null, rej:null, blank:'_',
            rules:{}, sigma:[], gamma:[], errors:[] };
  function touch(n){ if(!(n in M.index)){ M.index[n]=M.states.length; M.states.push(n); } return n; }
  String(text).split('\n').forEach(function(line, li){
    var s = line.replace(/#.*$/,'').trim(); if(!s) return;
    var d = /^(start|accept|reject|blank|states?)\s*:\s*(.*)$/i.exec(s);
    if(d){
      var v = d[2].trim().split(/[,\s]+/).filter(Boolean);
      var k = d[1].toLowerCase();
      if(k==='start'){ M.start = touch(v[0]); }
      else if(k==='accept'){ M.acc = touch(v[0]); }
      else if(k==='reject'){ M.rej = touch(v[0]); }
      else if(k==='blank'){ M.blank = v[0] || '_'; }
      else v.forEach(touch);
      return;
    }
    var parts = s.split(/->|→/);
    if(parts.length !== 2){ M.errors.push('Line '+(li+1)+': expected "q, read -> q, write, move".'); return; }
    var L = parts[0].split(',').map(function(x){return x.trim();});
    var R = parts[1].split(',').map(function(x){return x.trim();});
    if(L.length!==2 || R.length!==3){
      M.errors.push('Line '+(li+1)+': expected two items before "->" and three after.'); return; }
    var from=touch(L[0]), read=L[1], to=touch(R[0]), write=R[1], mv=R[2].toUpperCase();
    if(mv!=='L' && mv!=='R'){ M.errors.push('Line '+(li+1)+': the move must be L or R, not "'+R[2]+'".'); return; }
    if(read.length!==1 || write.length!==1){
      M.errors.push('Line '+(li+1)+': read and write must each be a single symbol.'); return; }
    [read,write].forEach(function(x){ if(M.gamma.indexOf(x)<0) M.gamma.push(x); });
    var key = from+'\u0001'+read;
    if(M.rules[key]) M.errors.push('Line '+(li+1)+': δ('+from+', '+read+') is already defined — a TM is deterministic.');
    M.rules[key] = { to:to, write:write, mv:mv, line:li+1 };
  });
  if(M.start===null && M.states.length) M.start = M.states[0];
  if(!M.states.length) M.errors.push('No transitions yet — pick an example.');
  M.sigma = M.gamma.filter(function(x){ return x !== M.blank; }).sort();
  M.gamma.sort();
  return M;
}
function tmInit(M, input){
  var tape = {};
  for(var i=0;i<input.length;i++) tape[i] = input[i];
  return { tape:tape, head:0, st:M.start, steps:0, halted:false, verdict:null, lo:0,
           hi: Math.max(0, input.length-1), lastRule:null };
}
function tmRead(M,c){ var v = c.tape[c.head]; return v === undefined ? M.blank : v; }
function tmStep(M,c){
  if(c.halted) return c;
  if(c.st === M.acc){ c.halted=true; c.verdict='accept'; return c; }
  if(c.st === M.rej){ c.halted=true; c.verdict='reject'; return c; }
  var sym = tmRead(M,c), r = M.rules[c.st+'\u0001'+sym];
  if(!r){ c.halted=true; c.verdict='stuck'; return c; }
  c.tape[c.head] = r.write;
  c.lo = Math.min(c.lo, c.head); c.hi = Math.max(c.hi, c.head);
  c.head += (r.mv === 'R' ? 1 : -1);
  c.lo = Math.min(c.lo, c.head); c.hi = Math.max(c.hi, c.head);
  c.st = r.to; c.steps++; c.lastRule = r;
  if(c.st === M.acc){ c.halted=true; c.verdict='accept'; }
  if(c.st === M.rej){ c.halted=true; c.verdict='reject'; }
  return c;
}
function tmRun(M, input, limit){
  limit = limit || 20000;
  var c = tmInit(M, input);
  while(!c.halted && c.steps < limit) tmStep(M,c);
  return c;
}
function tmTapeString(M,c,pad){
  pad = pad===undefined ? 6 : pad;
  var lo = Math.min(c.lo, c.head) - pad, hi = Math.max(c.hi, c.head) + pad;
  var out = [];
  for(var i=lo;i<=hi;i++) out.push({ i:i, s: c.tape[i]===undefined ? M.blank : c.tape[i] });
  return out;
}

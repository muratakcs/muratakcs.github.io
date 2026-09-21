/* =========================================================================
   Pushdown automata.  Sipser's convention throughout: nondeterministic,
   acceptance by final state, a transition may read ε and may pop ε and may
   push ε.  Spec syntax, one transition per line:

        start: q0
        accept: q3
        q0, eps, eps -> q1, $          read nothing, pop nothing, push $
        q1, a,   eps -> q1, X
        q2, b,   X   -> q2, eps
   ========================================================================= */
function parsePDA(text){
  var P = { states:[], index:{}, start:null, accepts:{}, rules:[], sigma:[], gamma:[], errors:[] };
  function touch(n){ if(!(n in P.index)){ P.index[n]=P.states.length; P.states.push(n); } return n; }
  var pend = [];
  String(text).split('\n').forEach(function(line, li){
    var s = line.replace(/#.*$/,'').trim(); if(!s) return;
    var d = /^(start|accept|accepting|final|states?)\s*:\s*(.*)$/i.exec(s);
    if(d){
      var names = d[2].split(/[,\s]+/).filter(Boolean);
      if(/^start$/i.test(d[1])){
        if(names.length!==1){ P.errors.push('Line '+(li+1)+': "start:" needs exactly one state.'); return; }
        P.start = touch(names[0]);
      } else if(/^states?$/i.test(d[1])) names.forEach(touch);
      else names.forEach(function(n){ pend.push(n); touch(n); });
      return;
    }
    var parts = s.split(/->|→/);
    if(parts.length !== 2){ P.errors.push('Line '+(li+1)+': expected "q, read, pop -> q, push".'); return; }
    var L = parts[0].split(',').map(function(x){ return x.trim(); });
    var R = parts[1].split(',').map(function(x){ return x.trim(); });
    if(L.length !== 3 || R.length < 1 || R.length > 2){
      P.errors.push('Line '+(li+1)+': expected three items before "->" and up to two after.'); return; }
    function norm(x){ return (x===''||x==='eps'||x==='ε'||x==='_') ? 'ε' : x; }
    var from=touch(L[0]), read=norm(L[1]), pop=norm(L[2]), to=touch(R[0]), push=norm(R[1]===undefined?'ε':R[1]);
    [[read,'read'],[pop,'pop'],[push,'push']].forEach(function(pr){
      if(pr[0]!=='ε' && pr[0].length>1)
        P.errors.push('Line '+(li+1)+': "'+pr[0]+'" must be a single symbol (or eps).');
    });
    if(read!=='ε' && P.sigma.indexOf(read)<0) P.sigma.push(read);
    [pop,push].forEach(function(x){ if(x!=='ε' && P.gamma.indexOf(x)<0) P.gamma.push(x); });
    P.rules.push({ from:from, read:read, pop:pop, to:to, push:push, line:li+1 });
  });
  pend.forEach(function(n){ P.accepts[n]=true; });
  if(P.start===null && P.states.length) P.start = P.states[0];
  if(!P.states.length) P.errors.push('No transitions yet — pick an example to start from.');
  P.sigma.sort(); P.gamma.sort();
  return P;
}
function pdaToModel(P){
  var byPair={}, edges=[];
  P.rules.forEach(function(r){
    var k=r.from+'->'+r.to;
    if(!byPair[k]){ byPair[k]={from:r.from,to:r.to,ls:[]}; edges.push(byPair[k]); }
    var lab = r.read+','+r.pop+'→'+r.push;
    if(byPair[k].ls.indexOf(lab)<0) byPair[k].ls.push(lab);
  });
  return {
    states: P.states.map(function(s){ return {id:s,name:s,accept:!!P.accepts[s]}; }),
    start: P.start,
    edges: edges.map(function(e){ return {from:e.from,to:e.to,
      label: e.ls.length>2 ? e.ls.slice(0,2).join('  ')+' …' : e.ls.join('  ')}; })
  };
}
/* Breadth-first search over configurations; returns an accepting path if one exists. */
function pdaRun(P, w, limits){
  limits = limits || {};
  var MAXC = limits.configs || 30000, MAXS = limits.stack || 120;
  if(P.start===null) return { ok:false, explored:0, path:null, reason:'no start state' };
  var seen = {}, q = [], head = 0, explored = 0, truncated = false;
  function key(c){ return c.st+'|'+c.pos+'|'+c.stk; }
  var init = { st:P.start, pos:0, stk:'', prev:-1, rule:null };
  q.push(init); seen[key(init)] = true;
  var goal = -1;
  while(head < q.length && explored < MAXC){
    var i = head++, c = q[i]; explored++;
    if(c.pos === w.length && P.accepts[c.st]){ goal = i; break; }
    var top = c.stk.length ? c.stk[c.stk.length-1] : null;
    for(var k=0;k<P.rules.length;k++){
      var r = P.rules[k];
      if(r.from !== c.st) continue;
      if(r.read !== 'ε' && (c.pos >= w.length || w[c.pos] !== r.read)) continue;
      if(r.pop !== 'ε' && top !== r.pop) continue;
      var stk = r.pop === 'ε' ? c.stk : c.stk.slice(0,-1);
      if(r.push !== 'ε') stk = stk + r.push;
      if(stk.length > MAXS){ truncated = true; continue; }
      var nc = { st:r.to, pos:c.pos + (r.read==='ε'?0:1), stk:stk, prev:i, rule:r };
      var kk = key(nc);
      if(seen[kk]) continue;
      seen[kk] = true; q.push(nc);
    }
  }
  if(explored >= MAXC) truncated = true;
  if(goal < 0) return { ok:false, explored:explored, path:null, truncated:truncated };
  var path = [], cur = goal;
  while(cur >= 0){ path.unshift(q[cur]); cur = q[cur].prev; }
  return { ok:true, explored:explored, path:path, truncated:truncated };
}

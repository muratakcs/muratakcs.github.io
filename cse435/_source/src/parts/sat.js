/* =========================================================================
   Boolean satisfiability, brute force, and the 3SAT -> CLIQUE reduction.
   Input: one clause per line, or  (a | ~b | c) & (…).  "~" or "-" negates.
   ========================================================================= */
function parseCNF(text){
  var F = { clauses:[], vars:[], errors:[] };
  var body = String(text).replace(/#.*$/gm,'');
  var chunks = body.split(/&|\n/).map(function(s){ return s.replace(/[()]/g,'').trim(); })
                   .filter(function(s){ return s.length; });
  chunks.forEach(function(ch, i){
    var lits = ch.split(/\||\s+|,/).map(function(s){ return s.trim(); }).filter(Boolean);
    if(!lits.length) return;
    var cl = lits.map(function(t){
      var neg = false;
      while(t[0]==='~' || t[0]==='-' || t[0]==='!'){ neg = !neg; t = t.slice(1); }
      if(!t.length){ F.errors.push('Clause '+(i+1)+': a bare negation sign.'); return null; }
      if(F.vars.indexOf(t) < 0) F.vars.push(t);
      return { v:t, neg:neg };
    }).filter(Boolean);
    if(cl.length) F.clauses.push(cl);
  });
  if(!F.clauses.length) F.errors.push('No clauses yet.');
  if(F.vars.length > 24) F.errors.push('That is ' + F.vars.length + ' variables — brute force stops at 24.');
  return F;
}
function cnfShow(F){
  return F.clauses.map(function(c){
    return '(' + c.map(function(l){ return (l.neg?'¬':'') + l.v; }).join(' ∨ ') + ')';
  }).join(' ∧ ');
}
function evalCNF(F, asg){
  for(var i=0;i<F.clauses.length;i++){
    var ok = false, c = F.clauses[i];
    for(var j=0;j<c.length;j++){ if(!!asg[c[j].v] !== c[j].neg){ ok = true; break; } }
    if(!ok) return { sat:false, failed:i };
  }
  return { sat:true, failed:-1 };
}
function bruteForce(F){
  var n = F.vars.length, total = Math.pow(2,n), tried = 0;
  var t0 = (performance && performance.now) ? performance.now() : Date.now();
  for(var m=0;m<total;m++){
    var asg = {};
    for(var b=0;b<n;b++) asg[F.vars[b]] = !!(m & (1<<b));
    tried++;
    if(evalCNF(F,asg).sat){
      var t1=(performance&&performance.now)?performance.now():Date.now();
      return { sat:true, asg:asg, tried:tried, total:total, ms:t1-t0 };
    }
  }
  var t2=(performance&&performance.now)?performance.now():Date.now();
  return { sat:false, asg:null, tried:tried, total:total, ms:t2-t0 };
}
function randomCNF(n, m){
  var F = { clauses:[], vars:[], errors:[] };
  for(var i=0;i<n;i++) F.vars.push('x'+(i+1));
  for(var c=0;c<m;c++){
    var pick = {}, cl = [];
    while(cl.length < 3){
      var v = F.vars[Math.floor(Math.random()*n)];
      if(pick[v]) continue; pick[v] = true;
      cl.push({ v:v, neg: Math.random()<0.5 });
    }
    F.clauses.push(cl);
  }
  return F;
}
/* ---- the reduction: one node per literal occurrence ---- */
function satToClique(F){
  var nodes = [];
  F.clauses.forEach(function(c,ci){
    c.forEach(function(l,li){ nodes.push({ id:nodes.length, ci:ci, li:li, v:l.v, neg:l.neg,
      label:(l.neg?'¬':'')+l.v }); });
  });
  function compatible(a,b){
    if(a.ci === b.ci) return false;                 // never inside one clause
    if(a.v === b.v && a.neg !== b.neg) return false; // never contradictory
    return true;
  }
  var edges = [];
  for(var i=0;i<nodes.length;i++)
    for(var j=i+1;j<nodes.length;j++)
      if(compatible(nodes[i],nodes[j])) edges.push([i,j]);
  var adj = {};
  edges.forEach(function(e){ (adj[e[0]]=adj[e[0]]||{})[e[1]]=1; (adj[e[1]]=adj[e[1]]||{})[e[0]]=1; });
  // look for a clique with one node from every clause
  var k = F.clauses.length, chosen = [], found = null;
  (function pick(ci){
    if(found) return;
    if(ci === k){ found = chosen.slice(); return; }
    for(var li=0; li<F.clauses[ci].length; li++){
      var nd = nodes.filter(function(n){ return n.ci===ci && n.li===li; })[0];
      var ok = chosen.every(function(o){ return adj[o] && adj[o][nd.id]; });
      if(!ok) continue;
      chosen.push(nd.id); pick(ci+1); chosen.pop();
      if(found) return;
    }
  })(0);
  return { nodes:nodes, edges:edges, k:k, clique:found, adj:adj };
}

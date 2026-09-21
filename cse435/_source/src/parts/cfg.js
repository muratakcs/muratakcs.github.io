/* =========================================================================
   Context-free grammars: parsing the grammar text, leftmost-derivation
   search (which also exposes ambiguity), parse trees, Chomsky normal form.
   Grammar syntax, one rule per line:
        S -> a S b | eps
        S -> A B
   A symbol is a VARIABLE exactly when it appears on some left-hand side.
   A right-hand side with spaces is split on spaces; without spaces it is
   split into single characters (so "aSb" means a, S, b).
   ========================================================================= */
function parseCFG(text){
  var g = { start:null, vars:[], rules:[], byVar:{}, terminals:[], errors:[] };
  var raw = [];
  String(text).split('\n').forEach(function(line, li){
    var s = line.replace(/#.*$/,'').trim();
    if(!s) return;
    var m = /^([^\s\->]+)\s*(?:->|→|::=)\s*(.*)$/.exec(s);
    if(!m){ g.errors.push('Line '+(li+1)+': expected "A -> ...", got "'+s+'".'); return; }
    raw.push({ lhs:m[1], rhs:m[2], li:li });
  });
  raw.forEach(function(r){ if(g.vars.indexOf(r.lhs) < 0) g.vars.push(r.lhs); });
  if(!g.vars.length){ g.errors.push('No rules yet.'); return g; }
  g.start = g.vars[0];
  raw.forEach(function(r){
    r.rhs.split('|').forEach(function(alt){
      alt = alt.trim();
      var syms;
      if(alt === '' || alt === 'eps' || alt === 'ε' || alt === '_') syms = [];
      else if(/\s/.test(alt)) syms = alt.split(/\s+/).filter(Boolean);
      else syms = alt.split('');
      syms = syms.filter(function(x){ return x !== 'ε'; });
      g.rules.push({ lhs:r.lhs, rhs:syms });
    });
  });
  g.rules.forEach(function(r){
    (g.byVar[r.lhs] = g.byVar[r.lhs] || []).push(r);
    r.rhs.forEach(function(s){
      if(g.vars.indexOf(s) < 0 && g.terminals.indexOf(s) < 0) g.terminals.push(s);
    });
  });
  g.terminals.sort();
  return g;
}
function isVar(g,s){ return g.vars.indexOf(s) >= 0; }
function showRules(g){
  return g.vars.map(function(v){
    var alts = (g.byVar[v]||[]).map(function(r){ return r.rhs.length ? r.rhs.join(' ') : 'ε'; });
    return v + ' → ' + (alts.length ? alts.join(' | ') : '(no rules)');
  }).join('\n');
}
/* ---- bounded search over LEFTMOST derivations of w ---- */
function derive(g, w, wantParses, budget){
  wantParses = wantParses || 1; budget = budget || 60000;
  var target = w.split(''), found = [], steps = 0;
  var maxVars = target.length + 4;
  var q = [{ form:[g.start], path:[] }];
  while(q.length && steps < budget && found.length < wantParses){
    var cur = q.shift(); steps++;
    var fi = -1;
    for(var i=0;i<cur.form.length;i++) if(isVar(g, cur.form[i])){ fi = i; break; }
    if(fi < 0){
      if(cur.form.join('') === w) found.push(cur.path);
      continue;
    }
    // prune: the terminals before the first variable must be a prefix of w
    var pre = cur.form.slice(0, fi).join('');
    if(w.indexOf(pre) !== 0) continue;
    var termCount = cur.form.filter(function(s){ return !isVar(g,s); }).length;
    if(termCount > target.length) continue;
    var varCount = cur.form.length - termCount;
    if(varCount > maxVars) continue;
    var alts = g.byVar[cur.form[fi]] || [];
    for(var k=0;k<alts.length;k++){
      var nf = cur.form.slice(0,fi).concat(alts[k].rhs, cur.form.slice(fi+1));
      q.push({ form:nf, path: cur.path.concat([[fi, g.rules.indexOf(alts[k])]]) });
    }
  }
  return { parses: found, steps: steps, exhausted: steps < budget };
}
/* replay a derivation path, returning both the sentential forms and a tree */
function replay(g, path){
  var root = { sym:g.start, kids:null };
  var nodes = [root], forms = [[g.start]];
  path.forEach(function(st){
    var fi = st[0], rule = g.rules[st[1]];
    var node = nodes[fi];
    node.kids = rule.rhs.map(function(s){ return { sym:s, kids:null }; });
    nodes = nodes.slice(0,fi).concat(node.kids, nodes.slice(fi+1));
    forms.push(nodes.map(function(n){ return n.sym; }));
  });
  return { tree:root, forms:forms };
}
/* ---- random sample strings from the grammar ---- */
function sampleStrings(g, n, maxLen){
  var out = {}, tries = 0;
  while(Object.keys(out).length < n && tries < 4000){
    tries++;
    var form = [g.start], guard = 0;
    while(guard++ < 200){
      var fi = -1;
      for(var i=0;i<form.length;i++) if(isVar(g,form[i])){ fi = i; break; }
      if(fi < 0) break;
      var alts = g.byVar[form[fi]] || [];
      if(!alts.length){ form = null; break; }
      // prefer short right-hand sides once the form is getting long
      var pool = alts;
      if(form.length > maxLen*0.7){
        var shorter = alts.filter(function(r){ return r.rhs.filter(function(s){return isVar(g,s);}).length === 0; });
        if(shorter.length) pool = shorter;
      }
      var r = pool[Math.floor(Math.random()*pool.length)];
      form = form.slice(0,fi).concat(r.rhs, form.slice(fi+1));
      if(form.length > maxLen + 6){ form = null; break; }
    }
    if(!form) continue;
    if(form.some(function(s){ return isVar(g,s); })) continue;
    var s = form.join('');
    if(s.length <= maxLen) out[s] = true;
  }
  return Object.keys(out).sort(function(a,b){ return a.length-b.length || (a<b?-1:1); });
}
/* ---- Chomsky normal form, one step at a time (Sipser Theorem 2.9) ---- */
function toCNF(g){
  function clone(gg){
    var c = { start:gg.start, vars:gg.vars.slice(), rules:gg.rules.map(function(r){
      return {lhs:r.lhs, rhs:r.rhs.slice()}; }), byVar:{}, terminals:gg.terminals.slice(), errors:[] };
    c.rules.forEach(function(r){ (c.byVar[r.lhs] = c.byVar[r.lhs] || []).push(r); });
    return c;
  }
  function reindex(c){
    c.byVar = {}; c.vars = [];
    c.rules.forEach(function(r){
      if(c.vars.indexOf(r.lhs)<0) c.vars.push(r.lhs);
      (c.byVar[r.lhs] = c.byVar[r.lhs] || []).push(r); });
    if(c.vars.indexOf(c.start)<0) c.vars.unshift(c.start);
    return c;
  }
  function dedupe(c){
    var seen = {}, out = [];
    c.rules.forEach(function(r){ var k = r.lhs+'\u0001'+r.rhs.join('\u0001');
      if(!seen[k]){ seen[k]=true; out.push(r); } });
    c.rules = out; return reindex(c);
  }
  var steps = [];
  var c = clone(g);
  // 1 — new start symbol
  var s0 = 'S0'; var n = 0; while(c.vars.indexOf(s0)>=0){ s0 = 'S'+(n++); }
  c.rules.unshift({ lhs:s0, rhs:[c.start] }); c.start = s0; reindex(c);
  steps.push({ title:'1. New start symbol', why:'so that the start symbol never appears on a right-hand side.', g:clone(c) });
  // 2 — remove ε-rules
  var guard = 0;
  for(;;){
    if(guard++ > 60) break;
    var victim = null;
    for(var i=0;i<c.rules.length;i++){
      var r = c.rules[i];
      if(r.rhs.length === 0 && r.lhs !== c.start){ victim = r.lhs; break; }
    }
    if(!victim) break;
    c.rules = c.rules.filter(function(r){ return !(r.lhs===victim && r.rhs.length===0); });
    var add = [];
    c.rules.forEach(function(r){
      var pos = []; r.rhs.forEach(function(s,ix){ if(s===victim) pos.push(ix); });
      if(!pos.length) return;
      var total = 1 << pos.length;
      for(var mask=1; mask<total; mask++){
        var drop = {}; pos.forEach(function(p,bit){ if(mask & (1<<bit)) drop[p]=true; });
        var nr = r.rhs.filter(function(_,ix){ return !drop[ix]; });
        if(nr.length===0 && r.lhs !== c.start) continue;
        add.push({ lhs:r.lhs, rhs:nr });
      }
    });
    c.rules = c.rules.concat(add); dedupe(c);
  }
  steps.push({ title:'2. Remove ε-rules', why:'every A → ε goes, and every rule that mentioned A gains a copy with A left out.', g:clone(c) });
  // 3 — remove unit rules
  guard = 0;
  for(;;){
    if(guard++ > 120) break;
    var u = null;
    for(var j=0;j<c.rules.length;j++){
      var rr = c.rules[j];
      if(rr.rhs.length===1 && c.vars.indexOf(rr.rhs[0])>=0){ u = rr; break; }
    }
    if(!u) break;
    c.rules.splice(c.rules.indexOf(u),1);
    (c.byVar[u.rhs[0]]||[]).forEach(function(r2){
      if(r2.lhs===u.lhs && r2.rhs.join('')===u.rhs.join('')) return;
      c.rules.push({ lhs:u.lhs, rhs:r2.rhs.slice() });
    });
    dedupe(c);
  }
  steps.push({ title:'3. Remove unit rules', why:'A → B is replaced by A → (everything B could become).', g:clone(c) });
  // 4 — shorten, and pull terminals out of long right-hand sides
  var termVar = {}, k = 0;
  function tv(t){
    if(!termVar[t]){ var name = 'T' + t.toUpperCase().replace(/[^A-Z0-9]/g,'') ;
      while(c.vars.indexOf(name)>=0) name = 'U'+(k++);
      termVar[t] = name; c.rules.push({ lhs:name, rhs:[t] }); c.vars.push(name); }
    return termVar[t];
  }
  var work = c.rules.slice(), outRules = [], idx = 0;
  work.forEach(function(r){
    if(r.rhs.length <= 1){ outRules.push(r); return; }
    var syms = r.rhs.map(function(s){ return c.vars.indexOf(s)>=0 ? s : tv(s); });
    while(syms.length > 2){
      var name = 'X'+(idx++); while(c.vars.indexOf(name)>=0) name = 'X'+(idx++);
      c.vars.push(name);
      outRules.push({ lhs:r.lhs, rhs:[syms[0], name] });
      r = { lhs:name, rhs:syms.slice(1) };
      syms = syms.slice(1);
    }
    outRules.push({ lhs:r.lhs, rhs:syms });
  });
  c.rules = outRules.concat(c.rules.filter(function(r){ return r.rhs.length===1 && c.vars.indexOf(r.rhs[0])<0 && outRules.indexOf(r)<0; }));
  dedupe(c);
  steps.push({ title:'4. Shorten, and replace terminals', why:'every remaining rule becomes A → BC or A → a.', g:clone(c) });
  return steps;
}

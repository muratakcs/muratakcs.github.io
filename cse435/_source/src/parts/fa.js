/* =========================================================================
   Finite automata: spec parsing, simulation, subset construction.
   Spec grammar (one item per line, # starts a comment):
       start: q0
       accept: q1, q2
       q0  0      -> q1        ("->" is optional)
       q0  0,1    -> q0        (comma-separated symbols)
       q1  eps    -> q2        (eps | ε | _  is the empty move)
   ========================================================================= */
var EPS = 'ε';
function parseFA(text){
  var fa = { states:[], index:{}, start:null, accepts:{}, trans:{}, alphabet:[], errors:[], hasEps:false };
  function touch(n){
    if(!(n in fa.index)){ fa.index[n] = fa.states.length; fa.states.push(n); fa.trans[n] = {}; }
    return n;
  }
  var lines = String(text).split('\n');
  var pendingAccept = [];
  for(var li=0; li<lines.length; li++){
    var raw = lines[li], line = raw.replace(/#.*$/,'').replace(/\/\/.*$/,'').trim();
    if(!line) continue;
    var m = /^(start|accept|accepting|final|state|states)\s*:\s*(.*)$/i.exec(line);
    if(m){
      var names = m[2].split(/[,\s]+/).filter(Boolean);
      if(/^states?$/i.test(m[1])){ names.forEach(touch); continue; }
      if(/^start$/i.test(m[1])){
        if(names.length !== 1){ fa.errors.push('Line '+(li+1)+': "start:" needs exactly one state.'); continue; }
        fa.start = touch(names[0]);
      } else { names.forEach(function(n){ pendingAccept.push(n); touch(n); }); }
      continue;
    }
    var t = line.replace(/->/g,' ').split(/\s+/).filter(Boolean);
    if(t.length < 3){ fa.errors.push('Line '+(li+1)+': expected "state symbol -> state", got "'+line+'".'); continue; }
    if(t.length > 3){ fa.errors.push('Line '+(li+1)+': too many items — use commas for several symbols, as in "q0 0,1 -> q1".'); continue; }
    var from = touch(t[0]), to = touch(t[2]);
    t[1].split(',').filter(function(s){return s.length;}).forEach(function(sym){
      if(sym==='eps'||sym==='ε'||sym==='_'||sym==='epsilon'){ sym = EPS; fa.hasEps = true; }
      if(sym.length>1 && sym!==EPS){ fa.errors.push('Line '+(li+1)+': "'+sym+'" is not a single symbol.'); return; }
      if(sym!==EPS && fa.alphabet.indexOf(sym)<0) fa.alphabet.push(sym);
      (fa.trans[from][sym] = fa.trans[from][sym] || []);
      if(fa.trans[from][sym].indexOf(to)<0) fa.trans[from][sym].push(to);
    });
  }
  pendingAccept.forEach(function(n){ fa.accepts[n] = true; });
  if(fa.start === null && fa.states.length) fa.start = fa.states[0];
  if(!fa.states.length) fa.errors.push('No states yet — add a transition, or press an example.');
  fa.alphabet.sort();
  return fa;
}
function faCheckDFA(fa){
  var problems = [];
  fa.states.forEach(function(s){
    if(fa.trans[s][EPS]) problems.push({type:'eps', text:'State '+s+' has an ε-move: that makes this an NFA, not a DFA.'});
    fa.alphabet.forEach(function(a){
      var to = fa.trans[s][a] || [];
      if(to.length === 0) problems.push({type:'missing', text:'δ('+s+', '+a+') is undefined — a DFA must be total.'});
      if(to.length > 1)  problems.push({type:'nondet', text:'δ('+s+', '+a+') has '+to.length+' targets — a DFA allows one.'});
    });
  });
  return problems;
}
function epsClosure(fa, ids){
  var seen = {}, stack = ids.slice();
  ids.forEach(function(i){ seen[i] = true; });
  while(stack.length){
    var q = stack.pop(), nx = (fa.trans[q] && fa.trans[q][EPS]) || [];
    for(var i=0;i<nx.length;i++) if(!seen[nx[i]]){ seen[nx[i]] = true; stack.push(nx[i]); }
  }
  return Object.keys(seen).sort(function(a,b){ return fa.index[a]-fa.index[b]; });
}
function faStep(fa, ids, sym){
  var out = {};
  ids.forEach(function(q){ ((fa.trans[q] && fa.trans[q][sym]) || []).forEach(function(r){ out[r] = true; }); });
  return epsClosure(fa, Object.keys(out));
}
function faAcceptsSet(fa, ids){ return ids.some(function(q){ return fa.accepts[q]; }); }
/* full run; returns the list of active sets after each symbol (index 0 = before reading) */
function faRun(fa, w){
  if(fa.start === null) return null;
  var cur = epsClosure(fa, [fa.start]), trace = [cur];
  for(var i=0;i<w.length;i++){ cur = faStep(fa, cur, w[i]); trace.push(cur); }
  return { trace: trace, accepted: faAcceptsSet(fa, cur) };
}
function faAccepts(fa, w){
  for(var i=0;i<w.length;i++) if(fa.alphabet.indexOf(w[i])<0) return false;
  var r = faRun(fa, w); return !!(r && r.accepted);
}
/* ---- subset construction, with a step log for teaching ---- */
function subsetConstruct(fa){
  var key = function(ids){ return ids.length ? '{'+ids.join(',')+'}' : '∅'; };
  var start = epsClosure(fa, [fa.start]);
  var order = [start], seen = {}, rows = [];
  seen[key(start)] = true;
  for(var i=0;i<order.length;i++){
    var R = order[i], row = { set:R, name:key(R), to:{}, accept: faAcceptsSet(fa,R) };
    fa.alphabet.forEach(function(a){
      var T = faStep(fa, R, a);
      row.to[a] = key(T);
      if(!seen[key(T)]){ seen[key(T)] = true; order.push(T); }
    });
    rows.push(row);
  }
  var spec = ['# produced by the subset construction',
              'start: ' + rows[0].name.replace(/[{},]/g,'_'),
              'accept: ' + rows.filter(function(r){return r.accept;})
                               .map(function(r){return r.name.replace(/[{},]/g,'_');}).join(' ')];
  rows.forEach(function(r){
    fa.alphabet.forEach(function(a){
      spec.push(r.name.replace(/[{},]/g,'_') + ' ' + a + ' -> ' + r.to[a].replace(/[{},]/g,'_'));
    });
  });
  return { rows: rows, alphabet: fa.alphabet, spec: spec.join('\n') };
}
/* ---- model for the canvas: merge parallel symbols onto one arrow ---- */
function faToModel(fa){
  var edges = [], byPair = {};
  fa.states.forEach(function(s){
    Object.keys(fa.trans[s]).forEach(function(sym){
      fa.trans[s][sym].forEach(function(t){
        var k = s+'->'+t;
        if(!byPair[k]){ byPair[k] = { from:s, to:t, syms:[] }; edges.push(byPair[k]); }
        if(byPair[k].syms.indexOf(sym)<0) byPair[k].syms.push(sym);
      });
    });
  });
  return {
    states: fa.states.map(function(s){ return { id:s, name:s, accept:!!fa.accepts[s] }; }),
    start: fa.start,
    edges: edges.map(function(e){ return { from:e.from, to:e.to, label:e.syms.join(',') }; })
  };
}
/* ---- all strings over the alphabet up to length n ---- */
function allStrings(alpha, n){
  var out = [''], frontier = [''];
  for(var L=1; L<=n; L++){
    var next = [];
    frontier.forEach(function(p){ alpha.forEach(function(a){ next.push(p+a); }); });
    out = out.concat(next); frontier = next;
    if(out.length > 4000) break;
  }
  return out;
}

/* =========================================================================
   Editing the spec text from the canvas.  The text is always the source of
   truth; these helpers rewrite it so the two views cannot drift apart.
   ========================================================================= */
function specSetDirective(text, key, values){
  var lines = String(text).split('\n');
  var re = new RegExp('^\\s*' + key + '\\s*:', 'i');
  var line = values.length ? (key + ': ' + values.join(' ')) : null;
  var done = false, out = [];
  for(var i=0;i<lines.length;i++){
    if(re.test(lines[i])){ if(!done && line){ out.push(line); done = true; } }
    else out.push(lines[i]);
  }
  if(!done && line){
    var at = 0;
    while(at < out.length && /^\s*(#|\/\/|start\s*:|accept\w*\s*:|final\s*:|states?\s*:)/i.test(out[at])) at++;
    out.splice(at, 0, line);
  }
  return out.join('\n').replace(/\n{3,}/g,'\n\n');
}
function specGetDirective(text, key){
  var re = new RegExp('^\\s*' + key + '\\s*:\\s*(.*)$', 'i');
  var found = [];
  String(text).split('\n').forEach(function(l){
    var m = re.exec(l); if(m) found = found.concat(m[1].split(/[,\s]+/).filter(Boolean));
  });
  return found;
}
function specAddLine(text, line){
  var t = String(text).replace(/\s+$/,'');
  return (t ? t + '\n' : '') + line + '\n';
}
function specRemoveState(text, name){
  return String(text).split('\n').filter(function(l){
    var body = l.replace(/#.*$/,'').trim();
    if(!body) return true;
    if(/^(start|accept\w*|final|states?)\s*:/i.test(body)) return true;
    var t = body.replace(/->/g,' ').split(/\s+/).filter(Boolean);
    return !(t[0] === name || t[2] === name);
  }).map(function(l){
    var m = /^(\s*)(start|accept\w*|final|states?)(\s*:\s*)(.*)$/i.exec(l);
    if(!m) return l;
    var kept = m[4].split(/[,\s]+/).filter(function(n){ return n && n !== name; });
    return kept.length ? m[1]+m[2]+m[3]+kept.join(' ') : null;
  }).filter(function(l){ return l !== null; }).join('\n');
}
function specToggleAccept(text, name){
  var acc = specGetDirective(text, 'accept');
  var i = acc.indexOf(name);
  if(i >= 0) acc.splice(i,1); else acc.push(name);
  return specSetDirective(text, 'accept', acc);
}
function nextStateName(fa, prefix){
  prefix = prefix || 'q';
  for(var i=0;i<200;i++){ var n = prefix + i; if(fa.index[n] === undefined) return n; }
  return prefix + Math.floor(Math.random()*1e6);
}

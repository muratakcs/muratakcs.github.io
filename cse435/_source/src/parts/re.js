/* =========================================================================
   Regular expressions: parse, then Thompson's construction (Lemma 1.55).
   Syntax:  a b c ...  symbols      |  union        *  star
            ( )        grouping     eps  ε          empty  ∅
   Concatenation is juxtaposition.  Precedence: * , then concat, then |.
   ========================================================================= */
function reParse(src){
  var toks = [], i = 0, s = String(src);
  while(i < s.length){
    var c = s[i];
    if(/\s/.test(c)){ i++; continue; }
    if(s.startsWith('eps', i)){ toks.push({k:'eps'}); i += 3; continue; }
    if(c === 'ε'){ toks.push({k:'eps'}); i++; continue; }
    if(s.startsWith('empty', i)){ toks.push({k:'empty'}); i += 5; continue; }
    if(c === '∅'){ toks.push({k:'empty'}); i++; continue; }
    if('()|*'.indexOf(c) >= 0){ toks.push({k:c}); i++; continue; }
    if(c === '∪'){ toks.push({k:'|'}); i++; continue; }
    if(c === '+' ){ toks.push({k:'|'}); i++; continue; }   // many books write + for union
    toks.push({k:'sym', v:c}); i++;
  }
  var p = 0;
  function peek(){ return toks[p]; }
  function eat(k){ if(peek() && peek().k === k){ return toks[p++]; } return null; }
  function expr(){
    var n = term();
    while(peek() && peek().k === '|'){ p++; var r = term(); n = {t:'alt', a:n, b:r}; }
    return n;
  }
  function startsAtom(){ var t = peek();
    return t && (t.k === 'sym' || t.k === '(' || t.k === 'eps' || t.k === 'empty'); }
  function term(){
    if(!startsAtom()) return {t:'eps'};
    var n = factor();
    while(startsAtom()){ n = {t:'cat', a:n, b:factor()}; }
    return n;
  }
  function factor(){
    var n = atom();
    while(peek() && peek().k === '*'){ p++; n = {t:'star', a:n}; }
    return n;
  }
  function atom(){
    var t = peek();
    if(!t) throw new Error('Unexpected end of expression.');
    if(t.k === 'sym'){ p++; return {t:'sym', v:t.v}; }
    if(t.k === 'eps'){ p++; return {t:'eps'}; }
    if(t.k === 'empty'){ p++; return {t:'empty'}; }
    if(t.k === '('){ p++; var n = expr(); if(!eat(')')) throw new Error('Missing ")".'); return n; }
    throw new Error('Unexpected "' + (t.v || t.k) + '".');
  }
  var tree = expr();
  if(p < toks.length) throw new Error('Unexpected "' + (toks[p].v || toks[p].k) + '" — check your brackets.');
  return tree;
}
/* Thompson's construction; returns a spec string that parseFA understands. */
function reToNFA(tree){
  var n = 0, lines = [];
  function fresh(){ return 'n' + (n++); }
  function build(t){
    var s, a;
    if(t.t === 'sym'){   s = fresh(); a = fresh(); lines.push(s + ' ' + t.v + ' -> ' + a); return [s,a]; }
    if(t.t === 'eps'){   s = fresh(); a = fresh(); lines.push(s + ' eps -> ' + a);        return [s,a]; }
    if(t.t === 'empty'){ s = fresh(); a = fresh(); lines.push('states: ' + s + ' ' + a);  return [s,a]; }
    if(t.t === 'cat'){
      var A = build(t.a), B = build(t.b);
      lines.push(A[1] + ' eps -> ' + B[0]); return [A[0], B[1]];
    }
    if(t.t === 'alt'){
      var C = build(t.a), D = build(t.b); s = fresh(); a = fresh();
      lines.push(s + ' eps -> ' + C[0]); lines.push(s + ' eps -> ' + D[0]);
      lines.push(C[1] + ' eps -> ' + a); lines.push(D[1] + ' eps -> ' + a);
      return [s,a];
    }
    if(t.t === 'star'){
      var E = build(t.a); s = fresh(); a = fresh();
      lines.push(s + ' eps -> ' + E[0]); lines.push(s + ' eps -> ' + a);
      lines.push(E[1] + ' eps -> ' + E[0]); lines.push(E[1] + ' eps -> ' + a);
      return [s,a];
    }
    throw new Error('Unknown node');
  }
  var r = build(tree);
  return ['# Thompson construction (Sipser, Lemma 1.55)',
          'start: ' + r[0], 'accept: ' + r[1]].concat(lines).join('\n');
}
function reShow(t){
  if(!t) return '';
  switch(t.t){
    case 'sym':   return t.v;
    case 'eps':   return 'ε';
    case 'empty': return '∅';
    case 'cat':   return reShow(t.a) + reShow(t.b);
    case 'alt':   return '(' + reShow(t.a) + '∪' + reShow(t.b) + ')';
    case 'star':
      var inner = reShow(t.a), simple = (t.a.t==='sym'||t.a.t==='eps'||t.a.t==='empty'||t.a.t==='alt');
      return (simple ? inner : '(' + inner + ')') + '*';
  }
  return '';
}
function reTreeLines(t, depth, out){
  out = out || []; depth = depth || 0;
  var name = { sym:'symbol  ' + (t.v||''), eps:'ε', empty:'∅',
               cat:'concatenation  ∘', alt:'union  ∪', star:'star  *' }[t.t];
  out.push({ d: depth, s: name });
  if(t.a) reTreeLines(t.a, depth+1, out);
  if(t.b) reTreeLines(t.b, depth+1, out);
  return out;
}

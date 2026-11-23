/* JEEForge v7.6 — inline-handler replacement so the CSP can drop script-src 'unsafe-inline'.
   Markup uses data-onclick="fn('a',1)" (and data-onchange / data-oninput / data-onkeydown / data-onmouseover /
   data-onmouseout / data-ondragover / data-ondragleave / data-ondrop) instead of onclick="…".
   One delegated listener per event reads the attribute and runs it with a small interpreter that only knows a safe
   subset of JS: calls, member access, literals (incl. JSON objects/arrays), this / event, assignment to properties,
   ! && || ?: + - === !==, if/else, optional chaining. No eval, no Function, no access to constructor/prototype. */
(function () {
  'use strict';
  const DENY = new Set(['constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__',
    'eval', 'Function', 'setTimeout', 'setInterval', 'execScript', 'importScripts', 'insertAdjacentHTML', 'outerHTML', 'innerHTML', 'srcdoc',
    'write', 'writeln', 'cookie', 'location', 'open', 'opener', 'postMessage', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'XMLHttpRequest']);
  // Top-level let/const of the app are not on window; the handlers that need them are listed here.
  const LEXICAL = {
    LS: () => (typeof LS !== 'undefined' ? LS : undefined),
    _jfIstDay: () => (typeof _jfIstDay !== 'undefined' ? _jfIstDay : undefined)
  };
  const BUILTIN = { document, JSON, Date, Math, String, Number, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, console, alert: (m) => window.alert(m), confirm: (m) => window.confirm(m) };

  /* ── tokenizer ── */
  function lex(src) {
    const t = []; let i = 0;
    const P = ['===', '!==', '?.', '&&', '||', '==', '!=', '>=', '<=', '=>'];
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "'" || c === '"' || c === '`') {
        let s = '', j = i + 1;
        for (; j < src.length && src[j] !== c; j++) {
          if (src[j] === '\\') { j++; const e = src[j]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'u' ? String.fromCharCode(parseInt(src.substr(j + 1, 4), 16)) + ((j += 4), '') : e; }
          else { if (c === '`' && src[j] === '$' && src[j + 1] === '{') throw new Error('template expressions not allowed'); s += src[j]; }
        }
        if (j >= src.length) throw new Error('unterminated string');
        t.push({ k: 'str', v: s }); i = j + 1; continue;
      }
      const num = /^(?:\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)/i.exec(src.slice(i));
      if (num) { t.push({ k: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue; }
      const id = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
      if (id) { t.push({ k: 'id', v: id[0] }); i += id[0].length; continue; }
      const p = P.find((x) => src.startsWith(x, i));
      if (p) { if (p === '?.' && /\d/.test(src[i + 2] || '')) { t.push({ k: 'p', v: '?' }); i++; continue; } t.push({ k: 'p', v: p }); i += p.length; continue; }
      if ('()[]{}.,;:?!=+-<>'.includes(c)) { t.push({ k: 'p', v: c }); i++; continue; }
      throw new Error('unexpected ' + c);
    }
    t.push({ k: 'eof' });
    return t;
  }

  /* ── parser → AST ── */
  function parse(src) {
    const T = lex(src); let i = 0;
    const peek = (v) => T[i].k === 'p' && T[i].v === v;
    const eat = (v) => { if (!peek(v)) throw new Error('expected ' + v + ' near ' + JSON.stringify(T[i].v)); i++; };
    const isId = (v) => T[i].k === 'id' && T[i].v === v;
    function stmts(end) {
      const out = [];
      while (T[i].k !== 'eof' && !(end && peek(end))) { if (peek(';')) { i++; continue; } out.push(stmt()); }
      return out;
    }
    function block() { if (peek('{')) { i++; const b = stmts('}'); eat('}'); return b; } return [stmt()]; }
    function stmt() {
      if (isId('if')) { i++; eat('('); const c = expr(); eat(')'); const a = block(); let b = null; if (isId('else')) { i++; b = block(); } return { t: 'if', c, a, b }; }
      if (isId('return')) { i++; const v = (peek(';') || peek('}') || T[i].k === 'eof') ? { t: 'lit', v: undefined } : expr(); return { t: 'ret', v }; }
      return expr();
    }
    function expr() { return assign(); }
    function assign() {
      const l = cond();
      if (peek('=')) { i++; if (l.t !== 'mem') throw new Error('can only assign to a property'); return { t: 'set', o: l.o, p: l.p, v: assign() }; }
      return l;
    }
    function cond() { const c = or(); if (peek('?')) { i++; const a = assign(); eat(':'); const b = assign(); return { t: 'cond', c, a, b }; } return c; }
    function or() { let l = and(); while (peek('||')) { i++; l = { t: 'or', l, r: and() }; } return l; }
    function and() { let l = eq(); while (peek('&&')) { i++; l = { t: 'and', l, r: eq() }; } return l; }
    function eq() { let l = rel(); while (['===', '!==', '==', '!='].some(peek)) { const o = T[i++].v; l = { t: 'bin', o, l, r: rel() }; } return l; }
    function rel() { let l = add(); while (['<', '>', '<=', '>='].some(peek)) { const o = T[i++].v; l = { t: 'bin', o, l, r: add() }; } return l; }
    function add() { let l = unary(); while (peek('+') || peek('-')) { const o = T[i++].v; l = { t: 'bin', o, l, r: unary() }; } return l; }
    function unary() {
      if (peek('!')) { i++; return { t: 'not', v: unary() }; }
      if (peek('-')) { i++; return { t: 'neg', v: unary() }; }
      if (isId('typeof')) { i++; return { t: 'typeof', v: unary() }; }
      return postfix();
    }
    function args() { const a = []; eat('('); while (!peek(')')) { a.push(assign()); if (!peek(')')) eat(','); } eat(')'); return a; }
    function postfix() {
      let e = primary();
      for (;;) {
        if (peek('.') || peek('?.')) {
          const opt = T[i++].v === '?.';
          if (opt && peek('(')) { e = { t: 'call', f: e, a: args(), opt: true }; continue; }
          if (T[i].k !== 'id') throw new Error('expected property');
          e = { t: 'mem', o: e, p: { t: 'lit', v: T[i++].v }, opt };
        } else if (peek('[')) { i++; const p = assign(); eat(']'); e = { t: 'mem', o: e, p }; }
        else if (peek('(')) e = { t: 'call', f: e, a: args() };
        else return e;
      }
    }
    function primary() {
      const tk = T[i];
      if (tk.k === 'num' || tk.k === 'str') { i++; return { t: 'lit', v: tk.v }; }
      if (tk.k === 'id') {
        i++;
        if (tk.v === 'true') return { t: 'lit', v: true };
        if (tk.v === 'false') return { t: 'lit', v: false };
        if (tk.v === 'null') return { t: 'lit', v: null };
        if (tk.v === 'undefined') return { t: 'lit', v: undefined };
        if (tk.v === 'this') return { t: 'this' };
        if (tk.v === 'event') return { t: 'event' };
        return { t: 'id', v: tk.v };
      }
      if (peek('(') && T[i + 1].k === 'p' && T[i + 1].v === ')' && T[i + 2].k === 'p' && T[i + 2].v === '=>') {   // () => expr | () => { … }
        i += 3; const body = peek('{') ? (i++, (() => { const b = stmts('}'); eat('}'); return b; })()) : [{ t: 'ret', v: assign() }];
        return { t: 'arrow', body };
      }
      if (peek('(')) { i++; const e = assign(); eat(')'); return e; }
      if (peek('[')) { i++; const a = []; while (!peek(']')) { a.push(assign()); if (!peek(']')) eat(','); } eat(']'); return { t: 'arr', a }; }
      if (peek('{')) {
        i++; const props = [];
        while (!peek('}')) {
          const k = T[i++]; if (k.k !== 'str' && k.k !== 'id' && k.k !== 'num') throw new Error('bad key');
          eat(':'); props.push([String(k.v), assign()]); if (!peek('}')) eat(',');
        }
        eat('}'); return { t: 'obj', props };
      }
      throw new Error('unexpected ' + JSON.stringify(tk.v));
    }
    const out = stmts(); return out;
  }

  /* ── evaluator ── */
  const RET = {};
  function key(p) { const k = String(p); if (DENY.has(k)) throw new Error('blocked: ' + k); return k; }
  function lookup(name) {
    if (DENY.has(name)) throw new Error('blocked: ' + name);
    if (Object.prototype.hasOwnProperty.call(LEXICAL, name)) { const v = LEXICAL[name](); if (v !== undefined) return v; }
    if (Object.prototype.hasOwnProperty.call(BUILTIN, name)) return BUILTIN[name];
    if (name in window) return window[name];
    throw new Error(name + ' is not defined');
  }
  function guard(v) { if (v === window.Function || v === window.eval || v === window.setTimeout || v === window.setInterval) throw new Error('blocked call'); return v; }
  function ev(n, ctx) {
    switch (n.t) {
      case 'lit': return n.v;
      case 'this': return ctx.el;
      case 'event': return ctx.ev;
      case 'id': return lookup(n.v);
      case 'arr': return n.a.map((x) => ev(x, ctx));
      case 'arrow': return function () { const c = { el: ctx.el, ev: ctx.ev, ret: undefined }; runAll(n.body, c); return c.ret; };
      case 'obj': { const o = {}; n.props.forEach(([k, v]) => { o[key(k)] = ev(v, ctx); }); return o; }
      case 'mem': { const o = ev(n.o, ctx); if (o == null) { if (n.opt) return undefined; throw new Error('cannot read ' + ev(n.p, ctx)); } return o[key(ev(n.p, ctx))]; }
      case 'call': {
        let self, fn;
        if (n.f.t === 'mem') { self = ev(n.f.o, ctx); if (self == null) { if (n.f.opt) return undefined; throw new Error('cannot call on null'); } fn = self[key(ev(n.f.p, ctx))]; }
        else { self = undefined; fn = ev(n.f, ctx); }
        if (fn == null && n.opt) return undefined;
        if (typeof fn !== 'function') throw new Error('not a function');
        return guard(fn).apply(self, n.a.map((x) => ev(x, ctx)));
      }
      case 'set': { const o = ev(n.o, ctx); o[key(ev(n.p, ctx))] = ev(n.v, ctx); return undefined; }
      case 'not': return !ev(n.v, ctx);
      case 'neg': return -ev(n.v, ctx);
      case 'typeof': try { return typeof ev(n.v, ctx); } catch (e) { return 'undefined'; }
      case 'and': return ev(n.l, ctx) && ev(n.r, ctx);
      case 'or': return ev(n.l, ctx) || ev(n.r, ctx);
      case 'cond': return ev(n.c, ctx) ? ev(n.a, ctx) : ev(n.b, ctx);
      case 'bin': { const a = ev(n.l, ctx), b = ev(n.r, ctx);
        switch (n.o) { case '+': return a + b; case '-': return a - b; case '===': return a === b; case '!==': return a !== b;
          case '==': return a == b; case '!=': return a != b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; } }
    }
    throw new Error('bad node');
  }
  function runAll(list, ctx) {
    for (const s of list) {
      if (s.t === 'if') { const r = runAll(ev(s.c, ctx) ? s.a : (s.b || []), ctx); if (r === RET) return RET; continue; }
      if (s.t === 'ret') { ctx.ret = ev(s.v, ctx); return RET; }
      ev(s, ctx);
    }
  }
  const cache = new Map();
  function run(code, el, e) {
    let ast = cache.get(code);
    if (!ast) { ast = parse(code); if (cache.size > 2000) cache.clear(); cache.set(code, ast); }
    const ctx = { el, ev: e, ret: undefined };
    runAll(ast, ctx);
    if (ctx.ret === false && e) e.preventDefault();
    return ctx.ret;
  }
  window.jfRunAction = run;   // used by tests
  window.jfParseAction = parse;

  const EVENTS = ['click', 'change', 'input', 'keydown', 'mouseover', 'mouseout', 'dragover', 'dragleave', 'drop', 'submit'];
  EVENTS.forEach((type) => {
    const attr = 'data-on' + type;
    document.addEventListener(type, (e) => {
      let el = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
      // Walk up like inline handlers bubble: every element on the path with the attribute runs, innermost first.
      while (el && el !== document) {
        if (el.hasAttribute && el.hasAttribute(attr)) {
          if ((type === 'mouseover' || type === 'mouseout') && e.relatedTarget && el.contains(e.relatedTarget)) { el = el.parentElement; continue; }
          try { run(el.getAttribute(attr), el, e); }
          catch (err) { console.error('[jf-actions] ' + type + ': ' + err.message + ' in: ' + el.getAttribute(attr).slice(0, 120)); }
          if (e.cancelBubble) break;
        }
        el = el.parentElement;
      }
    }, false);
  });
})();

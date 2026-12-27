/**
 * Safe Mathematical Function Compiler & Graph Evaluator
 *
 * Uses a strict recursive-descent parser — NEVER uses eval() or new Function().
 * Supports Cartesian y=f(x), Polar r=f(theta), Parametric (x(t), y(t)),
 * intersection finding via sign-change + bisection, and coordinate evaluation.
 */

export type CompiledRealFn = (v: number) => number;

type GToken =
  | { type: 'NUM'; value: number }
  | { type: 'IDENT'; value: string }
  | { type: 'OP'; value: string }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' }
  | { type: 'COMMA' }
  | { type: 'EOF' };

function tokenizeGraphExpr(expr: string): GToken[] {
  const s = expr
    .trim()
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('−', '-')
    .replaceAll('π', 'pi')
    .replaceAll('θ', 'theta')
    .replaceAll('φ', 'phi')
    .replaceAll('√', 'sqrt');

  if (!s) throw new Error('Enter a function expression.');
  if (s.length > 240) throw new Error('Expression too long (max 240 chars).');

  const out: GToken[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let buf = '';
      while (i < s.length && /[0-9.]/.test(s[i])) buf += s[i++];
      if (i < s.length && (s[i] === 'e' || s[i] === 'E') && /[0-9+\-]/.test(s[i + 1] || '')) {
        buf += s[i++];
        if (s[i] === '+' || s[i] === '-') buf += s[i++];
        while (i < s.length && /[0-9]/.test(s[i])) buf += s[i++];
      }
      const n = Number(buf);
      if (!Number.isFinite(n)) throw new Error(`Invalid number "${buf}".`);
      out.push({ type: 'NUM', value: n });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let buf = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) buf += s[i++];
      out.push({ type: 'IDENT', value: buf.toLowerCase() });
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      out.push({ type: 'OP', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      out.push({ type: 'LPAREN' });
      i++;
      continue;
    }
    if (ch === ')') {
      out.push({ type: 'RPAREN' });
      i++;
      continue;
    }
    if (ch === ',') {
      out.push({ type: 'COMMA' });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}".`);
  }
  out.push({ type: 'EOF' });
  return out;
}

const KNOWN_FUNCS = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
  'sqrt', 'cbrt', 'abs', 'ln', 'log', 'log10', 'log2', 'exp',
  'floor', 'ceil', 'round', 'sign', 'pow', 'min', 'max', 'mod',
]);

/** Compile a real-valued expression in one variable (default 'x', also supports 't', 'theta', 'k'). */
export function compileRealFunction(expression: string, variable: 'x' | 't' | 'theta' | 'k' = 'x'): CompiledRealFn {
  const tokens = tokenizeGraphExpr(expression);
  // Insert implicit multiplication tokens (e.g. 2x, 2sin(x), (x+1)(x-1), x(x+1) when x is var)
  const expanded: GToken[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i];
    if (expanded.length > 0) {
      const prev = expanded[expanded.length - 1];
      const prevIsVal =
        prev.type === 'NUM' ||
        prev.type === 'RPAREN' ||
        (prev.type === 'IDENT' && !KNOWN_FUNCS.has(prev.value));
      const curStartsVal =
        cur.type === 'NUM' || cur.type === 'IDENT' || cur.type === 'LPAREN';
      if (prevIsVal && curStartsVal) {
        expanded.push({ type: 'OP', value: '*' });
      }
    }
    expanded.push(cur);
  }

  let pos = 0;
  const peek = () => expanded[pos];
  const take = () => expanded[pos++];

  type Ast = (v: number) => number;

  function parseExpr(): Ast {
    let left = parseTerm();
    while (peek().type === 'OP' && (peek() as { value: string }).value.match(/^[+-]$/)) {
      const op = (take() as { value: string }).value;
      const right = parseTerm();
      const l = left;
      const r = right;
      left = op === '+' ? (v) => l(v) + r(v) : (v) => l(v) - r(v);
    }
    return left;
  }

  function parseTerm(): Ast {
    let left = parseUnary();
    while (peek().type === 'OP' && ['*', '/', '%'].includes((peek() as { value: string }).value)) {
      const op = (take() as { value: string }).value;
      const right = parseUnary();
      const l = left;
      const r = right;
      left =
        op === '*'
          ? (v) => l(v) * r(v)
          : op === '/'
            ? (v) => l(v) / r(v)
            : (v) => l(v) % r(v);
    }
    return left;
  }

  function parseUnary(): Ast {
    if (peek().type === 'OP' && (peek() as { value: string }).value === '-') {
      take();
      const inner = parseUnary();
      return (v) => -inner(v);
    }
    if (peek().type === 'OP' && (peek() as { value: string }).value === '+') {
      take();
      return parseUnary();
    }
    return parsePow();
  }

  function parsePow(): Ast {
    const base = parsePrimary();
    if (peek().type === 'OP' && (peek() as { value: string }).value === '^') {
      take();
      const exp = parseUnary();
      return (v) => Math.pow(base(v), exp(v));
    }
    return base;
  }

  function parsePrimary(): Ast {
    const tok = peek();
    if (tok.type === 'NUM') {
      take();
      const val = tok.value;
      return () => val;
    }
    if (tok.type === 'LPAREN') {
      take();
      const inner = parseExpr();
      if (peek().type !== 'RPAREN') throw new Error('Missing closing parenthesis ")".');
      take();
      return inner;
    }
    if (tok.type === 'IDENT') {
      take();
      const name = tok.value;
      if (peek().type !== 'LPAREN') {
        if (name === variable || name === 'x' || name === 't' || name === 'theta' || name === 'k') {
          if (name !== variable) {
            throw new Error(`Unexpected variable "${name}". Expected "${variable}".`);
          }
          return (v) => v;
        }
        if (name === 'pi') return () => Math.PI;
        if (name === 'e') return () => Math.E;
        if (name === 'phi') return () => (1 + Math.sqrt(5)) / 2;
        if (name === 'tau') return () => Math.PI * 2;
        throw new Error(`Unknown identifier "${name}".`);
      }
      take(); // '('
      const args: Ast[] = [];
      if (peek().type !== 'RPAREN') {
        args.push(parseExpr());
        while (peek().type === 'COMMA') {
          take();
          args.push(parseExpr());
        }
      }
      if (peek().type !== 'RPAREN') throw new Error(`Missing ")" after ${name}(...).`);
      take();

      const a0 = args[0];
      const a1 = args[1];
      switch (name) {
        case 'sin': return (v) => Math.sin(a0(v));
        case 'cos': return (v) => Math.cos(a0(v));
        case 'tan': return (v) => Math.tan(a0(v));
        case 'asin': return (v) => Math.asin(a0(v));
        case 'acos': return (v) => Math.acos(a0(v));
        case 'atan': return (v) => Math.atan(a0(v));
        case 'sinh': return (v) => Math.sinh(a0(v));
        case 'cosh': return (v) => Math.cosh(a0(v));
        case 'tanh': return (v) => Math.tanh(a0(v));
        case 'asinh': return (v) => Math.asinh(a0(v));
        case 'acosh': return (v) => Math.acosh(a0(v));
        case 'atanh': return (v) => Math.atanh(a0(v));
        case 'sqrt': return (v) => Math.sqrt(a0(v));
        case 'cbrt': return (v) => Math.cbrt(a0(v));
        case 'abs': return (v) => Math.abs(a0(v));
        case 'ln': return (v) => Math.log(a0(v));
        case 'log':
        case 'log10': return (v) => Math.log10(a0(v));
        case 'log2': return (v) => Math.log2(a0(v));
        case 'exp': return (v) => Math.exp(a0(v));
        case 'floor': return (v) => Math.floor(a0(v));
        case 'ceil': return (v) => Math.ceil(a0(v));
        case 'round': return (v) => Math.round(a0(v));
        case 'sign': return (v) => Math.sign(a0(v));
        case 'pow':
          if (!a1) throw new Error('pow(a, b) requires 2 arguments.');
          return (v) => Math.pow(a0(v), a1(v));
        case 'min':
          return (v) => Math.min(...args.map((fn) => fn(v)));
        case 'max':
          return (v) => Math.max(...args.map((fn) => fn(v)));
        case 'mod':
          if (!a1) throw new Error('mod(a, b) requires 2 arguments.');
          return (v) => a0(v) % a1(v);
        default:
          throw new Error(`Unsupported function "${name}()".`);
      }
    }
    throw new Error('Invalid syntax in function expression.');
  }

  const fn = parseExpr();
  if (peek().type !== 'EOF') {
    throw new Error('Unexpected trailing token in function expression.');
  }
  return fn;
}

export interface IntersectionPoint {
  x: number;
  y: number;
  label: string;
}

/** Find approximate intersections between two Cartesian functions over [xMin, xMax]. */
export function findIntersections(
  f: CompiledRealFn,
  g: CompiledRealFn,
  xMin: number,
  xMax: number,
  samples = 600,
): IntersectionPoint[] {
  const pts: IntersectionPoint[] = [];
  const step = (xMax - xMin) / samples;
  let prevX = xMin;
  let prevD = f(prevX) - g(prevX);

  for (let i = 1; i <= samples && pts.length < 16; i++) {
    const x = xMin + i * step;
    const d = f(x) - g(x);
    if (Number.isFinite(prevD) && Number.isFinite(d)) {
      if (Math.abs(d) < 1e-10) {
        pts.push({ x, y: f(x), label: `(${x.toFixed(3)}, ${f(x).toFixed(3)})` });
      } else if (prevD * d < 0) {
        // Bisection refinement
        let lo = prevX;
        let hi = x;
        let dLo = prevD;
        for (let iter = 0; iter < 30; iter++) {
          const mid = (lo + hi) / 2;
          const dMid = f(mid) - g(mid);
          if (!Number.isFinite(dMid)) break;
          if (dLo * dMid <= 0) {
            hi = mid;
          } else {
            lo = mid;
            dLo = dMid;
          }
        }
        const rx = (lo + hi) / 2;
        const ry = f(rx);
        if (Number.isFinite(ry) && Math.abs(f(rx) - g(rx)) < 0.05) {
          if (!pts.some((p) => Math.abs(p.x - rx) < step * 0.5)) {
            pts.push({ x: rx, y: ry, label: `(${rx.toFixed(3)}, ${ry.toFixed(3)})` });
          }
        }
      }
    }
    prevX = x;
    prevD = d;
  }
  return pts;
}

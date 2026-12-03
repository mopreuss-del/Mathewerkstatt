type Token =
  | {type: 'num'; value: number}
  | {type: 'op'; value: '+' | '-' | '*' | '/' | '^'}
  | {type: 'paren'; value: '(' | ')'};

function tokenize(input: string): Token[] | null {
  const normalized = input
    .trim()
    .replace(/,/g, '.')
    .replace(/·/g, '*')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/:/g, '/')
    .replace(/−/g, '-');

  if (!normalized || normalized.length > 160) {
    return null;
  }

  const tokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (ch === ' ' || ch === '\t') {
      i += 1;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let start = i;
      let dots = 0;
      while (i < normalized.length && ((normalized[i] >= '0' && normalized[i] <= '9') || normalized[i] === '.')) {
        if (normalized[i] === '.') dots += 1;
        if (dots > 1) return null;
        i += 1;
      }
      const numStr = normalized.slice(start, i);
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) return null;

      // Support trailing percentage sign like 25% -> 0.25
      if (normalized[i] === '%') {
        tokens.push({type: 'num', value: parsed / 100});
        i += 1;
      } else {
        tokens.push({type: 'num', value: parsed});
      }
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({type: 'op', value: ch});
      i += 1;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({type: 'paren', value: ch});
      i += 1;
      continue;
    }

    return null;
  }

  return tokens;
}

export function evaluateMathExpression(input: string): {ok: true; value: number; formatted: string} | {ok: false; error: string} {
  if (!input.trim()) {
    return {ok: false, error: 'Bitte gib zuerst eine Rechnung ein.'};
  }
  const tokens = tokenize(input);
  if (!tokens || tokens.length === 0) {
    return {ok: false, error: 'Bitte nutze nur Zahlen, Klammern und Rechenzeichen (+, -, *, /, ^, %).'};
  }

  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (true) {
      const tok = peek();
      if (tok && tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parsePower();
        if (tok.value === '/') {
          if (right === 0) {
            throw new Error('DIV_ZERO');
          }
          left /= right;
        } else {
          left *= right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    const tok = peek();
    if (tok && tok.type === 'op' && tok.value === '^') {
      consume();
      const exponent = parsePower();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok && tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) {
      throw new Error('SYNTAX');
    }
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpression();
      const close = peek();
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('SYNTAX');
      }
      consume();
      return val;
    }
    throw new Error('SYNTAX');
  }

  try {
    const value = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(value)) {
      return {ok: false, error: 'Diese Rechnung konnte ich nicht lesen.'};
    }
    const rounded = Number(value.toFixed(6));
    const formatted = rounded.toString().replace('.', ',');
    return {ok: true, value: rounded, formatted};
  } catch (err) {
    if (err instanceof Error && err.message === 'DIV_ZERO') {
      return {ok: false, error: 'Durch null darf nicht geteilt werden.'};
    }
    return {ok: false, error: 'Diese Rechnung konnte ich nicht lesen.'};
  }
}

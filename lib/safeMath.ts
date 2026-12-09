/**
 * Tiny arithmetic evaluator for the disguise calculator.
 * Supports + - * / parentheses, decimals and unary minus. No eval().
 * Returns null for anything it does not understand.
 */
export function evaluateExpression(input: string): number | null {
  if (input.length > 100 || !/^[0-9+\-*/().\s]*$/.test(input)) return null;
  const tokens = input.match(/\d*\.?\d+|[+\-*/()]/g);
  if (!tokens) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr(): number {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const rhs = parseTerm();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  }

  function parseTerm(): number {
    let value = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const rhs = parseFactor();
      value = op === '*' ? value * rhs : value / rhs;
    }
    return value;
  }

  function parseFactor(): number {
    const tok = next();
    if (tok === '-') return -parseFactor();
    if (tok === '+') return parseFactor();
    if (tok === '(') {
      const value = parseExpr();
      if (next() !== ')') throw new Error('Missing )');
      return value;
    }
    if (tok !== undefined && /^\d*\.?\d+$/.test(tok)) return parseFloat(tok);
    throw new Error('Unexpected token');
  }

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round(result * 1e10) / 1e10;
  } catch {
    return null;
  }
}

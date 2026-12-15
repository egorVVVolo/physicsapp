const limit = 80;
const finite = (value: number) => Number.isFinite(value) ? value : NaN;

/** Only calculator tokens are interpreted; overflow can't become a valid argument later. */
function evaluate(source: string, previous: number | null): number | null {
  if (source.length > limit) return null;
  const input = source.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-').replaceAll(',', '.')
    .match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|Ans|\S/gi);
  if (!input) return null;
  const tokens = input;
  let index = 0;

  function group(): number {
    const value = sum();
    return tokens[index++] === ')' ? value : NaN;
  }

  function primary(): number {
    const token = tokens[index++];
    if (token === '+' || token === '-') return (token === '+' ? 1 : -1) * primary();
    if (token === '(') return group();
    if (token === '√') return tokens[index++] === '(' ? Math.sqrt(group()) : NaN;
    if (token?.toLowerCase() === 'ans') return previous ?? NaN;
    return finite(Number(token));
  }

  function product(): number {
    let value = primary();
    while (tokens[index] === '*' || tokens[index] === '/') {
      const operator = tokens[index++];
      const operand = primary();
      value = finite(operator === '*' ? value * operand : value / operand);
    }
    return value;
  }

  function sum(): number {
    let value = product();
    while (tokens[index] === '+' || tokens[index] === '-') {
      const operator = tokens[index++];
      const operand = product();
      value = finite(operator === '+' ? value + operand : value - operand);
    }
    return value;
  }

  const value = sum();
  return index === tokens.length && Number.isFinite(value) ? value : null;
}

function print(value: number) {
  const rounded = Number(value.toPrecision(10));
  return String(Number.isFinite(rounded) ? rounded : value);
}

export function calculate(source: string): string | null {
  const value = evaluate(source, null);
  return value === null ? null : print(value);
}

export type CalculatorState = {
  expression: string;
  result: string | null;
  failed: boolean;
  canUseAns: boolean;
  latest: number | null;
  // Freeze Ans for this expression, including when it is edited after Equals.
  expressionAns: number | null;
};

export const calculatorStart: CalculatorState = {
  expression: '', result: null, failed: false, canUseAns: false, latest: null, expressionAns: null,
};

const operators = new Set(['+', '−', '×', '÷']);

export function pressCalculator(state: CalculatorState, key: string): CalculatorState {
  if (key === '=') {
    const value = evaluate(state.expression, state.expressionAns);
    if (value === null) return { ...state, failed: true, result: null };
    return { ...state, failed: false, result: print(value), canUseAns: true, latest: value };
  }
  if (key === 'AC') return { ...state, expression: '', result: null, failed: false, expressionAns: null };
  if (key === '⌫') {
    const end = state.expression.endsWith('Ans') ? -3 : state.expression.endsWith('√(') ? -2 : -1;
    return { ...state, expression: state.expression.slice(0, end), failed: false, result: null };
  }
  if (!(operators.has(key) || /^[0-9.()]$/.test(key) || key === '√(' || (key === 'Ans' && state.canUseAns))) return state;

  const fresh = state.result !== null || !state.expression;
  const expression = (fresh ? state.result !== null && operators.has(key) ? 'Ans' : '' : state.expression) + key;
  if (expression.length > limit) return state;
  return { ...state, expression, failed: false, result: null, expressionAns: fresh ? state.latest : state.expressionAns };
}

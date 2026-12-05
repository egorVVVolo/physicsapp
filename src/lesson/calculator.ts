/** Four-function arithmetic with grouped terms. Only calculator tokens are interpreted. */
export function calculate(source: string): string | null {
  if (source.length > 80) return null;
  const tokens = source.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-').replaceAll(',', '.')
    .match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|\S/gi);
  if (!tokens) return null;
  const input = tokens;
  let index = 0;

  function primary(): number {
    const token = input[index++];
    if (token === '+' || token === '-') return (token === '+' ? 1 : -1) * primary();
    if (token === '(') {
      const value = sum();
      return input[index++] === ')' ? value : NaN;
    }
    const value = Number(token);
    return Number.isFinite(value) ? value : NaN;
  }

  function product(): number {
    let value = primary();
    while (input[index] === '*' || input[index] === '/') {
      const operator = input[index++];
      const operand = primary();
      value = operator === '*' ? value * operand : operand === 0 ? NaN : value / operand;
    }
    return value;
  }

  function sum(): number {
    let value = product();
    while (input[index] === '+' || input[index] === '-') {
      const operator = input[index++];
      const operand = product();
      value += operator === '+' ? operand : -operand;
    }
    return value;
  }

  const value = sum();
  return index === input.length && Number.isFinite(value) ? String(Number(value.toPrecision(10))) : null;
}

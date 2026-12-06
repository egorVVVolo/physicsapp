// Display math is authored explicitly. Nothing here tries to extract or rewrite
// formula-looking prose, unit answers, prompts, or progress keys.
export type MathSymbol = Readonly<{
  kind: 'symbol';
  base: string;
  below?: string;
  above?: string;
  italic?: boolean;
}>;
export type MathRoot = Readonly<{ kind: 'root'; radicand: MathInline }>;
export type MathAtom = string | MathSymbol | MathRoot;
export type MathInline = string | readonly MathAtom[];
export type MathFraction = Readonly<{
  kind: 'fraction';
  numerator: MathInline;
  denominator: MathInline;
}>;
export type MathTerm = MathAtom | MathFraction;
/** Line breaks are allowed between groups; scripts stay attached to their base. */
export type MathExpression = readonly (readonly MathTerm[])[];

export function fraction(numerator: MathInline, denominator: MathInline): MathFraction {
  return { kind: 'fraction', numerator, denominator };
}

export function variable(base: string, below?: string, above?: string): MathSymbol {
  return { kind: 'symbol', base, below, above, italic: true };
}

export function power(base: string, above: string): MathSymbol {
  return { kind: 'symbol', base, above };
}

export function root(radicand: MathInline): MathRoot {
  return { kind: 'root', radicand };
}

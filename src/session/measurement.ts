function normaliseUnit(unit: string) {
  return unit.replace(/[·⋅\s]/g,'').replace(/⁻/g,'-').replace(/¹/g,'1').replace(/²/g,'2').replace(/\^/g,'')
    .replace(/^ms-1$/,'m/s').replace(/^ms-2$/,'m/s2');
}
export function checkMeasurement(text: string, answer: { value: number; unit: string; tolerance: number }) {
  const match=text.trim().replace(/−/g,'-').replace(',','.').match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.+)$/i);
  if(!match)return false;
  return normaliseUnit(match[2])===normaliseUnit(answer.unit) && Math.abs(Number(match[1])-answer.value)<=answer.tolerance+1e-9;
}

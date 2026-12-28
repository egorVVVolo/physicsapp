// A numerical match suggests a useful question, never a diagnosis. Use exact
// matches only. More than one line of reasoning can produce the same number.
type WorkedItem = readonly [string, ...[number, string][]];
const workedItems = new Map<string, WorkedItem>([
  ['walk', [
    'The two legs add up to 40 m in 20 s. Average speed = 40 ÷ 20 = 2 m/s.',
    [4, 'How long do both legs take together?'],
    [40, 'You have the distance. How many seconds did the walk take?'],
  ]],
  ['ferry', [
    'The crossing takes 60 ÷ 3 = 20 s. Loading brings the total to 30 s. Average speed = 60 ÷ 30 = 2 m/s.',
    [3, 'Does the clock keep running while the ferry loads?'],
    [6, 'The 10 s covers loading. How long does the crossing take?'],
  ]],
  ['bus', [
    'Two stops take 2 × 5 = 10 s. The bus moves for the remaining 40 − 10 = 30 s.',
    [35, 'How many times does the bus stop for 5 s?'],
    [10, 'That is the time stopped. How much of the journey is left?'],
    [50, 'The 40 s already includes both stops. Which time should you subtract?'],
  ]],
  ['delay', [
    'The train travels 5 × 6 = 30 m. At an average of 3 m/s the trip takes 10 s. The wait lasts 10 − 6 = 4 s.',
    [10, 'That is the whole trip. How long was the train moving?'],
    [30, 'You have the distance in metres. How long does the whole trip take?'],
  ]],
  ['west', [
    'West points opposite to positive east. The speed is 4 m/s, so the velocity is −4 m/s.',
    [4, 'Which sign goes with west if east is positive?'],
  ]],
  ['axis', [
    'The ball moves down, so its displacement is −6 m. Average velocity = −6 ÷ 2 = −3 m/s.',
    [3, 'Up is positive. Which sign belongs to a falling ball?'],
    [-6, 'That is displacement. Over how many seconds did it happen?'],
  ]],
  ['cross', [
    'Velocity changes by −2 − 6 = −8 m/s. Divide by the 4 s interval to get −2 m/s².',
    [-8, 'That is the change in velocity. How much does it change each second?'],
    [2, 'The line slopes down. What sign does its slope have?'],
    [-1, 'The line crosses zero. What sign belongs to the final velocity?'],
  ]],
  ['reverse', [
    'Velocity rises by −2 − (−8) = 6 m/s in 5 − 2 = 3 s. Acceleration = 6 ÷ 3 = 2 m/s².',
    [-2, 'Velocity stays negative, but does the line rise or fall?'],
    [1.2, 'The clock starts at 2 s. What is the length of the interval?'],
    [6, 'That is the rise. What is the time between the two points?'],
  ]],
  ['triangle', [
    'The triangle lies below the time axis. Its signed area gives displacement = −½ × 2 × 6 = −6 m.',
    [6, 'What sign does an area below the time axis have?'],
    [-12, 'Did the object spend all 2 s at −6 m/s, or does the line form a triangle?'],
    [-3, 'You have the mean velocity. How long does it act?'],
  ]],
  ['trapezium', [
    'The line is straight. Mean velocity = (−4 − 2) ÷ 2 = −3 m/s. Displacement = −3 × 4 = −12 m.',
    [12, 'Which side of the time axis contains the entire region?'],
    [-24, 'How do you turn the sum of the endpoint velocities into their mean?'],
    [-3, 'That is the mean velocity. How long does the motion last?'],
  ]],
  ['rectangles', [
    'The object travels 3 × 2 = 6 m out and 2 × 3 = 6 m back. Both legs count toward distance, giving 12 m.',
    [0, 'Ending where you started gives zero displacement. How much ground did you cover?'],
    [6, 'Each leg covers 6 m. How many legs are there?'],
  ]],
  ['split', [
    'The line crosses zero at 2 s. Each triangle covers ½ × 2 × 4 = 4 m. Add both lengths for 8 m.',
    [0, 'The two signed areas cancel. What happens if you add their magnitudes?'],
    [4, 'One triangle gives one leg. What happens after the turn?'],
    [16, 'Speed falls to zero and rises again. What shapes lie between the line and the axis?'],
  ]],
  ['boats', [
    'The boats move in opposite directions. Add the signed momenta to get 8 + (−5) = 3 kg m/s east.',
    [13, 'Which boat has momentum pointing west? Keep its sign when adding.'],
    [-3, 'Which direction has the larger momentum magnitude?'],
  ]],
  ['pair', [
    'The rightward momentum is 2 × 3 = 6 kg m/s. The leftward one is 4 × (−2) = −8 kg m/s. Together they give −2 kg m/s.',
    [14, 'Right is positive. Which sign belongs to the second velocity?'],
    [2, 'Which object has the larger momentum magnitude, and which way does it move?'],
  ]],
  ['mass', [
    'From p = mv, mass = p ÷ v. Both signs cancel, giving (−12) ÷ (−3) = 4 kg.',
    [-4, 'Both momentum and velocity are negative. What sign does their quotient have?'],
    [36, 'In p = mv, which operation isolates m?'],
  ]],
  ['grams', [
    'Convert 250 g to 0.25 kg. Downward velocity is −8 m/s, so momentum = 0.25 × (−8) = −2 kg m/s.',
    [-2000, 'What is 250 g in kilograms?'],
    [2000, 'Convert grams to kilograms. Which sign goes with downward motion?'],
    [2, 'If up is positive, which sign goes with the falling stone?'],
  ]],
  ['brake', [
    'Velocity changes by 2 − 5 = −3 m/s. Multiply by 3 kg to get a momentum change of −9 kg m/s.',
    [9, 'Momentum decreases. Are you subtracting initial momentum from final momentum?'],
    [-3, 'That is the velocity change. Where does mass enter?'],
    [6, 'That is the final momentum. What was the initial momentum?'],
  ]],
  ['launch', [
    'The initial momentum is zero. With mass 500 g = 0.5 kg, the change is 0.5 × 12 − 0 = 6 kg m/s.',
    [6000, 'What is 500 g in kilograms?'],
    [-6, 'The object gains positive velocity from rest. Which sign goes with that change?'],
  ]],
]);

export function feedback(name: string, value: number): { why: string; cue?: string } {
  const item = workedItems.get(name);
  if (!item) return { why: 'No worked solution is available for this question.' };
  const [why, ...cases] = item;
  const cue = cases.find(([number]) => number === value)?.[1];
  return cue ? { why, cue } : { why };
}

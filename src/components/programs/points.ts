/** Uses a real minus sign, which is easier to see and is read aloud as "minus". */
export function formatPoints(points: number): string {
  return points < 0 ? `−${Math.abs(points)}` : String(points);
}

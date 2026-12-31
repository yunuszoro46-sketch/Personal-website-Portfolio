/** Fireworks far away, on two days of the year only. */
import { clamp } from './math';

/** How busy the far fireworks are, 0..1, by the visitor's own clock: a few on the last evening, a storm at midnight, the last ones on the first day. */
export function festive(now: Date): number {
  const day = now.getDate(), month = now.getMonth(), minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  if (month === 11 && day === 31) return 0.3 + 0.2 * clamp((minutes - 18 * 60) / 300, 0, 1) + 0.15 * clamp((minutes - 1435) / 5, 0, 1);
  if (month === 0 && day === 1) return minutes < 11 ? 1 : 0.3 + 0.7 * clamp(1 - (minutes - 11) / 60, 0, 1);
  return 0;
}

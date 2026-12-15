// The US app's seasonal branding follows New York time, through January 1; removed January 2 at midnight.
export const CHRISTMAS_LOGO_START = Date.parse('2026-12-01T00:00:00-05:00');
export const CHRISTMAS_LOGO_END = Date.parse('2027-01-02T00:00:00-05:00');
export function christmasLogoActive(now = Date.now()): boolean {
  return now >= CHRISTMAS_LOGO_START && now < CHRISTMAS_LOGO_END;
}
export function nextChristmasLogoCheck(now = Date.now()): number {
  const boundary = now < CHRISTMAS_LOGO_START ? CHRISTMAS_LOGO_START : CHRISTMAS_LOGO_END;
  // Periodically recalculate for clock changes; never overflow the native timer limit.
  return now >= CHRISTMAS_LOGO_END ? 3600000 : Math.max(1, Math.min(3600000, boundary - now));
}

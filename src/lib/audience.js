export const FALLBACK_AUDIENCE = Object.freeze({
  count: 13313,
  startDate: '2026-11-15',
  endDate: '2026-12-14',
});

const countFormat = new Intl.NumberFormat('en-US');
const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

export function formatAudienceCount(count) {
  const rounded = count >= 1000 ? Math.floor(count / 1000) * 1000 : count;
  const suffix = count >= 1000 ? '+ users' : count === 1 ? ' user' : ' users';
  return countFormat.format(rounded) + suffix;
}

export function formatAudiencePeriod({ startDate, endDate }) {
  return dateFormat.formatRange(new Date(startDate), new Date(endDate));
}

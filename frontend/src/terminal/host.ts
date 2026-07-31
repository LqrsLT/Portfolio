import type { Host } from '../api/types';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const SECONDS_PER_HOUR = SECONDS_PER_MINUTE * MINUTES_PER_HOUR;
const SECONDS_PER_DAY = SECONDS_PER_HOUR * HOURS_PER_DAY;

export function formatUptime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / SECONDS_PER_DAY);
  const hours = Math.floor(total / SECONDS_PER_HOUR) % HOURS_PER_DAY;
  const minutes = Math.floor(total / SECONDS_PER_MINUTE) % MINUTES_PER_HOUR;
  const clock = `${hours}:${String(minutes).padStart(2, '0')}`;
  if (days === 0) {
    return clock;
  }
  return `${days} ${days === 1 ? 'day' : 'days'}, ${clock}`;
}

export function formatLoad(load: readonly number[]): string {
  return load.map((n) => n.toFixed(2)).join(' ');
}

// no degree glyph, the terminal stays ascii
export function formatCelsius(celsius: number | null): string | null {
  return celsius === null ? null : `${celsius.toFixed(1)} C`;
}

// Label and value rows, in the order both host and neofetch print them. A machine
// that reports no model or no temperature simply has fewer rows.
export function hostFacts(host: Host): [string, string][] {
  const facts: [string, string][] = [];
  if (host.model) {
    facts.push(['model', host.model]);
  }
  facts.push(['kernel', host.kernel]);
  facts.push(['uptime', formatUptime(host.uptimeSeconds)]);
  facts.push(['load', formatLoad(host.load)]);

  const temperature = formatCelsius(host.cpuCelsius);
  if (temperature) {
    facts.push(['cpu', temperature]);
  }
  return facts;
}

import { describe, expect, it } from 'vitest';
import type { Host } from '../api/types';
import { formatCelsius, formatLoad, formatUptime, hostFacts } from './host';

const PI: Host = {
  model: 'Raspberry Pi 5 Model B Rev 1.0',
  kernel: '6.6.31+rpt-rpi-v8',
  uptimeSeconds: 1567890,
  load: [0.14, 0.09, 0.081],
  cpuCelsius: 47.234,
};

describe('formatUptime', () => {
  it('drops the day when there is not one yet', () => {
    expect(formatUptime(3720)).toBe('1:02');
  });

  it('counts whole days and pads the minutes', () => {
    expect(formatUptime(90000)).toBe('1 day, 1:00');
    expect(formatUptime(1567890)).toBe('18 days, 3:31');
  });

  it('survives a machine that just booted', () => {
    expect(formatUptime(0)).toBe('0:00');
    expect(formatUptime(-5)).toBe('0:00');
  });
});

describe('formatLoad', () => {
  it('prints two decimals each', () => {
    expect(formatLoad([0.14, 0.09, 0.081])).toBe('0.14 0.09 0.08');
  });
});

describe('formatCelsius', () => {
  it('rounds to one decimal and stays ascii', () => {
    expect(formatCelsius(47.234)).toBe('47.2 C');
  });

  it('is null when the machine has no sensor', () => {
    expect(formatCelsius(null)).toBeNull();
  });
});

describe('hostFacts', () => {
  it('lists everything a pi reports', () => {
    expect(hostFacts(PI)).toEqual([
      ['model', 'Raspberry Pi 5 Model B Rev 1.0'],
      ['kernel', '6.6.31+rpt-rpi-v8'],
      ['uptime', '18 days, 3:31'],
      ['load', '0.14 0.09 0.08'],
      ['cpu', '47.2 C'],
    ]);
  });

  it('leaves out what a plain machine does not report', () => {
    const labels = hostFacts({ ...PI, model: null, cpuCelsius: null }).map(
      ([label]) => label,
    );
    expect(labels).toEqual(['kernel', 'uptime', 'load']);
  });
});

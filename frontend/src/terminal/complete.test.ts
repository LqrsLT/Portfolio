import { describe, expect, it } from 'vitest';
import { argumentsFor, complete } from './complete';

const NAMES = ['help', 'helpful', 'host', 'projects', 'open'];
const argsFor = (command: string) =>
  argumentsFor(command, ['esread', 'escam', 'worldmap']);

describe('complete', () => {
  it('finishes a command name that only one command starts with', () => {
    expect(complete('pro', NAMES, argsFor)).toEqual({
      value: 'projects ',
      options: [],
    });
  });

  it('grows the input to what every match shares', () => {
    expect(complete('h', NAMES, argsFor).value).toBe('h');
    expect(complete('ho', NAMES, argsFor).value).toBe('host ');
    expect(complete('open e', NAMES, argsFor)).toEqual({
      value: 'open es',
      options: [],
    });
  });

  it('lists the options once the input cannot grow', () => {
    expect(complete('he', NAMES, argsFor).value).toBe('help');
    expect(complete('help', NAMES, argsFor).options).toEqual([
      'help',
      'helpful',
    ]);
    expect(complete('h', NAMES, argsFor).options).toEqual([
      'help',
      'helpful',
      'host',
    ]);
    expect(complete('open es', NAMES, argsFor).options).toEqual([
      'esread',
      'escam',
    ]);
  });

  it('completes the argument of a command that takes one', () => {
    expect(complete('open w', NAMES, argsFor).value).toBe('open worldmap ');
    expect(complete('cat c', NAMES, argsFor).value).toBe('cat cv ');
  });

  it('leaves input with no match alone', () => {
    expect(complete('zz', NAMES, argsFor)).toEqual({
      value: 'zz',
      options: [],
    });
    expect(complete('about x', NAMES, argsFor)).toEqual({
      value: 'about x',
      options: [],
    });
  });
});

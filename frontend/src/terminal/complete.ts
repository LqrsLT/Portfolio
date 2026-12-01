export interface Completion {
  value: string;
  // printed when the input cannot grow any further on its own
  options: string[];
}

function commonPrefix(words: readonly string[]): string {
  let prefix = words[0] ?? '';
  for (const word of words) {
    while (!word.startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
    }
  }
  return prefix;
}

// Tab completion for the last word of the input. The first word completes against
// command names, any later one against what that command takes.
export function complete(
  input: string,
  names: readonly string[],
  argsFor: (command: string) => readonly string[],
): Completion {
  const words = input.split(' ');
  const partial = words[words.length - 1].toLowerCase();
  const pool = words.length === 1 ? names : argsFor(words[0].toLowerCase());
  const found = pool.filter((candidate) => candidate.startsWith(partial));

  if (found.length === 0) {
    return { value: input, options: [] };
  }
  const head = words.slice(0, -1).concat('').join(' ');
  if (found.length === 1) {
    return { value: `${head}${found[0]} `, options: [] };
  }

  const prefix = commonPrefix(found);
  if (prefix.length > partial.length) {
    return { value: `${head}${prefix}`, options: [] };
  }
  return { value: input, options: found };
}

// What each command's argument can complete to. Project slugs come from the api,
// so the shell hands them in once it has them.
export function argumentsFor(
  command: string,
  commands: readonly string[],
  slugs: readonly string[],
): readonly string[] {
  switch (command) {
    case 'open':
      return slugs;
    case 'man':
      return commands;
    case 'cat':
      return ['about', 'cv'];
    case 'projects':
    case 'ls':
      return ['--lang'];
    default:
      return [];
  }
}

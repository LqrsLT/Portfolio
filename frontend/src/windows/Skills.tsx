const PLACEHOLDER_SKILLS = ['C++', 'React', 'TypeScript', 'PostgreSQL', 'Docker', 'Linux'];

export default function Skills() {
  return (
    <ul className="flex flex-wrap gap-2">
      {PLACEHOLDER_SKILLS.map((s) => (
        <li key={s} className="border border-stroke/30 px-2 py-1 font-mono text-xs">
          {s}
        </li>
      ))}
    </ul>
  );
}

import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchSkills } from '../api/client';
import { useApi } from '../state/useApi';

export default function Skills() {
  const { data, error, loading, retry } = useApi(fetchSkills);

  if (loading) {
    return <WindowSkeleton lines={2} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  return (
    <ul className="flex flex-wrap gap-2">
      {data?.map((skill) => (
        <li key={skill.name} className="border border-stroke/30 px-2 py-1 font-mono text-xs">
          {skill.name}
        </li>
      ))}
    </ul>
  );
}

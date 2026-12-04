import Logo from '../Components/Logo/Logo';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchAbout } from '../api/client';
import { useApi } from '../state/useApi';
import { paragraphs } from './paragraphs';

// the intro runs to about twenty lines on a phone, the narrowest place it is shown
const INTRO_LINES = 20;

export default function About() {
  const { data, error, loading, retry } = useApi(fetchAbout);

  return (
    <div className="flex flex-col gap-5">
      <Logo className="h-20 w-20 text-stroke" />
      <h1 className="font-sans text-3xl font-semibold tracking-tight">
        Hi, I'm Lars.
      </h1>
      {loading && <WindowSkeleton lines={INTRO_LINES} />}
      {error && <WindowError message={error} onRetry={retry} />}
      {data && (
        <div className="flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-stroke/80">
          {paragraphs(data.intro).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      )}
    </div>
  );
}

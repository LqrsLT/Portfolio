import { Download } from 'lucide-react';
import { paragraphs } from './paragraphs';
import { yearRange } from './years';
import { CV_PDF, CV_PDF_AVAILABLE } from '../assets';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchCv } from '../api/client';
import { useApi } from '../state/useApi';

export default function Cv() {
  const { data, error, loading, retry } = useApi(fetchCv);

  return (
    <div className="flex h-full flex-col gap-4">
      {loading && <WindowSkeleton lines={4} />}
      {error && <WindowError message={error} onRetry={retry} />}
      {data && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="font-mono text-xs lowercase tracking-wide text-stroke/60">
              about
            </h2>
            <div className="flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-stroke/80">
              {paragraphs(data.profile).map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-mono text-xs lowercase tracking-wide text-stroke/60">
              experience
            </h2>
            <ol className="flex flex-col gap-3">
              {data.experience.map((job) => (
                <li key={job.slug} className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-xs text-stroke/60">
                      {yearRange(job.startYear, job.endYear)}
                    </span>
                    <span className="text-sm">
                      {job.company ? `${job.title}, ${job.company}` : job.title}
                    </span>
                  </div>
                  <div className="flex max-w-prose flex-col gap-2 text-sm text-stroke/70">
                    {paragraphs(job.description).map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                  {job.bullets.length > 0 && (
                    <ul className="ml-4 list-disc text-sm text-stroke/70">
                      {job.bullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-mono text-xs lowercase tracking-wide text-stroke/60">
              education
            </h2>
            <ol className="flex flex-col gap-2">
              {data.education.map((school) => (
                <li
                  key={`${school.school}-${school.degree}`}
                  className="flex flex-wrap gap-2"
                >
                  <span className="font-mono text-xs text-stroke/60">
                    {yearRange(school.startYear, school.endYear)}
                  </span>
                  <span className="text-sm">
                    {school.degree}, {school.school}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      {CV_PDF_AVAILABLE && (
        <a
          href={CV_PDF}
          className="mt-auto inline-flex w-fit items-center gap-2 border border-stroke/40 px-3 py-2 font-mono text-xs transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
        >
          <Download size={16} strokeWidth={1.5} aria-hidden="true" />
          download PDF
        </a>
      )}
    </div>
  );
}

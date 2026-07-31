import { PLACEHOLDER_PROJECTS } from './placeholder';

export default function ProjectDetail({ slug }: { slug: string }) {
  const project = PLACEHOLDER_PROJECTS.find((p) => p.slug === slug);
  if (!project) {
    return <p className="text-sm text-stroke/70">Unknown project.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-sans text-xl">{project.name}</h2>
      <p className="max-w-prose text-sm text-stroke/80">{project.blurb}</p>
    </div>
  );
}

import { Download } from 'lucide-react';

export default function Cv() {
  return (
    <div className="flex h-full flex-col gap-3">
      <ol className="flex flex-col gap-2 text-sm">
        <li className="flex gap-3"><span className="font-mono text-stroke/60">2024-</span> Placeholder role, replaced by the API in phase 2.</li>
        <li className="flex gap-3"><span className="font-mono text-stroke/60">2022-24</span> Placeholder study entry.</li>
      </ol>
      <a
        href="/cv.pdf"
        className="mt-auto inline-flex items-center gap-2 w-fit border border-stroke/40 px-3 py-2 font-mono text-xs transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
      >
        <Download size={16} strokeWidth={1.5} aria-hidden="true" />
        download PDF
      </a>
    </div>
  );
}

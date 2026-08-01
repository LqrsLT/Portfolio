import { useCallback, useEffect, useState } from 'react';
import {
  AdminError,
  adminDeleteProject,
  adminLogIn,
  adminLogOut,
  adminSaveProject,
  adminWhoami,
  fetchProjects,
  fetchSkills,
} from '../api/client';
import { useApi } from '../state/useApi';
import type { Project, ProjectKind } from '../api/types';

const FIELD =
  'w-full border border-stroke/30 bg-transparent px-2 py-1 font-mono text-xs text-stroke focus:border-accent focus:outline-none';
const BUTTON =
  'border border-stroke/40 px-3 py-1 font-mono text-xs transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none';

interface Draft {
  slug: string;
  kind: ProjectKind;
  company: string;
  title: string;
  startYear: string;
  endYear: string;
  shortDescription: string;
  longDescription: string;
  skills: string[];
}

const EMPTY: Draft = {
  slug: '',
  kind: 'project',
  company: '',
  title: '',
  startYear: '',
  endYear: '',
  shortDescription: '',
  longDescription: '',
  skills: [],
};

function toDraft(project: Project): Draft {
  return {
    slug: project.slug,
    kind: project.kind,
    company: project.company ?? '',
    title: project.title,
    startYear: project.startYear === null ? '' : String(project.startYear),
    endYear: project.endYear === null ? '' : String(project.endYear),
    shortDescription: project.shortDescription,
    longDescription: project.longDescription,
    skills: project.skills.map((skill) => skill.slug),
  };
}

// The form keeps years as text so a half-typed one is not a number yet.
function toBody(draft: Draft) {
  return {
    slug: draft.slug.trim(),
    kind: draft.kind,
    company: draft.kind === 'work' ? draft.company.trim() : null,
    title: draft.title.trim(),
    startYear: draft.startYear === '' ? null : Number(draft.startYear),
    endYear: draft.endYear === '' ? null : Number(draft.endYear),
    shortDescription: draft.shortDescription,
    longDescription: draft.longDescription,
    skills: draft.skills,
  };
}

function LogIn({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminLogIn(name, password);
      onDone(name);
    } catch (cause) {
      setError(
        cause instanceof AdminError ? cause.message : 'That did not work.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex max-w-xs flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs text-stroke/70">name</span>
        <input
          className={FIELD}
          value={name}
          autoComplete="username"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs text-stroke/70">password</span>
        <input
          className={FIELD}
          type="password"
          value={password}
          autoComplete="current-password"
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="font-mono text-xs text-accent">
          {error}
        </p>
      )}
      <button type="submit" className={BUTTON} disabled={busy}>
        {busy ? 'signing in' : 'sign in'}
      </button>
    </form>
  );
}

export default function Admin() {
  const [who, setWho] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    adminWhoami(abort.signal)
      .then((me) => setWho(me.name))
      .catch(() => setWho(null))
      .finally(() => {
        if (!abort.signal.aborted) {
          setChecking(false);
        }
      });
    return () => abort.abort();
  }, []);

  // the same hook every other window uses, so aborting and retrying are handled
  const projects = useApi(fetchProjects);
  const skills = useApi(fetchSkills);
  const tags = (skills.data ?? []).map((skill) => skill.slug);

  const reload = useCallback(() => {
    projects.retry();
    skills.retry();
  }, [projects, skills]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await adminSaveProject(toBody(draft));
      reload();
      setMessage(`Saved ${draft.slug}.`);
      setDraft(EMPTY);
    } catch (cause) {
      setMessage(
        cause instanceof AdminError ? cause.message : 'That did not save.',
      );
    }
  };

  const handleDelete = async (slug: string) => {
    setMessage(null);
    try {
      await adminDeleteProject(slug);
      reload();
      setMessage(`Deleted ${slug}.`);
    } catch (cause) {
      setMessage(
        cause instanceof AdminError ? cause.message : 'That did not delete.',
      );
    }
  };

  const handleLogOut = async () => {
    await adminLogOut().catch(() => undefined);
    setWho(null);
  };

  const toggleTag = (slug: string) => {
    setDraft((current) => ({
      ...current,
      skills: current.skills.includes(slug)
        ? current.skills.filter((s) => s !== slug)
        : [...current.skills, slug],
    }));
  };

  if (checking) {
    return <p className="font-mono text-xs text-stroke/70">checking</p>;
  }
  if (!who) {
    return <LogIn onDone={setWho} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-stroke/70">
          signed in as {who}
        </span>
        <button type="button" className={BUTTON} onClick={handleLogOut}>
          sign out
        </button>
      </div>

      {(projects.error || skills.error) && (
        <p role="alert" className="font-mono text-xs text-accent">
          Could not load the projects.
        </p>
      )}

      {message && (
        <p role="status" className="font-mono text-xs text-accent">
          {message}
        </p>
      )}

      <form onSubmit={handleSave} className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-stroke/70">slug</span>
            <input
              className={FIELD}
              value={draft.slug}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-stroke/70">title</span>
            <input
              className={FIELD}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-stroke/70">kind</span>
            <select
              className={FIELD}
              value={draft.kind}
              onChange={(e) =>
                setDraft({ ...draft, kind: e.target.value as ProjectKind })
              }
            >
              <option value="project">project</option>
              <option value="work">work</option>
            </select>
          </label>
          {draft.kind === 'work' && (
            <label className="flex flex-col gap-1">
              <span className="font-mono text-xs text-stroke/70">company</span>
              <input
                className={FIELD}
                value={draft.company}
                onChange={(e) =>
                  setDraft({ ...draft, company: e.target.value })
                }
              />
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-stroke/70">start year</span>
            <input
              className={FIELD}
              inputMode="numeric"
              value={draft.startYear}
              onChange={(e) =>
                setDraft({ ...draft, startYear: e.target.value })
              }
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-stroke/70">
              end year, blank if ongoing
            </span>
            <input
              className={FIELD}
              inputMode="numeric"
              value={draft.endYear}
              onChange={(e) => setDraft({ ...draft, endYear: e.target.value })}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs text-stroke/70">
            short description
          </span>
          <input
            className={FIELD}
            value={draft.shortDescription}
            onChange={(e) =>
              setDraft({ ...draft, shortDescription: e.target.value })
            }
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs text-stroke/70">
            long description
          </span>
          <textarea
            className={`${FIELD} h-24`}
            value={draft.longDescription}
            onChange={(e) =>
              setDraft({ ...draft, longDescription: e.target.value })
            }
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="font-mono text-xs text-stroke/70">skills</legend>
          <div className="flex flex-wrap gap-2">
            {tags.map((slug) => (
              <label
                key={slug}
                className={`cursor-pointer border px-2 py-1 font-mono text-xs ${
                  draft.skills.includes(slug)
                    ? 'border-accent text-accent'
                    : 'border-stroke/30'
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={draft.skills.includes(slug)}
                  onChange={() => toggleTag(slug)}
                />
                {slug}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex gap-2">
          <button type="submit" className={BUTTON}>
            save
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={() => setDraft(EMPTY)}
          >
            clear
          </button>
        </div>
      </form>

      <ul className="flex flex-col gap-1">
        {(projects.data ?? []).map((project) => (
          <li
            key={project.slug}
            className="flex items-center gap-2 border border-stroke/20 px-2 py-1"
          >
            <span className="min-w-0 flex-1 truncate font-mono text-xs">
              {project.slug}
              {project.kind === 'work' && (
                <span className="ml-2 text-stroke/60">work</span>
              )}
            </span>
            <button
              type="button"
              className={BUTTON}
              onClick={() => setDraft(toDraft(project))}
            >
              edit
            </button>
            <button
              type="button"
              className={BUTTON}
              onClick={() => handleDelete(project.slug)}
            >
              delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

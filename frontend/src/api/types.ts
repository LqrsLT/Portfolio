// Response shapes of the read-only content api. They mirror the backend's json
// one to one, so a change there fails typecheck here.

export interface About {
  intro: string;
  email: string;
}

// language, tool or domain. Domains are the broad claims, and have no project join.
export type SkillKind = 'language' | 'tool' | 'domain';

// A tag on a project. The slug is the join key and doubles as the map's node id.
export interface ProjectSkill {
  slug: string;
  name: string;
  kind: SkillKind;
}

export interface Skill extends ProjectSkill {
  projectCount: number;
}

export interface ProjectLink {
  label: string;
  url: string;
  type: string;
}

// A job is the same row with a company on it, which is why the cv and the projects
// window cannot disagree about one.
export type ProjectKind = 'project' | 'work';

export interface Project {
  slug: string;
  kind: ProjectKind;
  company: string | null;
  title: string;
  startYear: number | null;
  endYear: number | null;
  shortDescription: string;
  longDescription: string;
  skills: ProjectSkill[];
  links: ProjectLink[];
}

export interface CvContact {
  email: string;
  location: string;
  languages: string[];
}

export interface CvExperience {
  slug: string;
  title: string;
  company: string | null;
  startYear: number | null;
  endYear: number | null;
  description: string;
  bullets: string[];
}

export interface CvEducation {
  degree: string;
  school: string;
  startYear: number | null;
  endYear: number | null;
}

export interface CvReference {
  name: string;
  title: string;
}

// model and cpuCelsius are null on a machine that does not publish them, which is
// every dev laptop and no raspberry pi
export interface Host {
  model: string | null;
  kernel: string;
  uptimeSeconds: number;
  load: [number, number, number];
  cpuCelsius: number | null;
}

export interface Cv {
  contact: CvContact;
  profile: string;
  experience: CvExperience[];
  education: CvEducation[];
  expertise: string[];
  references: CvReference[];
}

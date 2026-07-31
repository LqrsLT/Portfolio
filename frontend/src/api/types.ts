// Response shapes of the read-only content api. They mirror the backend's json
// one to one, so a change there fails typecheck here.

export interface About {
  intro: string;
  email: string;
}

export interface Skill {
  name: string;
}

export interface ProjectLink {
  label: string;
  url: string;
  type: string;
}

export interface Project {
  slug: string;
  title: string;
  startYear: number | null;
  endYear: number | null;
  shortDescription: string;
  longDescription: string;
  imagePath: string;
  altImage: string;
  languages: string[];
  links: ProjectLink[];
}

export interface CvContact {
  email: string;
  location: string;
  languages: string[];
}

export interface CvExperience {
  title: string;
  company: string;
  startYear: string;
  endYear: string;
  description: string;
  bullets: string[];
}

export interface CvEducation {
  degree: string;
  school: string;
  startYear: string;
  endYear: string;
}

export interface CvReference {
  name: string;
  title: string;
}

export interface Cv {
  contact: CvContact;
  profile: string;
  experience: CvExperience[];
  education: CvEducation[];
  expertise: string[];
  references: CvReference[];
}

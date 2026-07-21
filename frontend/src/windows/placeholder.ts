export interface PlaceholderProject {
  slug: string;
  name: string;
  blurb: string;
}

export const PLACEHOLDER_PROJECTS: readonly PlaceholderProject[] = [
  { slug: 'esread', name: 'ESRead', blurb: 'E-reader companion. Placeholder blurb until the API lands.' },
  { slug: 'escam', name: 'ESCam', blurb: 'Camera project. Placeholder blurb until the API lands.' },
  { slug: 'buddy', name: 'Buddy', blurb: 'Assistant project. Placeholder blurb until the API lands.' },
  { slug: 'trading', name: 'Trading experiments', blurb: 'Market tinkering. Placeholder blurb until the API lands.' },
];

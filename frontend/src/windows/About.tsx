import Logo from '../Components/Logo/Logo';

export default function About() {
  return (
    <div className="flex flex-col gap-4">
      <Logo />
      <h1 className="font-sans text-2xl">Hi, I'm Lars.</h1>
      <p className="max-w-prose text-sm text-stroke/80">
        I build things end to end: C++ backends, React frontends, and the odd embedded
        experiment. This site is a small window manager, built from scratch.
      </p>
    </div>
  );
}

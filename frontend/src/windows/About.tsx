import Logo from '../Components/Logo/Logo';

export default function About() {
  return (
    <div className="flex flex-col gap-5">
      <Logo className="h-20 w-20 text-stroke" />
      <h1 className="font-sans text-3xl font-semibold tracking-tight">Hi, I'm Lars.</h1>
      <p className="max-w-prose text-sm leading-relaxed text-stroke/80">
        I build things end to end: C++ backends, React frontends, and the odd embedded
        experiment. This site is a small window manager, built from scratch.
      </p>
    </div>
  );
}

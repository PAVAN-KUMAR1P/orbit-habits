import { WorldAnchor } from './World';

/** Title on the sky, with the whole system far away beside it. */
export function ScreenHeader({ title }: { title: string }) {
  return (
    <header className="flex h-40 items-center justify-between px-5">
      <h1 className="display on-sky text-[3.4rem]">{title}</h1>
      <WorldAnchor fit="distant" className="size-36 shrink-0" aria-hidden="true" />
    </header>
  );
}

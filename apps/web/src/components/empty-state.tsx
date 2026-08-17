import type { Icon } from '@phosphor-icons/react';
import { FolderOpen } from '@phosphor-icons/react';

export function EmptyState({
  title,
  hint,
  icon: Glyph = FolderOpen,
}: {
  title: string;
  hint?: string;
  icon?: Icon;
}) {
  return (
    <div className="rounded-lg bg-card px-6 py-14 text-center">
      <Glyph className="mx-auto size-8 text-muted-foreground" weight="duotone" />
      <p className="mt-3 text-lg font-semibold">{title}</p>
      {hint ? <p className="mt-2 text-pretty text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

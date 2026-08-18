import { cn } from '@/lib/utils';

const sizes = {
  sm: { dot: 'size-2.5', text: 'text-base' },
  md: { dot: 'size-3', text: 'text-xl' },
} as const;

/**
 * Marca de la aplicacion: punto de color + wordmark.
 * Se reutiliza en la cabecera y en la card de acceso.
 */
export function BrandMark({
  size = 'sm',
  className,
}: {
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <span className={cn('shrink-0 rounded-full bg-primary', sizes[size].dot)} />
      <span className={cn('font-heading tracking-tight', sizes[size].text)}>SEO Workspace</span>
    </span>
  );
}

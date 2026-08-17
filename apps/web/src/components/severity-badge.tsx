import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const tone: Record<string, string> = {
  critical: 'border-transparent bg-severity-critical/10 text-severity-critical',
  high: 'border-transparent bg-severity-high/10 text-severity-high',
  medium: 'border-transparent bg-severity-medium/10 text-severity-medium',
  low: 'border-transparent bg-severity-low/10 text-severity-low',
};

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <Badge variant="outline" className={cn('capitalize', tone[severity])}>
      {severity}
    </Badge>
  );
}

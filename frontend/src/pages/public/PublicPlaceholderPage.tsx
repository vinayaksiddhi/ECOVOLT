import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '../../components/ui';

export function PublicPlaceholderPage({
  title,
  description,
  phaseLabel,
}: {
  title: string;
  description: string;
  phaseLabel: string;
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Card padding="lg">
        <Badge tone="info">{phaseLabel}</Badge>
        <h1 className="mt-3 text-2xl font-bold text-charcoal-900">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-charcoal-700">{description}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/">
            <Button variant="outline">Return Home</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

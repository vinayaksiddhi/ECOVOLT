import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  ClipboardCheck,
  MapPin,
  PackageCheck,
  Search,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '../../components/ui';

const workflowSteps = [
  {
    step: '01',
    title: 'Identify Category & Review Safety Steps',
    description:
      'Select your item category (laptop, phone, monitor, charger, or batteries) and follow preparation steps such as backing up and wiping personal data or taping battery terminals.',
    icon: <Search className="h-5 w-5" />,
  },
  {
    step: '02',
    title: 'Register Your Item Details',
    description:
      'Enter quantity, physical condition, description, optional photo (validated JPG/PNG/WEBP), and approximate pickup/drop-off location.',
    icon: <ClipboardCheck className="h-5 w-5" />,
  },
  {
    step: '03',
    title: 'Choose a Verified Recycler',
    description:
      'Browse verified partners accepting your waste category on the interactive OpenStreetMap directory and choose Doorstep Pickup or Facility Drop-off based on partner capability.',
    icon: <MapPin className="h-5 w-5" />,
  },
  {
    step: '04',
    title: 'Partner Review & Pickup Scheduling',
    description:
      'Your selected partner reviews the request and either accepts it (scheduling a pickup slot if applicable) or rejects it with a clear reason.',
    icon: <CalendarCheck2 className="h-5 w-5" />,
  },
  {
    step: '05',
    title: 'Physical Handover Confirmation',
    description:
      'During doorstep collection or facility drop-off, the authorised partner confirms physical receipt and logs verified handover quantities.',
    icon: <Truck className="h-5 w-5" />,
  },
  {
    step: '06',
    title: 'Processing Updates & Transparent History',
    description:
      'Track every status transition in your dashboard timeline with timestamps, responsible actor roles, and partner processing remarks.',
    icon: <PackageCheck className="h-5 w-5" />,
  },
];

export function HowItWorksPage() {
  return (
    <div className="space-y-12 py-12 sm:py-16">
      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Badge tone="forest">End-to-End Disposal Workflow</Badge>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-charcoal-900 sm:text-4xl">
          How E-Cycle Works
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-charcoal-700">
          Every disposal request follows a validated, auditable lifecycle. Items are never marked as
          recycled upon submission—statuses advance only when authorised partners confirm collection,
          receipt, and processing.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {workflowSteps.map((item) => (
            <Card key={item.step} className="flex flex-col">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
                  {item.icon}
                </span>
                <span className="text-xs font-bold tracking-wider text-charcoal-500">
                  STEP {item.step}
                </span>
              </div>
              <h2 className="mt-4 text-base font-semibold text-charcoal-900">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-700">{item.description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Card className="border-red-200 bg-red-50/70">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <div>
              <h2 className="text-base font-semibold text-red-950">
                Separate Pathway for Batteries &amp; Power Banks
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-red-900">
                Batteries must never be mixed with general electronics or household trash. Tape
                exposed terminals, isolate swollen or damaged cells in a non-flammable container,
                and route them exclusively to partners verified for battery handling.
              </p>
              <div className="mt-4">
                <Link to="/disposal-guide">
                  <Button variant="outline" size="sm">
                    Read Battery Disposal Instructions
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-charcoal-900">Start your first request</h2>
            <p className="mt-1 text-sm text-charcoal-600">
              Create a Citizen account or browse authorised collection partners near you.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/recyclers">
              <Button variant="outline">Find Recyclers</Button>
            </Link>
            <Link to="/register">
              <Button>
                Register as Citizen
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}

import { DisposalGuideView } from '../../components/guide/DisposalGuideView';

export function DisposalGuidePage({ portalMode = 'public' }: { portalMode?: 'public' | 'citizen' }) {
  if (portalMode === 'citizen') {
    return <DisposalGuideView portalMode="citizen" />;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <DisposalGuideView portalMode="public" />
    </div>
  );
}

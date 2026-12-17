import { PartnerDirectoryView } from '../../components/recyclers/PartnerDirectoryView';

export function RecyclersPage({ portalMode = 'public' }: { portalMode?: 'public' | 'citizen' }) {
  if (portalMode === 'citizen') {
    return <PartnerDirectoryView portalMode="citizen" />;
  }

  return (
    <div className="bg-surface-canvas bg-mineral-wash py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <PartnerDirectoryView portalMode="public" />
      </div>
    </div>
  );
}

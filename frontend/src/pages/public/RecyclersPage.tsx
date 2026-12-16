import { PartnerDirectoryView } from '../../components/recyclers/PartnerDirectoryView';

export function RecyclersPage({ portalMode = 'public' }: { portalMode?: 'public' | 'citizen' }) {
  if (portalMode === 'citizen') {
    return <PartnerDirectoryView portalMode="citizen" />;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PartnerDirectoryView portalMode="public" />
    </div>
  );
}

import { RouteSkeleton } from '@/components/RouteSkeleton';

export default function DashboardLoading() {
  return <RouteSkeleton title="Dashboard" rows={3} tiles={4} />;
}

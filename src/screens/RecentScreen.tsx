import { ActivityList } from '../components/ActivityList';
import { TopBar } from '../components/ui';

export function RecentScreen() {
  return (
    <>
      <TopBar title="Recently put away" />
      <p className="muted" style={{ margin: '0 4px 12px' }}>Everything you've added or moved, newest first.</p>
      <ActivityList limit={200} />
    </>
  );
}

import { lazy, Suspense } from 'react';
import { useRoute } from './router';
import { Toaster } from './components/ui';
import { Home } from './screens/Home';
import { ContainerScreen } from './screens/ContainerScreen';
import { ItemScreen } from './screens/ItemScreen';
import { MoveScreen } from './screens/MoveScreen';
import { RecentScreen } from './screens/RecentScreen';
import { SettingsScreen } from './screens/SettingsScreen';

// QR libraries are heavy; load them only when needed.
const LabelsScreen = lazy(() => import('./screens/LabelsScreen').then((m) => ({ default: m.LabelsScreen })));
const ScanScreen = lazy(() => import('./screens/ScanScreen').then((m) => ({ default: m.ScanScreen })));

export function App() {
  const route = useRoute();
  let screen;
  switch (route.name) {
    case 'home': screen = <Home />; break;
    case 'container': screen = <ContainerScreen key={route.id} id={route.id} />; break;
    case 'item': screen = <ItemScreen key={route.id} id={route.id} />; break;
    case 'move': screen = <MoveScreen key={route.kind + route.id} kind={route.kind} id={route.id} />; break;
    case 'recent': screen = <RecentScreen />; break;
    case 'labels': screen = <LabelsScreen ids={route.ids} />; break;
    case 'scan': screen = <ScanScreen />; break;
    case 'settings': screen = <SettingsScreen />; break;
  }
  return (
    <div className="app">
      <Suspense fallback={<div className="empty">Loading…</div>}>{screen}</Suspense>
      <Toaster />
    </div>
  );
}

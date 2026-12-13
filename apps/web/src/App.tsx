import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import { MotionConfig } from 'motion/react';
import { SettingsProvider, useReducedMotion } from './settings/settings.tsx';
import { PaperFilters } from './design/PaperLayers.tsx';
import { ButtonLink, Loader } from './design/components/index.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TrialRecording } from './play/recording.tsx';
import { NotFound, RouteError } from './views/common/NotFound.tsx';
import { GroupProvider } from './offline/GroupProvider.tsx';
import { UpdateNotice } from './offline/OfflineUi.tsx';
import { ReadAloudBar } from './speech/ReadAloudBar.tsx';
import { usePageTitle } from './layout/pageTitle.ts';
import { useViewFocus } from './layout/viewFocus.ts';

// Die Karte ist die Startseite und lädt dort sofort. Wer direkt in ein Spiel springt,
// lädt die Umrisse von Sachsen (rund 20 KB nach gzip) nicht mit.
const loadMap = () => import('./views/map/MapView.tsx');
const startsOnMap = typeof window !== 'undefined' && window.location.pathname === '/';
const mapImport = startsOnMap ? loadMap() : undefined;
const MapView = lazy(() => (mapImport ?? loadMap()).then((m) => ({ default: m.MapView })));
const PlayView = lazy(() =>
  import('./views/play/PlayView.tsx').then((m) => ({ default: m.PlayView })),
);
const PlayRoute = lazy(() =>
  import('./views/play/PlayView.tsx').then((m) => ({ default: m.PlayRoute })),
);

const PlaceView = lazy(() =>
  import('./views/place/PlaceView.tsx').then((m) => ({ default: m.PlaceView })),
);
const JoinView = lazy(() =>
  import('./views/join/JoinView.tsx').then((m) => ({ default: m.JoinView })),
);

const GroupStudioView = lazy(() =>
  import('./views/studio/StudioView.tsx').then((m) => ({ default: m.GroupStudioView })),
);
const PreparedStudioView = lazy(() =>
  import('./views/studio/StudioView.tsx').then((m) => ({ default: m.PreparedStudioView })),
);

const AboutPage = lazy(() =>
  import('./views/info/InfoPages.tsx').then((m) => ({ default: m.AboutPage })),
);
const ImprintPage = lazy(() =>
  import('./views/info/InfoPages.tsx').then((m) => ({ default: m.ImprintPage })),
);
const AccessibilityPage = lazy(() =>
  import('./views/info/InfoPages.tsx').then((m) => ({ default: m.AccessibilityPage })),
);
const PrivacyPage = lazy(() =>
  import('./views/info/InfoPages.tsx').then((m) => ({ default: m.PrivacyPage })),
);

const BoxView = lazy(() => import('./views/box/BoxView.tsx').then((m) => ({ default: m.BoxView })));
const IllustrationsPage = lazy(() =>
  import('./views/info/IllustrationsPage.tsx').then((m) => ({ default: m.IllustrationsPage })),
);
const TeacherShell = lazy(() =>
  import('./views/teacher/TeacherShell.tsx').then((m) => ({ default: m.TeacherShell })),
);
const TeacherHome = lazy(() =>
  import('./views/teacher/TeacherHome.tsx').then((m) => ({ default: m.TeacherHome })),
);
const ClassPage = lazy(() =>
  import('./views/teacher/ClassPage.tsx').then((m) => ({ default: m.ClassPage })),
);
const GroupPage = lazy(() =>
  import('./views/teacher/GroupPage.tsx').then((m) => ({ default: m.GroupPage })),
);
const GroupReportPage = lazy(() =>
  import('./views/teacher/GroupReportPage.tsx').then((m) => ({ default: m.GroupReportPage })),
);
const WorkshopPage = lazy(() =>
  import('./views/teacher/WorkshopPage.tsx').then((m) => ({ default: m.WorkshopPage })),
);
const WorkshopSheetPage = lazy(() =>
  import('./views/teacher/WorkshopSheetPage.tsx').then((m) => ({ default: m.WorkshopSheetPage })),
);
const GalleryWall = lazy(() =>
  import('./views/gallery/GalleryWall.tsx').then((m) => ({ default: m.GalleryWall })),
);
const QrSheetPage = lazy(() =>
  import('./views/teacher/QrSheetPage.tsx').then((m) => ({ default: m.QrSheetPage })),
);
const NewClassPage = lazy(() =>
  import('./views/teacher/ReleaseSection.tsx').then((m) => ({ default: m.NewClassPage })),
);

const PatternPage = import.meta.env.DEV
  ? lazy(() => import('./views/pattern/PatternPage.tsx'))
  : null;

function Shell() {
  const reduced = useReducedMotion();
  usePageTitle();
  const viewTitle = useViewFocus();
  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <PaperFilters />
      <Suspense
        fallback={
          <div className="route-loading">
            <Loader />
          </div>
        }
      >
        <Outlet />
      </Suspense>
      <ReadAloudBar />
      <UpdateNotice />
      {/* Steht dauerhaft im DOM, damit der Titel nach einem Wechsel der Ansicht angesagt wird */}
      <p className="visually-hidden" role="status">
        {viewTitle}
      </p>
    </MotionConfig>
  );
}

const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <MapView /> },
      {
        path: '/ausprobieren/bastei',
        element: (
          <TrialRecording>
            <PlayView
              placeId="bastei"
              gameId="bastei-schaetzfrage"
              trial
              rewardAction={
                <ButtonLink to="/ausprobieren/studio" variant="reward" large icon="star">
                  Meinen Sandstein im Bild ansehen
                </ButtonLink>
              }
            />
          </TrialRecording>
        ),
      },
      { path: '/ausprobieren/studio', element: <PreparedStudioView /> },
      { path: '/studio', element: <GroupStudioView /> },
      { path: '/beitreten', element: <JoinView /> },
      { path: '/ueber', element: <AboutPage /> },
      { path: '/impressum', element: <ImprintPage /> },
      { path: '/datenschutz', element: <PrivacyPage /> },
      { path: '/barrierefreiheit', element: <AccessibilityPage /> },
      { path: '/illustrationen', element: <IllustrationsPage /> },
      { path: '/kiste', element: <BoxView /> },
      { path: '/galerie', element: <GalleryWall /> },
      { path: '/ort/:placeId', element: <PlaceView /> },
      {
        path: '/lehrkraefte',
        element: <TeacherShell />,
        children: [
          { index: true, element: <TeacherHome /> },
          { path: 'neu', element: <NewClassPage /> },
          { path: 'qr-codes', element: <QrSheetPage /> },
          { path: 'werkstatt', element: <WorkshopPage /> },
          { path: 'werkstatt/bogen', element: <WorkshopSheetPage /> },
          { path: 'klasse/:classId', element: <ClassPage /> },
          { path: 'klasse/:classId/:section', element: <ClassPage /> },
          { path: 'klasse/:classId/gruppe/:groupId', element: <GroupPage /> },
          { path: 'klasse/:classId/gruppe/:groupId/bericht', element: <GroupReportPage /> },
        ],
      },
      { path: '/ort/:placeId/:gameId', element: <PlayRoute /> },
      ...(PatternPage ? [{ path: '/muster', element: <PatternPage /> }] : []),
      { path: '*', element: <NotFound /> },
    ],
  },
]);

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <GroupProvider>
          <RouterProvider router={router} />
        </GroupProvider>
      </SettingsProvider>
    </QueryClientProvider>
  );
}

import { useEffect, useRef } from 'react';
import { NavLink, Navigate, useLocation, useParams } from 'react-router';
import { Badge, StatusMessage } from '../../design/components/index.ts';
import { formatDate } from '../../teacher/format.ts';
import { ContributionsSection } from './ContributionsSection.tsx';
import { GroupsSection } from './GroupsSection.tsx';
import { OverviewSection } from './OverviewSection.tsx';
import { ReleaseSection } from './ReleaseSection.tsx';
import { useTeacher } from './TeacherShell.tsx';

const SECTIONS = [
  { id: 'uebersicht', title: 'Übersicht' },
  { id: 'freigabe', title: 'Freigabe und Beitreten' },
  { id: 'gruppen', title: 'Gruppen' },
  { id: 'beitraege', title: 'Bildbeiträge' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

/** Eine Lerngruppe mit ihren Bereichen. */
export function ClassPage() {
  const { overview } = useTeacher();
  const { classId, section } = useParams();
  const deleted = (useLocation().state as { deleted?: string } | null)?.deleted;
  const deletedNote = useRef<HTMLDivElement>(null);
  // Nach dem Löschen einer Gruppe in ihrer Ansicht liegt der Fokus auf der Meldung hier
  useEffect(() => {
    if (deleted) deletedNote.current?.focus();
  }, [deleted]);
  const entry = overview.classes.find((candidate) => candidate.id === classId);
  if (!entry) {
    return (
      <div className="teacher-page">
        <h1>Diese Lerngruppe gibt es hier nicht</h1>
        <p>
          Vielleicht gehört sie zu einer anderen Kopie oder ist abgelaufen.{' '}
          <NavLink to="/lehrkraefte">Zu den Lerngruppen</NavLink>
        </p>
      </div>
    );
  }
  const current = SECTIONS.find((candidate) => candidate.id === section);
  if (!current) return <Navigate to={`/lehrkraefte/klasse/${entry.id}/uebersicht`} replace />;
  const active: SectionId = current.id;
  const waiting = entry.contributions.filter((c) => c.state === 'pending').length;

  return (
    <div className="teacher-page">
      <nav className="teacher-crumbs" aria-label="Pfad">
        <NavLink to="/lehrkraefte" end>
          Lerngruppen
        </NavLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{entry.label}</span>
      </nav>
      <div className="teacher-page__head">
        <h1>{entry.label}</h1>
        {overview.session.workspace.kind === 'sample' && (
          <Badge tone="muted" icon="lock">
            Schreibgeschützt
          </Badge>
        )}
        {entry.completed && (
          <Badge tone="pine" icon="check">
            Quest abgeschlossen
          </Badge>
        )}
      </div>
      {entry.deletesAt && (
        <p className="teacher-note teacher-retention">
          {entry.completed
            ? `Geräte senden nichts mehr. Beobachtungen, Gruppenbericht und Bildbeiträge bleiben bis zum ${formatDate(entry.deletesAt)} und werden dann gelöscht.`
            : `Alle Daten dieser Lerngruppe werden spätestens am ${formatDate(entry.deletesAt)} gelöscht.`}
        </p>
      )}
      {deleted && (
        <div ref={deletedNote} tabIndex={-1} className="teacher-deleted">
          <StatusMessage kind="success">
            Gruppe {deleted} ist gelöscht, mit allen Beobachtungen, Einordnungen und Bildbeiträgen.
          </StatusMessage>
        </div>
      )}
      <nav className="teacher-sections" aria-label="Bereiche der Lerngruppe">
        {SECTIONS.map((candidate) => (
          <NavLink
            key={candidate.id}
            to={`/lehrkraefte/klasse/${entry.id}/${candidate.id}`}
            className="teacher-sections__link"
          >
            {candidate.title}
            {candidate.id === 'beitraege' && waiting > 0 && (
              <span className="teacher-sections__count">{waiting} wartend</span>
            )}
          </NavLink>
        ))}
      </nav>
      <section className="teacher-section" aria-labelledby="bereich-titel">
        <h2
          id="bereich-titel"
          className="visually-hidden"
          data-page-title={`${current.title}, ${entry.label}`}
        >
          {current.title}
        </h2>
        {active === 'uebersicht' && <OverviewSection entry={entry} />}
        {active === 'freigabe' && <ReleaseSection entry={entry} />}
        {active === 'gruppen' && <GroupsSection entry={entry} />}
        {active === 'beitraege' && <ContributionsSection entry={entry} />}
      </section>
    </div>
  );
}

import { Link } from 'react-router';
import { ButtonLink } from '../../design/components/index.ts';
import { useQuestPackage } from '../../content/packages.ts';
import { TIME_BUDGET_NAMES, plural } from '../../teacher/format.ts';
import { useTeacher } from './TeacherShell.tsx';

/** Startseite des Lehrkräftebereichs: alle Lerngruppen des Bereichs. */
export function TeacherHome() {
  const { overview, writable } = useTeacher();
  const quest = useQuestPackage();
  const placeName = (id: string) =>
    quest.data?.pkg.places.find((place) => place.id === id)?.name ?? id;
  return (
    <div className="teacher-page">
      <div className="teacher-page__head">
        <h1>Lerngruppen</h1>
        <div className="teacher-form__actions">
          <ButtonLink to="/lehrkraefte/qr-codes" variant="secondary" icon="qr">
            QR-Codes der Orte
          </ButtonLink>
          <ButtonLink to="/lehrkraefte/werkstatt" variant="secondary" icon="list">
            Werkstatt
          </ButtonLink>
          {writable && (
            <ButtonLink to="/lehrkraefte/neu" variant="secondary" icon="forward">
              Neue Lerngruppe
            </ButtonLink>
          )}
        </div>
      </div>
      {overview.classes.length === 0 ? (
        <p className="teacher-empty">
          Noch keine Lerngruppe. Mit „Neue Lerngruppe“ legt ihr eine an und gebt Orte frei.
        </p>
      ) : (
        <ul className="teacher-classes">
          {overview.classes.map((entry) => {
            const waiting = entry.contributions.filter((c) => c.state === 'pending').length;
            const joined = entry.groups.filter((g) => g.joined).length;
            return (
              <li key={entry.id} className="teacher-card teacher-classes__item">
                <h2 className="teacher-classes__title">
                  <Link to={`/lehrkraefte/klasse/${entry.id}`}>{entry.label}</Link>
                </h2>
                <dl className="teacher-facts">
                  <div>
                    <dt>Klassencode</dt>
                    <dd className="teacher-code">{entry.classCode}</dd>
                  </div>
                  <div>
                    <dt>Zeitbudget</dt>
                    <dd>{TIME_BUDGET_NAMES[entry.timeBudget]}</dd>
                  </div>
                  <div>
                    <dt>Freigegebene Orte</dt>
                    <dd>{entry.placeIds.map(placeName).join(', ') || 'keine'}</dd>
                  </div>
                  <div>
                    <dt>Gruppen</dt>
                    <dd>
                      {plural(entry.groups.length, 'Gruppe', 'Gruppen')}, davon {joined} mit Gerät
                    </dd>
                  </div>
                  <div>
                    <dt>Bildbeiträge</dt>
                    <dd>
                      {plural(entry.contributions.length, 'Beitrag', 'Beiträge')}
                      {waiting > 0 && `, ${waiting} wartend`}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

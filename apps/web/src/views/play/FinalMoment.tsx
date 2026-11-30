import { useEffect, useState } from 'react';
import { ButtonLink } from '../../design/components/index.ts';
import { PaperSnippets } from '../../design/motion/Motion.tsx';
import { useGroup } from '../../offline/GroupProvider.tsx';

/**
 * Abschlussmoment der finalen Quest: Papierschnipsel, der Weg ins Studio und
 * der Hinweis, dass die Lehrkraft das Bild für die Galeriewand freigibt.
 */
export function FinalMoment() {
  const { access } = useGroup();
  const [active, setActive] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setActive(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="final-moment">
      <PaperSnippets active={active} />
      <p className="final-moment__title">Die finale Quest ist geschafft.</p>
      <p>
        Jetzt gestaltet ihr aus allen Items in eurer Kiste ein gemeinsames Bild. Eure Lehrkraft kann
        es danach für die Galeriewand freigeben.
      </p>
      <ButtonLink
        to={access ? '/studio' : '/ausprobieren/studio'}
        variant="reward"
        large
        icon="star"
      >
        Unser Bild gestalten
      </ButtonLink>
    </div>
  );
}

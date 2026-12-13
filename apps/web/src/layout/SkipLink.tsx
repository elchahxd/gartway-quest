/**
 * Sprunglink zum Inhalt, das erste Element jeder Ansicht. Er setzt den Fokus
 * auf den Hauptbereich, damit der nächste Tabulator dort weitergeht und
 * Screenreader dort weiterlesen. Ein Anker allein verschiebt nur die
 * Lesestelle, der Fokus bliebe auf `body`. Wo Bedienelemente im Hauptbereich
 * vor dem Inhalt stehen, wie auf der Galeriewand, nennt `target` das Ziel
 * dahinter.
 */
export function SkipLink({ target = 'inhalt' }: { target?: string }) {
  return (
    <a
      className="skip-link"
      href={`#${target}`}
      onClick={(event) => {
        const element = document.getElementById(target);
        if (!element) return;
        event.preventDefault();
        if (!element.hasAttribute('tabindex')) element.tabIndex = -1;
        element.focus();
      }}
    >
      Zum Inhalt springen
    </a>
  );
}

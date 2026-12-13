/**
 * Sprunglink zum Inhalt, das erste Element jeder Ansicht. Er setzt den Fokus
 * auf den Hauptbereich, damit der nächste Tabulator dort weitergeht und
 * Screenreader dort weiterlesen. Ein Anker allein verschiebt nur die
 * Lesestelle, der Fokus bliebe auf `body`.
 */
export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#inhalt"
      onClick={(event) => {
        const main = document.getElementById('inhalt');
        if (!main) return;
        event.preventDefault();
        if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
        main.focus();
      }}
    >
      Zum Inhalt springen
    </a>
  );
}

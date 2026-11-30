import type { ProviderInfo, TeacherRole } from '@gartway-quest/shared/teacher';

/**
 * Identitätsschicht. Ein Anbieter prüft die Anmeldung einer Lehrkraft und
 * liefert nur ein Pseudonym und die daraus abgeleiteten Rollen. Klarnamen und
 * E-Mail-Adressen nimmt die Anwendung nie an. Ein Identitätsanbieter über
 * OIDC oder SAML wird als weitere Umsetzung dieser Schnittstelle angeschlossen
 * (docs/anmeldung.md).
 */
export interface VerifiedIdentity {
  /** Kennung des Anbieters, etwa `demo` oder `oidc:schulportal` */
  provider: string;
  /** Pseudonym der Lehrkraft beim Anbieter, etwa ein paarweiser `sub` */
  subject: string;
  roles: TeacherRole[];
}

/** Was der Anbieter zur Anmeldung braucht, etwa den Rückgabewert eines OIDC-Ablaufs. */
export interface SignInRequest {
  /** Rohe Angaben des Anbieters nach der Prüfung, ohne Klarnamen */
  claims?: Record<string, unknown>;
}

export interface IdentityProvider {
  readonly info: ProviderInfo;
  /**
   * Prüft eine Anmeldung. Wirft `IdentityUnavailableError`, wenn der Anbieter
   * nicht erreichbar ist, und `IdentityRejectedError`, wenn die Person keine
   * Lehrkraft ist.
   */
  signIn(request: SignInRequest): Promise<VerifiedIdentity>;
  /** Leitet aus den Angaben des Anbieters die Rollen ab. */
  deriveRoles(claims: Record<string, unknown>): TeacherRole[];
  /** Meldet beim Anbieter ab, falls er eine zentrale Abmeldung vorsieht. */
  signOut(subject: string): Promise<void>;
}

/** Der Anbieter antwortet nicht. Bestehende Sitzungen und Gruppengeräte laufen weiter. */
export class IdentityUnavailableError extends Error {}

/** Die Anmeldung ist gültig, die Person hat aber keine Rolle im Lehrkräftebereich. */
export class IdentityRejectedError extends Error {}

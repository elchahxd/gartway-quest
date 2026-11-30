import { randomUUID } from 'node:crypto';
import type { ProviderInfo, TeacherRole } from '@gartway-quest/shared/teacher';
import type { IdentityProvider, SignInRequest, VerifiedIdentity } from './provider.ts';

/**
 * Anmeldung der öffentlichen Demo. Sie prüft keine Person, sondern vergibt je
 * Besucherkopie ein zufälliges Pseudonym und die Rolle Lehrkraft. Das steht
 * offen in `info` und wird in der Oberfläche angezeigt.
 */
export class DemoIdentityProvider implements IdentityProvider {
  readonly info: ProviderInfo = {
    id: 'demo',
    name: 'Demo-Anmeldung',
    verification: 'demo',
    notice:
      'Es ist kein Identitätsanbieter angeschlossen. Niemand wird geprüft, jede Kopie bekommt ein zufälliges Pseudonym. Im Schulbetrieb meldet sich die Lehrkraft über einen Identitätsanbieter an, angeschlossen über OIDC oder SAML.',
  };

  async signIn(request: SignInRequest): Promise<VerifiedIdentity> {
    return {
      provider: this.info.id,
      subject: `demo-${randomUUID()}`,
      roles: this.deriveRoles(request.claims ?? {}),
    };
  }

  /** Die Demo prüft niemanden, jede Kopie gehört einer Lehrkraft. */
  deriveRoles(_claims: Record<string, unknown>): TeacherRole[] {
    return ['teacher'];
  }

  async signOut(): Promise<void> {
    // Die Demo kennt keine zentrale Abmeldung.
  }
}

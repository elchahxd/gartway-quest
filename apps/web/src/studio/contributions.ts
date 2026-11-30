import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import {
  groupContribution,
  submissionResult,
  type CollageInput,
  type ContributionState,
} from '@gartway-quest/shared/collage';
import type { GroupAccess } from '../offline/store.ts';

export class SubmitError extends Error {
  constructor(
    message: string,
    readonly code: 'network' | 'limit' | 'not_released' | 'gone' | 'other',
  ) {
    super(message);
  }
}

export const STATE_TEXT: Record<ContributionState, string> = {
  pending: 'Wartet auf die Freigabe',
  released: 'Freigegeben für die Galeriewand',
  rejected: 'Nicht freigegeben',
  revoked: 'Freigabe zurückgenommen',
};

const headers = (access: GroupAccess) => ({
  Authorization: `Bearer ${access.token}`,
  'Content-Type': 'application/json',
});

/** Reicht einen Bildbeitrag ein. Dieselbe Kennung ein zweites Mal ändert nichts. */
export async function submitContribution(
  access: GroupAccess,
  id: string,
  input: CollageInput,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  let response: Response;
  try {
    response = await fetcher(`/api/v1/groups/${access.session.groupId}/contributions`, {
      method: 'POST',
      headers: headers(access),
      body: JSON.stringify({ id, input }),
    });
  } catch {
    throw new SubmitError(
      'Das Bild ist nicht angekommen. Prüft die Verbindung und versucht es noch einmal.',
      'network',
    );
  }
  if (response.ok) {
    submissionResult.parse(await response.json());
    return;
  }
  if (response.status === 409) {
    throw new SubmitError('Eure Gruppe hat schon so viele Bilder eingereicht, wie gehen.', 'limit');
  }
  if (response.status === 403) {
    throw new SubmitError('Diese Quest ist für eure Lerngruppe nicht freigegeben.', 'not_released');
  }
  if (response.status === 410 || response.status === 401) {
    throw new SubmitError('Dieser Gruppenzugang gilt nicht mehr.', 'gone');
  }
  throw new SubmitError('Das Einreichen hat gerade nicht geklappt.', 'other');
}

const listResponse = z.strictObject({ contributions: z.array(groupContribution) });

/** Die eingereichten Bilder der Gruppe mit ihrem Stand, sobald das Gerät Netz hat. */
export function useGroupContributions(access: GroupAccess | undefined, online: boolean) {
  return useQuery({
    queryKey: ['group-contributions', access?.session.groupId],
    enabled: Boolean(access) && online,
    queryFn: async () => {
      const response = await fetch(`/api/v1/groups/${access!.session.groupId}/contributions`, {
        headers: headers(access!),
      });
      if (!response.ok) throw new Error(`Antwort ${response.status}`);
      return listResponse.parse(await response.json()).contributions;
    },
    staleTime: 15_000,
  });
}

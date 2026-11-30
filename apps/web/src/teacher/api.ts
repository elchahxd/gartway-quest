import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { classOverview, groupObservations } from '@gartway-quest/shared/dashboard';
import type { CompetenceLevel } from '@gartway-quest/shared/content';
import {
  workspaceOverview,
  type ClassSettings,
  type Decision,
  type GroupNameRequest,
  type WorkspaceOverview,
} from '@gartway-quest/shared/teacher';
import { workshopOverview, type WorkshopDecision } from '@gartway-quest/shared/workshop';

/** Fehler des Lehrkräftebereichs mit der Meldung der Schnittstelle. */
export class TeacherApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

const WORKSPACE_KEY = ['teacher', 'workspace'] as const;

async function request(path: string, init: RequestInit = {}, csrf?: string | null) {
  let response: Response;
  try {
    response = await fetch(`/api/v1/teacher${path}`, {
      ...init,
      credentials: 'same-origin',
      headers: {
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...(csrf ? { 'x-csrf-token': csrf } : {}),
      },
    });
  } catch {
    throw new TeacherApiError(
      'Der Lehrkräftebereich braucht eine Verbindung zum Server.',
      0,
      'network',
    );
  }
  if (response.ok) return response.status === 204 ? null : response.json();
  const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
  throw new TeacherApiError(
    body.message ??
      (response.status >= 500
        ? 'Der Server antwortet gerade nicht. In einem Moment noch einmal versuchen.'
        : 'Der Server hat die Anfrage nicht angenommen.'),
    response.status,
    body.error ?? 'unknown',
  );
}

/** Lädt den Bereich neu, etwa wenn eine Gruppe ein Bild eingereicht hat */
export function useRefreshWorkspace() {
  const client = useQueryClient();
  return useCallback(() => void client.invalidateQueries({ queryKey: WORKSPACE_KEY }), [client]);
}

export function useWorkspace() {
  return useQuery({
    queryKey: WORKSPACE_KEY,
    queryFn: async () => workspaceOverview.parse(await request('/workspace')),
    staleTime: 10_000,
  });
}

/** Ändernde Anfrage mit CSRF-Merkmal. Danach wird der Bereich neu geladen. */
function useTeacherMutation<Variables, Result = unknown>(
  run: (variables: Variables, csrf: string | null) => Promise<Result>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (variables: Variables) => {
      const current = client.getQueryData<WorkspaceOverview>(WORKSPACE_KEY);
      return run(variables, current?.session.csrfToken ?? null);
    },
    onSettled: () => client.invalidateQueries({ queryKey: WORKSPACE_KEY }),
  });
}

export function useSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => workspaceOverview.parse(await request('/sign-in', { method: 'POST' })),
    onSuccess: (overview) => client.setQueryData(WORKSPACE_KEY, overview),
  });
}

export function useSignOut() {
  return useTeacherMutation((_: void, csrf) => request('/sign-out', { method: 'POST' }, csrf));
}

export function useCreateClass() {
  return useTeacherMutation(
    (settings: ClassSettings, csrf) =>
      request('/classes', { method: 'POST', body: JSON.stringify(settings) }, csrf) as Promise<{
        id: string;
      }>,
  );
}

export function useUpdateClass() {
  return useTeacherMutation(({ id, settings }: { id: string; settings: ClassSettings }, csrf) =>
    request(`/classes/${id}`, { method: 'PUT', body: JSON.stringify(settings) }, csrf),
  );
}

export function useAddGroup() {
  return useTeacherMutation(
    ({ classId, body }: { classId: string; body: GroupNameRequest }, csrf) =>
      request(`/classes/${classId}/groups`, { method: 'POST', body: JSON.stringify(body) }, csrf),
  );
}

export function useRenameGroup() {
  return useTeacherMutation(({ id, body }: { id: string; body: GroupNameRequest }, csrf) =>
    request(`/groups/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, csrf),
  );
}

/** Löscht eine Gruppe (F8). Ihre Beobachtungen verschwinden sofort auch aus dem Zwischenspeicher. */
export function useDeleteGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => {
      const current = client.getQueryData<WorkspaceOverview>(WORKSPACE_KEY);
      return request(`/groups/${id}`, { method: 'DELETE' }, current?.session.csrfToken ?? null);
    },
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: ['teacher', 'observations', id] });
      void client.invalidateQueries({ queryKey: ['teacher', 'overview'] });
    },
    onSettled: () => client.invalidateQueries({ queryKey: WORKSPACE_KEY }),
  });
}

/** Quest abschließen: Geräte senden nichts mehr, die Löschfrist beginnt. */
export function useCompleteClass() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => {
      const current = client.getQueryData<WorkspaceOverview>(WORKSPACE_KEY);
      return request(
        `/classes/${id}/complete`,
        { method: 'POST' },
        current?.session.csrfToken ?? null,
      );
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['teacher', 'overview'] });
      return client.invalidateQueries({ queryKey: WORKSPACE_KEY });
    },
  });
}

export function useReleaseDevice() {
  return useTeacherMutation((id: string, csrf) =>
    request(`/groups/${id}/device-release`, { method: 'POST' }, csrf),
  );
}

export function useDecide() {
  return useTeacherMutation(({ ids, decision }: { ids: string[]; decision: Decision }, csrf) =>
    request(
      '/contributions/decisions',
      { method: 'POST', body: JSON.stringify({ ids, decision }) },
      csrf,
    ),
  );
}

/** Laufende Übersicht. Mit `enabled: false` bleibt der letzte Stand stehen. */
export function useClassOverview(classId: string, enabled = true) {
  return useQuery({
    queryKey: ['teacher', 'overview', classId],
    queryFn: async () => classOverview.parse(await request(`/classes/${classId}/overview`)),
    enabled,
  });
}

export function useObservations(groupId: string) {
  return useQuery({
    queryKey: ['teacher', 'observations', groupId],
    queryFn: async () => groupObservations.parse(await request(`/groups/${groupId}/observations`)),
  });
}

export function useAssess(groupId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, level }: { taskId: string; level: CompetenceLevel | null }) => {
      const current = client.getQueryData<WorkspaceOverview>(WORKSPACE_KEY);
      return request(
        `/groups/${groupId}/assessments`,
        { method: 'PUT', body: JSON.stringify({ taskId, level }) },
        current?.session.csrfToken ?? null,
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['teacher', 'observations', groupId] }),
  });
}

const WORKSHOP_KEY = ['teacher', 'workshop'] as const;

/** Auswertung des Werkstatt-Modus im aktuellen Bereich */
export function useWorkshop() {
  return useQuery({
    queryKey: WORKSHOP_KEY,
    queryFn: async () => workshopOverview.parse(await request('/workshop')),
  });
}

/** Speichert die gemeinsame Entscheidung zu einer Aufgabe */
export function useSaveDecision() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (decision: WorkshopDecision) => {
      const current = client.getQueryData<WorkspaceOverview>(WORKSPACE_KEY);
      return request(
        '/workshop/decisions',
        { method: 'PUT', body: JSON.stringify(decision) },
        current?.session.csrfToken ?? null,
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: WORKSHOP_KEY }),
  });
}

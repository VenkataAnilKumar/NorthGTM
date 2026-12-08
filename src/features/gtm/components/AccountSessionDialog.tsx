// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { setWorkspaceSendRecovery } from '@/components/Workspace/sendRecovery';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useDefaultTeam } from '@/hooks/useDefaultTeam';
import { useModelConfigCheck } from '@/hooks/useModelConfigCheck';
import { useNewSessionModelQuota } from '@/hooks/useNewSessionModelQuota';
import { useSpaceSwitch } from '@/hooks/useSpaceSwitch';
import { DEFAULT_NEW_SESSION_MODE } from '@/lib/agentRolePresets';
import { startSessionInSpace } from '@/lib/startSessionInSpace';
import { runAfterWorkspaceConfigurationSave } from '@/lib/workspaceConfigurationNavigationGuard';
import {
  canCreateProjectInSpace,
  getActiveSpaceTriggerLabel,
} from '@/service/orchestration/spaceLabel';
import {
  parseSpaceModelChoice,
  SPACE_MODEL_METADATA_KEY,
} from '@/service/orchestration/spaceModelChoice';
import { useAuthStore } from '@/store/authStore';
import { usePageTabStore, WorkspaceTab } from '@/store/pageTabStore';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import type { SessionLink } from '@/store/sessionLinkStore';
import { openSettings } from '@/store/settingsStore';
import { useSpaceStore } from '@/store/spaceStore';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  linkSessionToAccount,
  unlinkSession,
  useShowSession,
} from '../accountSessions';
import { gtmErrorMessage } from '../api';
import { accountSessionMessage } from '../sessionContext';
import type { ResearchBrief } from '../types';
import { useFormatTime } from './Evidence';

interface AccountSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  domain: string;
  /** The account's newest research brief, added to the first message. */
  brief: { brief: ResearchBrief; createdAt: string } | null;
  /** Where focus goes when the dialog closes without opening a Session. */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * Starts an open-ended Session about one account: the request becomes its
 * first message, with the account's research brief as context, and the
 * Session is linked to the account before its first task starts, so its
 * page can reopen it and the Brain runs it in Ask me first, holding every
 * message to another person for approval. The Session runs as a team with
 * the Researcher and Writer.
 */
export default function AccountSessionDialog({
  open,
  onOpenChange,
  domain,
  brief,
  onCloseAutoFocus,
}: AccountSessionDialogProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const formId = useId();
  const spaceLabelId = useId();
  const blockedReasonId = useId();
  const { switchToSpace } = useSpaceSwitch();
  const showSession = useShowSession();
  const activeSpaceId = useSpaceStore((state) => state.activeSpaceId);
  const allSpaces = useSpaceStore((state) => state.spaces);
  const spaces = useMemo(
    () =>
      Object.values(allSpaces)
        .filter(
          (space) => space.status === 'active' && canCreateProjectInSpace(space)
        )
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [allSpaces]
  );
  const [spaceId, setSpaceId] = useState<string>('');
  const [request, setRequest] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useDefaultTeam();

  // Each time the dialog opens, start in the active Space when it can hold
  // a new Session, else the most recently updated one.
  useEffect(() => {
    if (!open) return;
    setSpaceId((current) => {
      if (current && spaces.some((space) => space.id === current)) {
        return current;
      }
      return (
        spaces.find((space) => space.id === activeSpaceId)?.id ??
        spaces[0]?.id ??
        ''
      );
    });
  }, [open, spaces, activeSpaceId]);

  // The same model and usage checks as New session, for the chosen Space.
  const { token, user_id, modelType } = useAuthStore();
  const space = spaces.find((candidate) => candidate.id === spaceId);
  const { hasModel } = useModelConfigCheck();
  const canResolveSpaceModelAtLaunch = Boolean(
    token && space && (!space.userId || space.userId === String(user_id))
  );
  const canStartWithModel = hasModel || canResolveSpaceModelAtLaunch;
  const spaceModelType = parseSpaceModelChoice(
    space?.metadata?.[SPACE_MODEL_METADATA_KEY]
  )?.modelType;
  const modelQuota = useNewSessionModelQuota(
    open && canResolveSpaceModelAtLaunch ? spaceId : null,
    spaceModelType ?? modelType
  );

  const blockedReason = !space
    ? t('layout.gtm-session-no-space')
    : !canStartWithModel
      ? t('layout.please-select-model-first')
      : modelQuota.blocked
        ? (modelQuota.error?.message ?? null)
        : null;
  const valid = request.trim() !== '' && Boolean(space);

  const handleOpenChange = (next: boolean) => {
    if (submitting) return;
    if (!next) setError(null);
    onOpenChange(next);
  };

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!valid || submitting || !space) return;
    if (!canStartWithModel) {
      openSettings('models');
      return;
    }
    if (modelQuota.blocked) return;
    const targetSpaceId = space.id;
    const message = accountSessionMessage({
      request,
      domain,
      brief: brief?.brief ?? null,
      briefTime: brief ? formatTime(brief.createdAt) : undefined,
      t,
    });
    setSubmitting(true);
    setError(null);
    let opened = false;
    let linking: Promise<SessionLink | null> = Promise.resolve(null);
    void runAfterWorkspaceConfigurationSave(async () => {
      // The Space and Session that were active before this dialog switched
      // Space, so a Session that never opens doesn't leave the app moved.
      let switchedFrom: { spaceId: string; projectId: string | null } | null =
        null;
      try {
        await modelQuota.beforeCreate();
        const fromSpaceId = useSpaceStore.getState().activeSpaceId;
        if (fromSpaceId !== targetSpaceId) {
          const fromProjectId =
            useProjectRuntimeStore.getState().activeProjectId;
          const switched = await switchToSpace(targetSpaceId, {
            project: null,
            tab: null,
            hydrate: false,
          });
          if (!switched) return;
          if (fromSpaceId) {
            switchedFrom = { spaceId: fromSpaceId, projectId: fromProjectId };
          }
        }
        await startSessionInSpace({
          spaceId: targetSpaceId,
          message,
          files: [],
          sessionMode: DEFAULT_NEW_SESSION_MODE,
          onOpened: (projectId) => {
            opened = true;
            const linkedSpaceId =
              useSpaceStore.getState().projectIdIndex[projectId] ??
              targetSpaceId;
            // The link makes this an account Session: the Brain runs it in
            // Ask me first and holds every message to a person for approval.
            linking = linkSessionToAccount(
              linkedSpaceId,
              projectId,
              domain
            ).catch((caught: unknown) => {
              console.error('[gtm] Session link not saved:', caught);
              toast.warning(
                t('layout.gtm-session-link-failed', {
                  domain,
                  message: gtmErrorMessage(caught),
                }),
                { closeButton: true }
              );
              return null;
            });
            setRequest('');
            setSubmitting(false);
            onOpenChange(false);
            showSession(linkedSpaceId);
          },
          // The first task starts only once the Session is linked, so no
          // tool runs before the Brain knows it is an account Session.
          beforeStart: async () => {
            if (!(await linking)) {
              // The toast above says why; the message waits in the Session.
              throw new Error('Session link not saved');
            }
          },
          onRejected: () => {
            // The Session never existed, so neither does its link.
            void linking.then((link) =>
              link
                ? unlinkSession(link).catch((caught: unknown) =>
                    console.error('[gtm] Session link not removed:', caught)
                  )
                : undefined
            );
            // The server refused the Session: the message waits in New
            // session, as it does for the Space composer.
            setWorkspaceSendRecovery({
              spaceId: targetSpaceId,
              tab: WorkspaceTab.NewProject,
              message,
              files: [],
            });
            usePageTabStore
              .getState()
              .setActiveWorkspaceTab(WorkspaceTab.NewProject);
          },
        });
      } catch (caught) {
        console.error('[gtm] Failed to start the account Session:', caught);
        // After the Session opened, it shows its own error and keeps the
        // message in its composer.
        if (!opened) {
          // Go back to where the user was, unless something else has moved
          // the app since.
          if (
            switchedFrom &&
            useSpaceStore.getState().activeSpaceId === targetSpaceId
          ) {
            await switchToSpace(switchedFrom.spaceId, {
              project: switchedFrom.projectId,
              tab: null,
            });
          }
          setError(
            t('layout.gtm-session-start-failed', {
              message:
                caught instanceof Error && caught.message
                  ? caught.message
                  : t('layout.failed-to-start-task'),
            })
          );
        }
      } finally {
        if (!opened) setSubmitting(false);
      }
    }).then((ran) => {
      if (!ran) setSubmitting(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="md"
        overlayVariant="dimmed"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader
          title={t('layout.gtm-session-new-for-account', { domain })}
          subtitle={
            brief
              ? t('layout.gtm-session-dialog-description')
              : t('layout.gtm-session-dialog-description-no-brief')
          }
        />
        <DialogContentSection>
          <form
            id={formId}
            onSubmit={handleSubmit}
            className="flex flex-col gap-ds-16"
          >
            <Textarea
              variant="outlined"
              title={t('layout.gtm-session-request')}
              aria-label={t('layout.gtm-session-request')}
              required
              value={request}
              onChange={(event) => setRequest(event.target.value)}
              placeholder={t('layout.gtm-session-request-placeholder')}
              onKeyDown={(event) => {
                // Cmd/Ctrl+Enter starts the Session, as in the composer.
                if (
                  event.key === 'Enter' &&
                  (event.metaKey || event.ctrlKey) &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  handleSubmit();
                }
              }}
            />
            <div className="flex flex-col gap-ds-4">
              <span
                id={spaceLabelId}
                className="text-ds-text-meta font-bold text-ds-ink-default-default"
              >
                {t('layout.gtm-session-space')}
              </span>
              <Select
                value={spaceId}
                onValueChange={setSpaceId}
                disabled={submitting || spaces.length === 0}
              >
                <SelectTrigger
                  variant="secondary"
                  aria-labelledby={spaceLabelId}
                >
                  <SelectValue placeholder={t('layout.spaces-select-space')} />
                </SelectTrigger>
                <SelectContent fitTrigger>
                  <SelectGroup>
                    {spaces.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {getActiveSpaceTriggerLabel(option.name, t)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {blockedReason ? (
              <Alert tone="information" role="note" id={blockedReasonId}>
                <AlertDescription>{blockedReason}</AlertDescription>
              </Alert>
            ) : null}
            {error ? (
              <Alert tone="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </form>
        </DialogContentSection>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={submitting}
          >
            {t('layout.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            disabled={!valid || submitting || modelQuota.blocked}
            // Why Start may not work is read with the button.
            aria-describedby={blockedReason ? blockedReasonId : undefined}
          >
            {submitting
              ? t('layout.gtm-session-starting')
              : t('layout.gtm-session-start')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

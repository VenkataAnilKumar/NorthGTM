// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { registerWorkspaceConfigurationNavigationGuard } from '@/lib/workspaceConfigurationNavigationGuard';
import { isLegacySpace } from '@/service/orchestration/spaceLabel';
import { useSpaceStore } from '@/store/spaceStore';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { useDeletionLog } from '../deletionLog';
import {
  prefillSpaceDefaults,
  useGtmSpaceDefaultsStore,
} from '../spaceDefaults';
import {
  fromForm,
  isValidUnsubscribeLine,
  isValidWordLimit,
  sameSettings,
  toForm,
  useSpaceGtmSettings,
  type SpaceSettingsForm,
} from '../spaceSettings';
import type { Seniority, SpaceSettingsSaved } from '../types';
import { useReturnFocus } from '../useReturnFocus';
import GtmDeletionLog from './GtmDeletionLog';
import GtmHubSpotSettings from './GtmHubSpotSettings';
import GtmMailboxSettings from './GtmMailboxSettings';
import GtmRetentionSettings from './GtmRetentionSettings';
import GtmSuppressionList from './GtmSuppressionList';

const SENIORITIES: Seniority[] = [
  'individual',
  'manager',
  'director',
  'vp',
  'c_level',
];

/** Delete old records and the log it adds to (D-6, D-7). */
function DeletionSections({
  spaceId,
  readOnly,
  headingLevel,
}: {
  spaceId: string;
  readOnly: boolean;
  headingLevel: 'h2' | 'h4';
}) {
  const log = useDeletionLog(spaceId);
  return (
    <>
      <GtmRetentionSettings
        spaceId={spaceId}
        readOnly={readOnly}
        headingLevel={headingLevel}
        onDeleted={() => void log.refresh()}
      />
      <GtmDeletionLog log={log} headingLevel={headingLevel} inSpace />
    </>
  );
}

interface GtmSpaceSettingsProps {
  spaceId: string;
  /**
   * `basics` shows who to write to and the offer only, for GTM setup; brand
   * voice and send policy keep their saved values (the defaults at first).
   */
  variant?: 'full' | 'basics';
  /** Heading level of each group: 2 on the Space page, deeper when nested. */
  groupHeadingLevel?: 'h2' | 'h4';
  /** Called after a save succeeds. */
  onSaved?: (saved: SpaceSettingsSaved) => void;
}

/**
 * The GTM tab of a Space: who the Space writes to, its offer, brand voice and
 * the send policy every draft in it is checked against.
 */
export default function GtmSpaceSettings({
  spaceId,
  variant = 'full',
  groupHeadingLevel = 'h2',
  onSaved,
}: GtmSpaceSettingsProps) {
  const basics = variant === 'basics';
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const space = useSpaceStore((state) => state.spaces[spaceId] ?? null);
  const readOnly =
    !space || isLegacySpace(space) || space.status === 'archived';
  const settings = useSpaceGtmSettings(spaceId);
  const [baseline, setBaseline] = useState<SpaceSettingsForm | null>(null);
  const [form, setForm] = useState<SpaceSettingsForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  // The GTM defaults from Settings > General filled an unsaved Space.
  const [prefilled, setPrefilled] = useState(false);
  const [leaving, setLeaving] = useState<((leave: boolean) => void) | null>(
    null
  );
  const ids = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // A newly loaded or saved revision becomes the starting point.
  const revision = settings.data
    ? `${settings.data.space_id}:${settings.data.revision}`
    : null;
  useEffect(() => {
    if (!settings.data) return;
    const loaded = toForm(settings.data);
    // A Space never saved takes the GTM defaults as unsaved edits: the
    // person still reviews and saves them.
    const start = readOnly
      ? loaded
      : prefillSpaceDefaults(
          loaded,
          settings.data.revision,
          useGtmSpaceDefaultsStore.getState()
        );
    setBaseline(loaded);
    setForm(start);
    setPrefilled(start !== loaded);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision names the data
  }, [revision]);

  const dirty = Boolean(form && baseline && !sameSettings(form, baseline));
  const wordLimitValid = form ? isValidWordLimit(form.wordLimit) : true;
  const unsubscribeValid = form
    ? isValidUnsubscribeLine(form.unsubscribeLine)
    : true;
  const formValid = wordLimitValid && unsubscribeValid;

  // Leaving the tab with unsaved changes asks first (Home routes every tab
  // change through this guard).
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const pendingLeave = useRef<((leave: boolean) => void) | null>(null);
  useEffect(() => {
    const unregister = registerWorkspaceConfigurationNavigationGuard({
      hasPendingChanges: () => dirtyRef.current,
      flushSave: () =>
        new Promise<boolean>((resolve) => {
          pendingLeave.current = resolve;
          setLeaving(() => resolve);
        }),
    });
    return () => {
      unregister();
      // Unmounted while asking: settle the question so later navigation
      // isn't left waiting on it.
      pendingLeave.current?.(false);
      pendingLeave.current = null;
    };
  }, []);
  const answerLeave = (leave: boolean) => {
    leaving?.(leave);
    pendingLeave.current = null;
    setLeaving(null);
  };

  const set = <K extends keyof SpaceSettingsForm>(
    key: K,
    value: SpaceSettingsForm[K]
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setStatus('');
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!form || !dirty || !formValid || saving || readOnly) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await settings.save(fromForm(form));
      setStatus(t('layout.gtm-space-saved', { rechecked: saved.rechecked }));
      setPrefilled(false);
      onSaved?.(saved);
      // Save is now disabled; keep focus on the result instead of losing it.
      statusRef.current?.focus();
    } catch (caught) {
      // The edits stay in the form so nothing typed is lost.
      setSaveError(
        t('layout.gtm-space-save-error', { message: gtmErrorMessage(caught) })
      );
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setForm(baseline);
    setPrefilled(false);
    setSaveError(null);
    setStatus('');
    // Discard is now disabled; return focus to the first field.
    formRef.current
      ?.querySelector<HTMLElement>('input:not(:disabled), textarea')
      ?.focus();
  };

  if (settings.loading && !form) {
    return (
      <div
        role="status"
        aria-label={t('layout.gtm-space-loading')}
        className="flex flex-col gap-ds-stack-related"
      >
        <Skeleton className="h-ds-control-xl w-full" />
        <Skeleton className="h-ds-control-xl w-full" />
        <Skeleton className="h-ds-control-xl w-full" />
      </div>
    );
  }

  if (settings.error && !form) {
    return (
      <Alert tone="error">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-space-load-error', {
              message: settings.error.message,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void settings.reload()}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (!form) return null;

  const wordLimitNoteId = `${ids}-word-limit-note`;
  const bannedNoteId = `${ids}-banned-note`;
  const handNoteId = `${ids}-hand-note`;
  const unsubscribeNoteId = `${ids}-unsubscribe-note`;
  const exampleNoteId = `${ids}-example-note`;
  const handTriggerId = `${ids}-hand`;

  // The mailbox, suppression list and HubSpot connection have their own
  // actions, so they sit after the form; GTM setup (basics) and the web build
  // leave them out.
  const mailSections =
    basics || !isDesktop() ? null : (
      <>
        <GtmMailboxSettings
          spaceId={spaceId}
          readOnly={readOnly}
          headingLevel={groupHeadingLevel}
        />
        <GtmSuppressionList
          spaceId={spaceId}
          readOnly={readOnly}
          headingLevel={groupHeadingLevel}
        />
        <GtmHubSpotSettings
          spaceId={spaceId}
          readOnly={readOnly}
          headingLevel={groupHeadingLevel}
        />
        <DeletionSections
          spaceId={spaceId}
          readOnly={readOnly}
          headingLevel={groupHeadingLevel}
        />
      </>
    );

  return (
    <div className="flex flex-col gap-ds-stack-section">
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        aria-label={t('layout.gtm-space-tab')}
        className="flex flex-col gap-ds-stack-section"
      >
        {basics ? (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-space-basics-description')}
          </DsText>
        ) : settings.data?.revision === 0 && !readOnly ? (
          // Never saved: say what to do first.
          <div className="flex flex-col gap-ds-4">
            <DsText as="h2" role="title" weight="semibold" className="m-0">
              {t('layout.gtm-space-empty-title')}
            </DsText>
            <DsText role="base" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-space-empty-body')}
            </DsText>
          </div>
        ) : (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-space-description')}
          </DsText>
        )}

        {prefilled && dirty ? (
          <Alert tone="information" role="note">
            <AlertDescription>
              {t('layout.gtm-space-defaults-prefilled')}
            </AlertDescription>
          </Alert>
        ) : null}

        {readOnly ? (
          <Alert tone="information" role="note">
            <AlertDescription>
              {t('layout.gtm-space-read-only')}
            </AlertDescription>
          </Alert>
        ) : null}

        <Group
          id={`${ids}-icp`}
          level={groupHeadingLevel}
          title={t('layout.gtm-space-icp')}
        >
          <Input
            title={t('layout.gtm-space-persona')}
            aria-label={t('layout.gtm-space-persona')}
            value={form.persona}
            maxLength={200}
            disabled={readOnly}
            placeholder={t('layout.gtm-space-persona-placeholder')}
            onChange={(event) => set('persona', event.target.value)}
          />
          <Textarea
            variant="outlined"
            title={t('layout.gtm-space-targets')}
            aria-label={t('layout.gtm-space-targets')}
            value={form.targetCompanies}
            maxLength={2000}
            disabled={readOnly}
            placeholder={t('layout.gtm-space-targets-placeholder')}
            onChange={(event) => set('targetCompanies', event.target.value)}
          />
          <Input
            title={t('layout.gtm-space-offer')}
            aria-label={t('layout.gtm-space-offer')}
            value={form.offer}
            maxLength={500}
            disabled={readOnly}
            placeholder={t('layout.gtm-space-offer-placeholder')}
            onChange={(event) => set('offer', event.target.value)}
          />
        </Group>

        {basics ? null : (
          <>
            <Group
              id={`${ids}-voice`}
              level={groupHeadingLevel}
              title={t('layout.gtm-space-brand-voice')}
            >
              <Textarea
                variant="outlined"
                title={t('layout.gtm-space-tone')}
                aria-label={t('layout.gtm-space-tone')}
                value={form.tone}
                maxLength={2000}
                disabled={readOnly}
                placeholder={t('layout.gtm-space-tone-placeholder')}
                onChange={(event) => set('tone', event.target.value)}
              />
              <div className="flex flex-col gap-ds-4">
                <Textarea
                  variant="outlined"
                  title={t('layout.gtm-space-example-email')}
                  aria-label={t('layout.gtm-space-example-email')}
                  aria-describedby={exampleNoteId}
                  value={form.exampleEmail}
                  maxLength={5000}
                  disabled={readOnly}
                  onChange={(event) => set('exampleEmail', event.target.value)}
                />
                <Note id={exampleNoteId}>
                  {t('layout.gtm-space-example-email-hint')}
                </Note>
              </div>
            </Group>

            <Group
              id={`${ids}-policy`}
              level={groupHeadingLevel}
              title={t('layout.gtm-space-send-policy')}
            >
              <div className="flex flex-col gap-ds-4">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={500}
                  step={1}
                  title={t('layout.gtm-space-word-limit')}
                  aria-label={t('layout.gtm-space-word-limit')}
                  aria-invalid={!wordLimitValid}
                  aria-describedby={wordLimitNoteId}
                  state={wordLimitValid ? 'default' : 'error'}
                  value={form.wordLimit}
                  disabled={readOnly}
                  onChange={(event) => set('wordLimit', event.target.value)}
                />
                <Note id={wordLimitNoteId} error={!wordLimitValid}>
                  {wordLimitValid
                    ? t('layout.gtm-space-word-limit-hint')
                    : t('layout.gtm-space-word-limit-invalid')}
                </Note>
              </div>
              <div className="flex flex-col gap-ds-4">
                <Textarea
                  variant="outlined"
                  title={t('layout.gtm-space-banned-phrases')}
                  aria-label={t('layout.gtm-space-banned-phrases')}
                  aria-describedby={bannedNoteId}
                  value={form.bannedPhrases}
                  disabled={readOnly}
                  placeholder={t('layout.gtm-space-banned-phrases-placeholder')}
                  onChange={(event) => set('bannedPhrases', event.target.value)}
                />
                <Note id={bannedNoteId}>
                  {t('layout.gtm-space-banned-phrases-hint')}
                </Note>
              </div>
              <div className="flex flex-col gap-ds-4">
                <Textarea
                  variant="outlined"
                  rows={2}
                  title={t('layout.gtm-space-unsubscribe-line')}
                  aria-label={t('layout.gtm-space-unsubscribe-line')}
                  aria-invalid={!unsubscribeValid}
                  aria-describedby={unsubscribeNoteId}
                  state={unsubscribeValid ? 'default' : 'error'}
                  value={form.unsubscribeLine}
                  disabled={readOnly}
                  placeholder={t(
                    'layout.gtm-space-unsubscribe-line-placeholder'
                  )}
                  onChange={(event) =>
                    set('unsubscribeLine', event.target.value)
                  }
                />
                <Note id={unsubscribeNoteId} error={!unsubscribeValid}>
                  {unsubscribeValid
                    ? t('layout.gtm-space-unsubscribe-line-hint')
                    : t('layout.gtm-space-unsubscribe-line-invalid')}
                </Note>
              </div>
              <div className="flex flex-col gap-ds-4">
                <Label
                  htmlFor={handTriggerId}
                  className="font-bold text-ds-ink-default-default"
                >
                  {t('layout.gtm-space-human-owned-from')}
                </Label>
                <Select
                  value={form.humanOwnedFrom}
                  disabled={readOnly}
                  onValueChange={(value) =>
                    set('humanOwnedFrom', value as Seniority)
                  }
                >
                  <SelectTrigger
                    id={handTriggerId}
                    aria-describedby={handNoteId}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {SENIORITIES.map((level) => (
                        <SelectItem key={level} value={level}>
                          {t(`layout.gtm-seniority-${level}`)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Note id={handNoteId}>
                  {t('layout.gtm-space-human-owned-from-hint')}
                </Note>
              </div>
              <Alert tone="information" role="note">
                <AlertDescription>
                  {t('layout.gtm-space-policy-note')}
                </AlertDescription>
              </Alert>
            </Group>
          </>
        )}

        {saveError ? (
          <Alert tone="error" role="alert">
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-ds-control-gap">
          {/* Announced politely: saved, or that there are unsaved changes.
            Focus lands here after a save disables the Save button. */}
          <div
            ref={statusRef}
            tabIndex={-1}
            aria-live="polite"
            className="mr-auto outline-none"
          >
            <DsText
              as="p"
              role="meta"
              className="m-0 text-ds-ink-muted-default"
            >
              {saving
                ? t('layout.gtm-space-saving')
                : dirty
                  ? t('layout.gtm-space-unsaved')
                  : status}
            </DsText>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={!dirty || saving || readOnly}
            onClick={discard}
          >
            {t('layout.gtm-space-discard')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={!dirty || !formValid || saving || readOnly}
          >
            {t('layout.gtm-space-save')}
          </Button>
        </div>

        <Dialog
          open={leaving !== null}
          onOpenChange={(open) => {
            if (!open) answerLeave(false);
          }}
        >
          <DialogContent size="sm" overlayVariant="dimmed" {...returnFocus}>
            <DialogHeader
              title={t('layout.gtm-space-leave-title')}
              subtitle={t('layout.gtm-space-leave-body')}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => answerLeave(false)}
              >
                {t('layout.gtm-space-leave-stay')}
              </Button>
              <Button
                type="button"
                variant="primary"
                tone="error"
                onClick={() => answerLeave(true)}
              >
                {t('layout.gtm-space-leave-discard')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </form>
      {mailSections}
    </div>
  );
}

function Group({
  id,
  level,
  title,
  children,
}: {
  id: string;
  level: 'h2' | 'h4';
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-ds-stack-related"
    >
      {/* The Space's name is the page's h1; each group is a section of it. */}
      <DsText as={level} id={id} role="title" weight="semibold" className="m-0">
        {title}
      </DsText>
      {children}
    </section>
  );
}

function Note({
  id,
  error = false,
  children,
}: {
  id: string;
  error?: boolean;
  children: ReactNode;
}) {
  return (
    <DsText
      as="p"
      id={id}
      role="meta"
      className={`m-0 ${formFieldNoteTextClassName(error ? 'error' : 'default')}`}
    >
      {children}
    </DsText>
  );
}

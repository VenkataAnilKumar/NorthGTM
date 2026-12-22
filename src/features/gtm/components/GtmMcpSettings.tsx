// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import SettingsSection from '@/components/Settings/SettingsSection';
import SettingsSectionPage from '@/components/Settings/SettingsSectionPage';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuthStore } from '@/store/authStore';
import { CircleCheck, Copy } from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { accountDomain } from '../accounts';
import { getRun, gtmErrorMessage } from '../api';
import { usePoll } from '../campaigns';
import { isAccountPlaybook } from '../hooks';
import {
  createMcpToken,
  getMcpSettings,
  MAX_DAILY_LIMIT,
  MAX_PORT,
  mcpAddress,
  MIN_DAILY_LIMIT,
  MIN_PORT,
  notifyMcpSettingsChanged,
  saveMcpSettings,
  saveMcpSpaces,
  useMcpCalls,
  type McpCallsState,
} from '../mcp';
import { useOpenInSpace } from '../openInSpace';
import { accountScopeDigest } from '../spaceSecrets';
import type { McpCall, McpSettings } from '../types';
import { useFormatTime } from './Evidence';
import { useGtmSpaces, useGtmSpacesLoaded } from './GtmSpaceSwitcher';

const COPIED_MS = 2000;
/** Settings are read again for the status and today's count. */
const SETTINGS_POLL_MS = 15000;
/** While the Brain opens the port, the status is read again sooner. */
const STARTING_POLL_MS = 1000;

function parseWhole(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const value = Number(text.trim());
  return value >= min && value <= max ? value : null;
}

type Saved = (settings: McpSettings) => void;
type CopyId = 'address' | 'token';

/** Copy with "Copied" for 2 seconds, as Review's export buttons do. */
function useCopy() {
  const [copied, setCopied] = useState<CopyId | null>(null);
  const [failed, setFailed] = useState<CopyId | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  const copy = async (id: CopyId, text: string) => {
    setFailed(null);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setFailed(id);
      return;
    }
    setCopied(id);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };
  return { copied, failed, copy };
}

type CopyState = ReturnType<typeof useCopy>;

function CopyButton({
  id,
  text,
  copying,
  describedBy,
}: {
  id: CopyId;
  text: string;
  copying: CopyState;
  describedBy: string;
}) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-describedby={describedBy}
      onClick={() => void copying.copy(id, text)}
    >
      <DsIcon icon={Copy} aria-hidden />
      {copying.copied === id ? t('layout.gtm-copied') : t('layout.gtm-copy')}
    </Button>
  );
}

function CopyFailed({ id, copying }: { id: CopyId; copying: CopyState }) {
  const { t } = useTranslation();
  return copying.failed === id ? (
    <Alert tone="error">
      <AlertDescription>{t('layout.gtm-copy-failed')}</AlertDescription>
    </Alert>
  ) : null;
}

function SaveError({ message }: { message: string | null }) {
  return message ? (
    <Alert tone="error">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : null;
}

/**
 * A whole number with Save, shown only while it differs from the saved
 * value (the port, the daily limit).
 */
function NumberSetting({
  label,
  saved,
  min,
  max,
  invalidText,
  onSave,
}: {
  label: string;
  saved: number;
  min: number;
  max: number;
  invalidText: string;
  onSave: (value: number) => Promise<string | null>;
}) {
  const { t } = useTranslation();
  const ids = useId();
  const inputId = `${ids}-input`;
  const noteId = `${ids}-note`;
  const [text, setText] = useState(String(saved));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setText(String(saved)), [saved]);
  const value = parseWhole(text, min, max);
  const invalid = value === null;

  const save = async () => {
    if (value === null || saving) return;
    setSaving(true);
    setError(await onSave(value));
    setSaving(false);
  };

  return (
    <div className="flex flex-col gap-ds-4">
      <Label
        htmlFor={inputId}
        className="font-bold text-ds-ink-default-default"
      >
        {label}
      </Label>
      <div className="flex max-w-xs items-center gap-ds-control-gap">
        <Input
          id={inputId}
          type="number"
          size="sm"
          min={min}
          max={max}
          step={1}
          disabled={saving}
          value={text}
          aria-invalid={invalid}
          aria-describedby={invalid ? noteId : undefined}
          state={invalid ? 'error' : 'default'}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          onEnter={() => void save()}
        />
        {text.trim() !== String(saved) ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={invalid || saving}
            onClick={() => void save()}
          >
            {saving ? t('layout.gtm-saving') : t('layout.save')}
          </Button>
        ) : null}
      </div>
      {invalid ? (
        <DsText
          as="p"
          id={noteId}
          role="meta"
          className={`m-0 ${formFieldNoteTextClassName('error')}`}
        >
          {invalidText}
        </DsText>
      ) : null}
      <SaveError message={error} />
    </div>
  );
}

/** Saves the switch, port and limit; null on success, else the message. */
function useSaveSettings(
  digest: string,
  settings: McpSettings,
  onSaved: Saved
) {
  const { t } = useTranslation();
  return async (
    change: Partial<Pick<McpSettings, 'enabled' | 'port' | 'daily_limit'>>
  ): Promise<string | null> => {
    try {
      onSaved(
        await saveMcpSettings(digest, {
          enabled: settings.enabled,
          port: settings.port,
          daily_limit: settings.daily_limit,
          ...change,
        })
      );
      return null;
    } catch (caught) {
      return t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) });
    }
  };
}

function ServerSection({
  digest,
  settings,
  onSaved,
  copying,
}: {
  digest: string;
  settings: McpSettings;
  onSaved: Saved;
  copying: CopyState;
}) {
  const { t } = useTranslation();
  const ids = useId();
  const switchId = `${ids}-switch`;
  const addressId = `${ids}-address`;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useSaveSettings(digest, settings, onSaved);
  const address = mcpAddress(settings.port);

  const toggle = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    const failed = await save({ enabled });
    setError(failed);
    setSaving(false);
    if (!failed) notifyMcpSettingsChanged();
  };

  let status;
  if (settings.status === 'running') {
    status = (
      <DsText
        as="p"
        role="meta"
        className="m-0 flex items-center gap-ds-4 text-ds-text-success-default-default"
      >
        <DsIcon icon={CircleCheck} recipe="main-compact" aria-hidden />
        {t('layout.gtm-mcp-running')}
      </DsText>
    );
  } else if (settings.status === 'port_in_use') {
    status = (
      <Alert tone="error">
        <AlertDescription>
          {t('layout.gtm-mcp-port-in-use', { port: settings.port })}
        </AlertDescription>
      </Alert>
    );
  } else {
    // Off while on: the server starts once the app's runtime arrives.
    status = (
      <DsText as="p" role="meta" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-mcp-starting')}
      </DsText>
    );
  }

  return (
    <SettingsSection
      title={t('layout.gtm-settings-mcp')}
      description={t('layout.gtm-mcp-description')}
      boxClassName="gap-ds-stack-related"
    >
      <div className="flex items-center gap-ds-control-gap">
        <Switch
          id={switchId}
          checked={settings.enabled}
          disabled={saving}
          onCheckedChange={(on) => void toggle(on)}
        />
        <Label htmlFor={switchId} className="text-ds-ink-default-default">
          {t('layout.gtm-mcp-turn-on')}
        </Label>
      </div>
      <SaveError message={error} />
      {settings.enabled ? (
        <>
          <div className="flex flex-col gap-ds-4">
            <DsText
              as="p"
              id={addressId}
              role="base"
              weight="semibold"
              className="m-0"
            >
              {t('layout.gtm-mcp-address')}
            </DsText>
            <div className="flex flex-wrap items-center gap-ds-control-gap">
              <DsText channel="code" role="base" className="wrap-anywhere">
                {address}
              </DsText>
              <CopyButton
                id="address"
                text={address}
                copying={copying}
                describedBy={addressId}
              />
            </div>
            <CopyFailed id="address" copying={copying} />
          </div>
          <NumberSetting
            label={t('layout.gtm-mcp-port')}
            saved={settings.port}
            min={MIN_PORT}
            max={MAX_PORT}
            invalidText={t('layout.gtm-mcp-port-invalid')}
            onSave={(port) => save({ port })}
          />
          <div className="flex flex-col gap-ds-4">
            <DsText as="p" role="base" weight="semibold" className="m-0">
              {t('layout.gtm-mcp-status')}
            </DsText>
            <div aria-live="polite">{status}</div>
          </div>
        </>
      ) : null}
    </SettingsSection>
  );
}

function TokenSection({
  digest,
  settings,
  onSaved,
  copying,
}: {
  digest: string;
  settings: McpSettings;
  onSaved: Saved;
  copying: CopyState;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const tokenId = `${useId()}-token`;
  // Shown until the person leaves the page; the Brain never returns it again.
  const [created, setCreated] = useState<string | null>(null);
  // Create token is gone once a token exists, so focus moves to its Copy;
  // after New token, the dialog returns focus to New token.
  const tokenRow = useRef<HTMLDivElement>(null);
  const focusCopy = useRef(false);
  useEffect(() => {
    if (created && focusCopy.current) {
      focusCopy.current = false;
      tokenRow.current?.querySelector('button')?.focus();
    }
  }, [created]);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const made = await createMcpToken(digest);
      focusCopy.current = !replacing;
      setCreated(made.token);
      onSaved({
        ...settings,
        token: { last4: made.last4, created_at: made.created_at },
      });
      setReplacing(false);
    } catch (caught) {
      setError(
        t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsSection
      title={t('layout.gtm-mcp-token')}
      description={t('layout.gtm-mcp-token-description')}
      boxClassName="gap-ds-stack-related"
    >
      {created ? (
        <Alert tone="information" role="note">
          <AlertDescription className="flex flex-col gap-ds-8">
            <div
              ref={tokenRow}
              className="flex flex-wrap items-center gap-ds-control-gap"
            >
              <DsText
                channel="code"
                role="base"
                id={tokenId}
                className="wrap-anywhere"
              >
                {created}
              </DsText>
              <CopyButton
                id="token"
                text={created}
                copying={copying}
                describedBy={tokenId}
              />
            </div>
            <span>{t('layout.gtm-mcp-token-once')}</span>
          </AlertDescription>
        </Alert>
      ) : null}
      <CopyFailed id="token" copying={copying} />
      {settings.token ? (
        <div className="flex flex-wrap items-center gap-ds-control-gap">
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-mcp-token-ending', {
              last4: settings.token.last4,
              time: formatTime(settings.token.created_at),
            })}
          </DsText>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setError(null);
              setReplacing(true);
            }}
          >
            {t('layout.gtm-mcp-new-token')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-ds-control-gap">
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-mcp-no-token')}
          </DsText>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => void create()}
          >
            {t('layout.gtm-mcp-create-token')}
          </Button>
        </div>
      )}
      {replacing ? null : <SaveError message={error} />}
      <ConfirmModal
        isOpen={replacing}
        onClose={() => {
          if (busy) return;
          setReplacing(false);
          setError(null);
        }}
        onConfirm={() => void create()}
        closeOnConfirm={false}
        title={t('layout.gtm-mcp-replace-title')}
        confirmText={t('layout.gtm-mcp-replace-confirm')}
        cancelText={t('layout.cancel')}
        confirmVariant="primary"
        confirmTone="error"
        confirmDisabled={busy}
        cancelDisabled={busy}
      >
        <div className="flex flex-col gap-ds-stack-related">
          <DsText
            as="p"
            role="body-large"
            className="m-0 text-ds-ink-muted-default"
          >
            {t('layout.gtm-mcp-replace-message')}
          </DsText>
          <SaveError message={error} />
        </div>
      </ConfirmModal>
    </SettingsSection>
  );
}

function SpacesSection({
  digest,
  settings,
}: {
  digest: string;
  settings: McpSettings;
}) {
  const { t } = useTranslation();
  const ids = useId();
  const spaces = useGtmSpaces();
  // Until they load, a save could drop ticks of Spaces not listed yet.
  const loaded = useGtmSpacesLoaded();
  const [ticked, setTicked] = useState(settings.space_ids);
  const tickedRef = useRef(ticked);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [error, setError] = useState<string | null>(null);

  const apply = (next: string[]) => {
    tickedRef.current = next;
    setTicked(next);
  };

  const tick = (spaceId: string, on: boolean) => {
    // Ticks of Spaces no longer active (archived) are dropped.
    const active = spaces.map((space) => space.id);
    setError(null);
    apply(
      on
        ? [...tickedRef.current, spaceId]
        : tickedRef.current.filter((id) => id !== spaceId)
    );
    // One save at a time, each with the ticks as they are when it goes.
    queue.current = queue.current.then(async () => {
      try {
        await saveMcpSpaces(
          digest,
          tickedRef.current.filter((id) => active.includes(id))
        );
      } catch (caught) {
        apply(
          on
            ? tickedRef.current.filter((id) => id !== spaceId)
            : [...tickedRef.current, spaceId]
        );
        setError(
          t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) })
        );
      }
    });
  };

  const none = loaded && !spaces.some((space) => ticked.includes(space.id));

  return (
    <SettingsSection
      title={t('layout.gtm-mcp-spaces')}
      description={t('layout.gtm-mcp-spaces-description')}
      boxClassName="gap-ds-stack-related"
    >
      {!loaded ? (
        <div role="status" aria-label={t('layout.gtm-mcp-loading')}>
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : spaces.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-ds-8 p-0">
          {spaces.map((space, index) => {
            const checkboxId = `${ids}-space-${index}`;
            return (
              <li key={space.id} className="flex items-center gap-ds-8">
                <Checkbox
                  id={checkboxId}
                  checked={ticked.includes(space.id)}
                  onCheckedChange={(checked) =>
                    tick(space.id, checked === true)
                  }
                />
                <Label
                  htmlFor={checkboxId}
                  className="min-w-0 text-ds-text-base wrap-anywhere text-ds-ink-default-default"
                >
                  {space.name.trim() || t('layout.spaces-untitled')}
                </Label>
              </li>
            );
          })}
        </ul>
      ) : null}
      {none ? (
        <DsText as="p" role="meta" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-mcp-no-space-ticked')}
        </DsText>
      ) : null}
      <SaveError message={error} />
    </SettingsSection>
  );
}

function LimitSection({
  digest,
  settings,
  onSaved,
}: {
  digest: string;
  settings: McpSettings;
  onSaved: Saved;
}) {
  const { t } = useTranslation();
  const save = useSaveSettings(digest, settings, onSaved);
  return (
    <SettingsSection
      title={t('layout.gtm-mcp-limit')}
      description={t('layout.gtm-mcp-limit-description')}
      boxClassName="gap-ds-stack-related"
    >
      <NumberSetting
        label={t('layout.gtm-mcp-runs-per-day')}
        saved={settings.daily_limit}
        min={MIN_DAILY_LIMIT}
        max={MAX_DAILY_LIMIT}
        invalidText={t('layout.gtm-mcp-limit-invalid')}
        onSave={(limit) => save({ daily_limit: limit })}
      />
      <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-mcp-used', {
          used: settings.used_today,
          limit: settings.daily_limit,
        })}
      </DsText>
    </SettingsSection>
  );
}

function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Alert tone="error">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
        <span>{message}</span>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t('layout.gtm-retry')}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

/** A tool name that can wrap after each underscore, never mid-word. */
function breakAfterUnderscores(name: string) {
  return name.split('_').map((part, index, parts) => (
    <Fragment key={index}>
      {part}
      {index < parts.length - 1 ? (
        <>
          _<wbr />
        </>
      ) : null}
    </Fragment>
  ));
}

function CallsSection({ log }: { log: McpCallsState }) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const openInSpace = useOpenInSpace();
  const spaces = useGtmSpaces();
  const [openError, setOpenError] = useState<string | null>(null);

  const spaceName = (spaceId: string | null): string => {
    const space = spaces.find((item) => item.id === spaceId);
    return space ? space.name.trim() || t('layout.spaces-untitled') : '—';
  };

  // The log keeps ids only; the run or campaign run says where it opens.
  const openRun = async (call: McpCall) => {
    setOpenError(null);
    try {
      if (call.run_id) {
        const run = await getRun(call.run_id);
        const search: Record<string, string> = isAccountPlaybook(
          run.playbook_id
        )
          ? { view: 'accounts', account: accountDomain(run) }
          : { view: 'playbooks', playbook: run.playbook_id, run: run.id };
        openInSpace(
          run.space_id,
          `/gtm?${new URLSearchParams(search).toString()}`
        );
      } else if (call.campaign_id) {
        openInSpace(
          call.space_id,
          `/gtm?${new URLSearchParams({
            view: 'campaigns',
            campaign: call.campaign_id,
          }).toString()}`
        );
      }
    } catch (caught) {
      setOpenError(
        t('layout.gtm-mcp-open-failed', { message: gtmErrorMessage(caught) })
      );
    }
  };

  const result = (call: McpCall) => {
    if (call.result === 'refused') {
      return t('layout.gtm-mcp-result-refused', { reason: call.reason ?? '' });
    }
    if (call.result === 'failed') {
      return t('layout.gtm-mcp-result-failed', { reason: call.reason ?? '' });
    }
    if (!call.run_id && !call.campaign_run_id) {
      return t('layout.gtm-mcp-result-ok');
    }
    return (
      <span className="flex flex-wrap items-center gap-ds-8">
        <span>{t('layout.gtm-mcp-result-started')}</span>
        <Button
          type="button"
          variant="text"
          size="sm"
          onClick={() => void openRun(call)}
        >
          {t('layout.gtm-notify-open-run')}
        </Button>
      </span>
    );
  };

  const { calls, moreCount, loading, error } = log;
  let body;
  if (error && calls.length === 0) {
    body = (
      <LoadError
        message={t('layout.gtm-mcp-calls-load-error', { message: error })}
        onRetry={() => void log.retry()}
      />
    );
  } else if (loading && calls.length === 0) {
    body = (
      <div
        role="status"
        aria-label={t('layout.gtm-mcp-calls-loading')}
        className="flex flex-col gap-ds-8"
      >
        <Skeleton className="h-ds-control-md w-full" />
        <Skeleton className="h-ds-control-md w-full" />
        <Skeleton className="h-ds-control-md w-full" />
      </div>
    );
  } else if (calls.length === 0) {
    body = (
      <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-mcp-calls-empty')}
      </DsText>
    );
  } else {
    body = (
      <>
        <Table aria-label={t('layout.gtm-mcp-calls')}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('layout.gtm-deletions-col-when')}</TableHead>
              <TableHead>{t('layout.gtm-mcp-col-tool')}</TableHead>
              <TableHead>{t('layout.gtm-mcp-col-space')}</TableHead>
              <TableHead>{t('layout.gtm-mcp-col-result')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {calls.map((call) => (
              <TableRow key={call.id}>
                <TableCell>
                  <DsText role="meta">
                    <time dateTime={call.at}>{formatTime(call.at)}</time>
                  </DsText>
                </TableCell>
                <TableCell>
                  <DsText channel="code" role="small">
                    {breakAfterUnderscores(call.tool)}
                  </DsText>
                </TableCell>
                <TableCell className="break-words">
                  {spaceName(call.space_id)}
                </TableCell>
                <TableCell className="break-words">{result(call)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {openError ? (
          <Alert tone="error">
            <AlertDescription>{openError}</AlertDescription>
          </Alert>
        ) : null}
        {error ? (
          <LoadError
            message={t('layout.gtm-mcp-calls-load-error', { message: error })}
            onRetry={() => void log.retry()}
          />
        ) : moreCount > 0 ? (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void log.showMore()}
            >
              {t('layout.gtm-mcp-calls-show-more', { count: moreCount })}
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <SettingsSection
      title={t('layout.gtm-mcp-calls')}
      description={t('layout.gtm-mcp-calls-description')}
      boxClassName="gap-ds-stack-related"
    >
      {body}
    </SettingsSection>
  );
}

function Sections({
  digest,
  settings,
  onSaved,
}: {
  digest: string;
  settings: McpSettings;
  onSaved: Saved;
}) {
  const { t } = useTranslation();
  const copying = useCopy();
  const log = useMcpCalls(digest);
  return (
    <>
      <ServerSection
        digest={digest}
        settings={settings}
        onSaved={onSaved}
        copying={copying}
      />
      <TokenSection
        digest={digest}
        settings={settings}
        onSaved={onSaved}
        copying={copying}
      />
      <SpacesSection digest={digest} settings={settings} />
      <LimitSection digest={digest} settings={settings} onSaved={onSaved} />
      <CallsSection log={log} />
      <span role="status" aria-live="polite" className="sr-only">
        {copying.copied ? t('layout.gtm-copied') : ''}
      </span>
    </>
  );
}

/**
 * Settings > MCP server (X-1 to X-3, X-7, X-11): the switch, address and
 * port, the token, the Spaces agents can use, the daily limit and the call
 * log, all for the signed-in account (X-13). Desktop app only.
 */
export default function GtmMcpSettings() {
  const { t } = useTranslation();
  const account = useAuthStore((state) => state.user_id ?? state.email);
  const [digest, setDigest] = useState<string | null>(null);
  const [settings, setSettings] = useState<McpSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const scope = await accountScopeDigest();
      const read = await getMcpSettings(scope);
      setDigest(scope);
      setSettings(read);
    } catch (caught) {
      setLoadError(gtmErrorMessage(caught));
    }
  }, []);

  useEffect(() => {
    setDigest(null);
    setSettings(null);
    void load();
  }, [account, load]);

  const refresh = useCallback(async () => {
    if (!digest) return;
    try {
      setSettings(await getMcpSettings(digest));
    } catch {
      // The sections stay as last read; the call log shows the Brain's error.
    }
  }, [digest]);
  const starting =
    settings?.enabled === true &&
    settings.status !== 'running' &&
    settings.status !== 'port_in_use';
  usePoll(
    refresh,
    digest !== null,
    starting ? STARTING_POLL_MS : SETTINGS_POLL_MS
  );

  let body;
  if (settings && digest) {
    body = (
      <Sections digest={digest} settings={settings} onSaved={setSettings} />
    );
  } else if (loadError) {
    body = (
      <LoadError
        message={t('layout.gtm-mcp-load-error', { message: loadError })}
        onRetry={() => void load()}
      />
    );
  } else {
    body = (
      <div
        role="status"
        aria-label={t('layout.gtm-mcp-loading')}
        className="flex flex-col gap-ds-24"
      >
        {[0, 1, 2, 3, 4].map((section) => (
          <Skeleton key={section} className="h-ds-control-xl w-full" />
        ))}
      </div>
    );
  }

  return (
    <SettingsSectionPage className="gap-ds-24 py-ds-24">
      {body}
    </SettingsSectionPage>
  );
}

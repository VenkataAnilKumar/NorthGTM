// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import type { TFunction } from 'i18next';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { deleteHubSpot, gtmErrorMessage, saveHubSpot } from '../api';
import {
  connectErrorMessage,
  importEnding,
  useFollowImport,
  useHubSpot,
} from '../hubspot';
import {
  HUBSPOT_KEY,
  canStoreSecret,
  deleteSecret,
  storeSecret,
  type StoredSecret,
} from '../spaceSecrets';
import type { HubSpotImport } from '../types';
import { useFormatTime } from './Evidence';

const ignoreEnd = () => undefined;

/**
 * Space settings > HubSpot: the service key imports read with. The key goes
 * to the desktop secret store; the Brain gets only its reference (ADR 0008).
 */
export default function GtmHubSpotSettings({
  spaceId,
  readOnly,
  headingLevel,
}: {
  spaceId: string;
  readOnly: boolean;
  headingLevel: 'h2' | 'h4';
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const ids = useId();
  const headingId = `${ids}-heading`;
  const keyId = `${ids}-key`;
  const changeKey = useRef<HTMLButtonElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const hubspot = useHubSpot(spaceId);
  const [encryption, setEncryption] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [key, setKey] = useState('');
  const [keyMissing, setKeyMissing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    let live = true;
    void canStoreSecret().then((available) => {
      if (live) setEncryption(available);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const connection = hubspot.view?.connection ?? null;
  // A running import is read every 2 seconds, so its line moves and ends
  // with how the import ended (a removed connection cancels it).
  const viewImport = hubspot.view?.last_import ?? null;
  const followed = useFollowImport(ignoreEnd);
  const { setRecord } = followed;
  const followedId = followed.record?.id ?? null;
  useEffect(() => {
    if (viewImport?.state === 'running' && viewImport.id !== followedId) {
      setRecord(viewImport);
    }
  }, [viewImport, followedId, setRecord]);
  const lastImport =
    followed.record && followed.record.id === viewImport?.id
      ? followed.record
      : viewImport;

  const closeForm = () => {
    setEditing(false);
    setKey('');
    setKeyMissing(false);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (testing) return;
    if (!key.trim()) {
      setKeyMissing(true);
      document.getElementById(keyId)?.focus();
      return;
    }
    setTesting(true);
    setError(null);
    let stored: StoredSecret | null = null;
    try {
      stored = await storeSecret(HUBSPOT_KEY, spaceId, key.trim());
      const saved = await saveHubSpot(spaceId, stored);
      if (saved.replaced_secret_ref && connection) {
        await deleteSecret(
          HUBSPOT_KEY,
          spaceId,
          saved.replaced_secret_ref,
          connection.account_scope_digest
        );
      }
      hubspot.setView({
        connection: saved.connection,
        key_state: 'available',
        last_import: lastImport,
      });
      closeForm();
      setStatus(t('layout.gtm-hubspot-saved'));
      document.getElementById(headingId)?.focus();
    } catch (caught) {
      if (stored) {
        await deleteSecret(
          HUBSPOT_KEY,
          spaceId,
          stored.secret_ref,
          stored.account_scope_digest
        );
      }
      setError(connectErrorMessage(caught, t));
      setKey('');
    } finally {
      setTesting(false);
    }
  };

  const openRemove = () => {
    setConfirmRemove(true);
    // The confirmation says whether an import is cancelled; read it fresh.
    void hubspot.reload();
  };

  const remove = async () => {
    setConfirmRemove(false);
    setError(null);
    try {
      const removed = await deleteHubSpot(spaceId);
      if (removed.connection) {
        await deleteSecret(
          HUBSPOT_KEY,
          spaceId,
          removed.connection.secret_ref,
          removed.connection.account_scope_digest
        );
      }
      await hubspot.reload();
      setStatus(t('layout.gtm-hubspot-removed'));
      document.getElementById(headingId)?.focus();
    } catch (caught) {
      setError(
        t('layout.gtm-hubspot-remove-failed', {
          message: gtmErrorMessage(caught),
        })
      );
    }
  };

  const errorAlert = error ? (
    <Alert tone="error" role="alert" ref={errorRef} tabIndex={-1}>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  ) : null;

  let body: ReactNode;
  if ((hubspot.loading && !hubspot.view) || encryption === null) {
    body = (
      <Skeleton
        className="h-ds-control-xl w-full"
        aria-label={t('layout.gtm-space-loading')}
      />
    );
  } else if (hubspot.error && !hubspot.view) {
    body = (
      <Alert tone="error">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-hubspot-load-error', {
              message: hubspot.error.message,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void hubspot.reload()}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (editing) {
    const noteId = `${keyId}-note`;
    body = (
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-labelledby={headingId}
        className="flex flex-col gap-ds-stack-related"
      >
        <div className="flex flex-col gap-ds-4">
          <Label
            htmlFor={keyId}
            className="font-bold text-ds-ink-default-default"
          >
            {t('layout.gtm-hubspot-field-key')}
          </Label>
          <Input
            id={keyId}
            type="password"
            autoComplete="off"
            required
            aria-required
            aria-invalid={keyMissing}
            aria-describedby={noteId}
            state={keyMissing ? 'error' : 'default'}
            value={key}
            onChange={(event) => {
              setKey(event.target.value);
              setKeyMissing(false);
            }}
          />
          <DsText
            as="p"
            id={noteId}
            role="meta"
            className={`m-0 ${formFieldNoteTextClassName(keyMissing ? 'error' : 'default')}`}
          >
            {keyMissing
              ? t('layout.gtm-input-required', {
                  label: t('layout.gtm-hubspot-field-key'),
                })
              : t('layout.gtm-hubspot-key-hint')}
          </DsText>
        </div>
        {errorAlert}
        <div className="flex flex-wrap justify-end gap-ds-control-gap">
          <Button
            type="button"
            variant="ghost"
            disabled={testing}
            onClick={() => {
              closeForm();
              // Back to the connected state, or to the section otherwise.
              if (connection) {
                requestAnimationFrame(() => changeKey.current?.focus());
              } else {
                document.getElementById(headingId)?.focus();
              }
            }}
          >
            {t('layout.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={testing}>
            {testing
              ? t('layout.gtm-hubspot-testing')
              : t('layout.gtm-hubspot-test-and-save')}
          </Button>
        </div>
      </form>
    );
  } else if (connection) {
    const unreadable =
      hubspot.view?.key_state === 'missing' ||
      hubspot.view?.key_state === 'needs_rebind';
    body = (
      <>
        {unreadable ? (
          <Alert tone="warning">
            <AlertDescription>
              {t('layout.gtm-hubspot-key-unreadable')}
            </AlertDescription>
          </Alert>
        ) : (
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-hubspot-connected')}
          </DsText>
        )}
        {lastImport ? (
          <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
            {lastImportLine(lastImport, formatTime, t)}
          </DsText>
        ) : null}
        {errorAlert}
        {readOnly ? null : (
          <div className="flex flex-wrap gap-ds-control-gap">
            <Button
              ref={changeKey}
              type="button"
              variant="secondary"
              onClick={() => {
                setEditing(true);
                setStatus('');
              }}
            >
              {t('layout.gtm-hubspot-change-key')}
            </Button>
            {unreadable ? null : (
              <Button type="button" variant="outline" onClick={openRemove}>
                {t('layout.gtm-hubspot-remove')}
              </Button>
            )}
          </div>
        )}
      </>
    );
  } else {
    body = (
      <>
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-hubspot-description')}
        </DsText>
        {errorAlert}
        {!encryption ? (
          <Alert tone="warning">
            <AlertDescription>
              {t('layout.gtm-hubspot-no-encryption')}
            </AlertDescription>
          </Alert>
        ) : readOnly ? null : (
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditing(true);
                setStatus('');
              }}
            >
              {t('layout.gtm-hubspot-connect')}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-ds-stack-related"
    >
      <DsText
        as={headingLevel}
        id={headingId}
        tabIndex={-1}
        role="title"
        weight="semibold"
        className="m-0 outline-none"
      >
        {t('layout.gtm-hubspot')}
      </DsText>
      <div aria-live="polite" className="sr-only">
        {status}
      </div>
      {body}
      <ConfirmModal
        isOpen={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => void remove()}
        title={t('layout.gtm-hubspot-remove-title')}
        message={
          lastImport?.state === 'running'
            ? `${t('layout.gtm-hubspot-remove-body')} ${t('layout.gtm-hubspot-remove-body-running')}`
            : t('layout.gtm-hubspot-remove-body')
        }
        confirmText={t('layout.gtm-hubspot-remove-confirm')}
        cancelText={t('layout.cancel')}
        confirmTone="error"
      />
    </section>
  );
}

function lastImportLine(
  record: HubSpotImport,
  formatTime: (iso: string) => string,
  t: TFunction
): string {
  const time = formatTime(record.started_at);
  if (record.state === 'finished') {
    return t('layout.gtm-hubspot-last-import-finished', {
      time,
      added: record.added,
      count: record.contacts,
    });
  }
  const ending =
    record.state === 'running'
      ? t('layout.gtm-hubspot-reading', { count: record.companies_read })
      : importEnding(record, t);
  return `${t('layout.gtm-hubspot-last-import', { time })} ${ending ?? ''}`.trim();
}

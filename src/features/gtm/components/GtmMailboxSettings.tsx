// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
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
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  deleteMailbox,
  gtmErrorMessage,
  saveMailbox,
} from '../api';
import {
  forgetSaveSetup,
  isValidEmail,
  mailboxStepMessage,
  senderLabel,
  useMailbox,
} from '../mailbox';
import {
  MAILBOX_PASSWORD,
  canStoreSecret,
  deleteSecret,
  storeSecret,
  type StoredSecret,
} from '../spaceSecrets';
import type { MailboxRecord, MailboxSecurity } from '../types';

interface MailboxForm {
  host: string;
  port: string;
  security: MailboxSecurity;
  username: string;
  password: string;
  senderName: string;
  senderAddress: string;
  draftsFolder: string;
}

type FieldName = Exclude<keyof MailboxForm, 'security'>;

const FIELD_LABEL_KEYS: Record<FieldName, string> = {
  host: 'layout.gtm-mailbox-field-host',
  port: 'layout.gtm-mailbox-field-port',
  username: 'layout.gtm-mailbox-field-username',
  password: 'layout.gtm-mailbox-field-password',
  senderName: 'layout.gtm-mailbox-field-sender-name',
  senderAddress: 'layout.gtm-mailbox-field-sender-address',
  draftsFolder: 'layout.gtm-mailbox-field-drafts-folder',
};

const EMPTY_FORM: MailboxForm = {
  host: '',
  port: '993',
  security: 'tls',
  username: '',
  password: '',
  senderName: '',
  senderAddress: '',
  draftsFolder: '',
};

function formFrom(mailbox: MailboxRecord): MailboxForm {
  return {
    host: mailbox.host,
    port: String(mailbox.port),
    security: mailbox.security,
    username: mailbox.username,
    password: '',
    senderName: mailbox.sender_name,
    senderAddress: mailbox.sender_address,
    draftsFolder: mailbox.drafts_folder,
  };
}

function validPort(value: string): boolean {
  if (!/^\d+$/.test(value.trim())) return false;
  const port = Number(value.trim());
  return port >= 1 && port <= 65535;
}

/**
 * Space settings > Mailbox: the IMAP mailbox approved emails are saved to.
 * The password goes to the desktop secret store; the Brain gets only its
 * reference (ADR 0007).
 */
export default function GtmMailboxSettings({
  spaceId,
  readOnly,
  headingLevel,
}: {
  spaceId: string;
  readOnly: boolean;
  headingLevel: 'h2' | 'h4';
}) {
  const { t } = useTranslation();
  const ids = useId();
  const headingId = `${ids}-heading`;
  const formRef = useRef<HTMLFormElement>(null);
  const mailbox = useMailbox(spaceId);
  const [encryption, setEncryption] = useState<boolean | null>(null);
  const [form, setForm] = useState<MailboxForm | null>(null);
  const [fieldError, setFieldError] = useState<{
    field: FieldName;
    message: string;
  } | null>(null);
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
    if (!fieldError) return;
    formRef.current
      ?.querySelector<HTMLElement>(`[data-field="${fieldError.field}"]`)
      ?.focus();
  }, [fieldError]);

  const record = mailbox.view?.mailbox ?? null;
  const set = <K extends keyof MailboxForm>(key: K, value: MailboxForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (fieldError?.field === key) setFieldError(null);
  };

  const label = (field: FieldName): string => t(FIELD_LABEL_KEYS[field]);

  const invalidField = (
    values: MailboxForm
  ): { field: FieldName; message: string } | null => {
    const required: FieldName[] = ['host', 'port', 'username', 'password'];
    for (const field of required) {
      if (!values[field].trim()) {
        return {
          field,
          message: t('layout.gtm-input-required', { label: label(field) }),
        };
      }
    }
    if (!validPort(values.port)) {
      return {
        field: 'port',
        message: t('layout.gtm-input-required', { label: label('port') }),
      };
    }
    if (!isValidEmail(values.senderAddress.trim())) {
      return {
        field: 'senderAddress',
        message: t('layout.gtm-email-invalid'),
      };
    }
    if (!values.senderName.trim()) {
      return {
        field: 'senderName',
        message: t('layout.gtm-input-required', { label: label('senderName') }),
      };
    }
    return null;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || testing) return;
    const invalid = invalidField(form);
    if (invalid) {
      setFieldError(invalid);
      return;
    }
    setTesting(true);
    setError(null);
    let stored: StoredSecret | null = null;
    try {
      stored = await storeSecret(MAILBOX_PASSWORD, spaceId, form.password);
      const saved = await saveMailbox(spaceId, {
        host: form.host.trim(),
        port: Number(form.port.trim()),
        security: form.security,
        username: form.username.trim(),
        sender_name: form.senderName.trim(),
        sender_address: form.senderAddress.trim(),
        drafts_folder: form.draftsFolder.trim(),
        ...stored,
      });
      if (saved.replaced_secret_ref && record) {
        await deleteSecret(
          MAILBOX_PASSWORD,
          spaceId,
          saved.replaced_secret_ref,
          record.account_scope_digest
        );
      }
      forgetSaveSetup(spaceId);
      mailbox.setView({ mailbox: saved.mailbox, password_state: 'available' });
      setForm(null);
      setStatus(t('layout.gtm-mailbox-saved'));
      document.getElementById(headingId)?.focus();
    } catch (caught) {
      if (stored) {
        await deleteSecret(
          MAILBOX_PASSWORD,
          spaceId,
          stored.secret_ref,
          stored.account_scope_digest
        );
      }
      setError(
        caught instanceof GtmApiError && caught.code === 'mailbox_test'
          ? mailboxStepMessage(
              caught.step,
              caught.message,
              { host: form.host.trim(), port: Number(form.port.trim()) },
              t
            )
          : caught instanceof GtmApiError &&
              caught.code === 'password_unavailable'
            ? t('layout.gtm-mailbox-password-unreadable-save')
            : t('layout.gtm-mailbox-save-failed', {
                message: gtmErrorMessage(caught),
              })
      );
      // Every value stays except the password, which is typed again.
      setForm((prev) => (prev ? { ...prev, password: '' } : prev));
    } finally {
      setTesting(false);
    }
  };

  const remove = async () => {
    setConfirmRemove(false);
    setError(null);
    try {
      const removed = await deleteMailbox(spaceId);
      if (removed.mailbox) {
        await deleteSecret(
          MAILBOX_PASSWORD,
          spaceId,
          removed.mailbox.secret_ref,
          removed.mailbox.account_scope_digest
        );
      }
      forgetSaveSetup(spaceId);
      mailbox.setView({ mailbox: null, password_state: null });
      setStatus(t('layout.gtm-mailbox-removed'));
      document.getElementById(headingId)?.focus();
    } catch (caught) {
      setError(
        t('layout.gtm-mailbox-remove-failed', {
          message: gtmErrorMessage(caught),
        })
      );
    }
  };

  const errorAlert = error ? (
    <Alert tone="error" role="alert">
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  ) : null;

  let body: ReactNode;
  if ((mailbox.loading && !mailbox.view) || encryption === null) {
    body = (
      <Skeleton
        className="h-ds-control-xl w-full"
        aria-label={t('layout.gtm-space-loading')}
      />
    );
  } else if (mailbox.error && !mailbox.view) {
    body = (
      <Alert tone="error">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-mailbox-load-error', {
              message: mailbox.error.message,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void mailbox.reload()}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (form) {
    body = (
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        aria-labelledby={headingId}
        className="flex flex-col gap-ds-stack-related"
      >
        <Field
          id={`${ids}-host`}
          name="host"
          label={label('host')}
          required
          value={form.host}
          placeholder="imap.example.com"
          error={fieldError}
          onChange={(value) => set('host', value)}
        />
        <Field
          id={`${ids}-port`}
          name="port"
          label={label('port')}
          required
          inputMode="numeric"
          value={form.port}
          error={fieldError}
          onChange={(value) => set('port', value)}
        />
        <div className="flex flex-col gap-ds-4">
          <Label
            htmlFor={`${ids}-security`}
            className="font-bold text-ds-ink-default-default"
          >
            {t('layout.gtm-mailbox-field-security')}
          </Label>
          <Select
            value={form.security}
            onValueChange={(value) => {
              const security = value as MailboxSecurity;
              setForm((prev) =>
                prev
                  ? {
                      ...prev,
                      security,
                      port:
                        security === 'starttls' && prev.port.trim() === '993'
                          ? '143'
                          : prev.port,
                    }
                  : prev
              );
            }}
          >
            <SelectTrigger id={`${ids}-security`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="tls">TLS</SelectItem>
                <SelectItem value="starttls">STARTTLS</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <Field
          id={`${ids}-username`}
          name="username"
          label={label('username')}
          required
          value={form.username}
          error={fieldError}
          onChange={(value) => set('username', value)}
        />
        <Field
          id={`${ids}-password`}
          name="password"
          label={label('password')}
          required
          type="password"
          autoComplete="new-password"
          value={form.password}
          error={fieldError}
          onChange={(value) => set('password', value)}
        />
        <Field
          id={`${ids}-sender-name`}
          name="senderName"
          label={label('senderName')}
          required
          value={form.senderName}
          error={fieldError}
          onChange={(value) => set('senderName', value)}
        />
        <Field
          id={`${ids}-sender-address`}
          name="senderAddress"
          label={label('senderAddress')}
          required
          type="email"
          value={form.senderAddress}
          error={fieldError}
          onChange={(value) => set('senderAddress', value)}
        />
        <Field
          id={`${ids}-drafts-folder`}
          name="draftsFolder"
          label={label('draftsFolder')}
          hint={t('layout.gtm-mailbox-drafts-folder-hint')}
          value={form.draftsFolder}
          error={fieldError}
          onChange={(value) => set('draftsFolder', value)}
        />
        {errorAlert}
        <div className="flex flex-wrap justify-end gap-ds-control-gap">
          <Button
            type="button"
            variant="ghost"
            disabled={testing}
            onClick={() => {
              setForm(null);
              setError(null);
              setFieldError(null);
              document.getElementById(headingId)?.focus();
            }}
          >
            {t('layout.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={testing}>
            {testing
              ? t('layout.gtm-mailbox-testing')
              : t('layout.gtm-mailbox-test-and-save')}
          </Button>
        </div>
      </form>
    );
  } else if (record) {
    const unreadable =
      mailbox.view?.password_state === 'missing' ||
      mailbox.view?.password_state === 'needs_rebind';
    body = (
      <>
        {unreadable ? (
          <Alert tone="warning">
            <AlertDescription>
              {t('layout.gtm-mailbox-password-unreadable')}
            </AlertDescription>
          </Alert>
        ) : null}
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-ds-12 gap-y-ds-4">
          <Summary term={t('layout.gtm-mailbox-sender')}>
            {senderLabel(record)}
          </Summary>
          <Summary term={t('layout.gtm-mailbox-server')}>
            {t('layout.gtm-mailbox-server-value', {
              host: record.host,
              port: record.port,
              security: record.security === 'tls' ? 'TLS' : 'STARTTLS',
            })}
          </Summary>
          <Summary term={label('username')}>{record.username}</Summary>
          <Summary term={label('draftsFolder')}>
            {record.drafts_folder || t('layout.gtm-mailbox-drafts-folder-auto')}
          </Summary>
        </dl>
        {errorAlert}
        {readOnly ? null : (
          <div className="flex flex-wrap gap-ds-control-gap">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setForm(formFrom(record));
                setStatus('');
              }}
            >
              {t('layout.gtm-mailbox-change')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRemove(true)}
            >
              {t('layout.gtm-mailbox-remove')}
            </Button>
          </div>
        )}
      </>
    );
  } else {
    body = (
      <>
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-mailbox-description')}
        </DsText>
        {errorAlert}
        {!encryption ? (
          <Alert tone="warning">
            <AlertDescription>
              {t('layout.gtm-mailbox-no-encryption')}
            </AlertDescription>
          </Alert>
        ) : readOnly ? null : (
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setForm(EMPTY_FORM);
                setStatus('');
              }}
            >
              {t('layout.gtm-mailbox-set-up')}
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
        {t('layout.gtm-mailbox')}
      </DsText>
      <div aria-live="polite" className="sr-only">
        {status}
      </div>
      {body}
      <ConfirmModal
        isOpen={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => void remove()}
        title={t('layout.gtm-mailbox-remove-title')}
        message={t('layout.gtm-mailbox-remove-body')}
        confirmText={t('layout.gtm-mailbox-remove-confirm')}
        cancelText={t('layout.cancel')}
        confirmTone="error"
      />
    </section>
  );
}

function Summary({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <DsText as="dt" role="meta" className="m-0 text-ds-ink-muted-default">
        {term}
      </DsText>
      <DsText as="dd" role="base" className="m-0 break-all">
        {children}
      </DsText>
    </>
  );
}

function Field({
  id,
  name,
  label,
  value,
  onChange,
  error,
  hint,
  required = false,
  type = 'text',
  inputMode,
  placeholder,
  autoComplete = 'off',
}: {
  id: string;
  name: FieldName;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error: { field: FieldName; message: string } | null;
  hint?: string;
  required?: boolean;
  type?: 'text' | 'password' | 'email';
  inputMode?: 'numeric';
  placeholder?: string;
  autoComplete?: string;
}) {
  const message = error?.field === name ? error.message : null;
  const noteId = `${id}-note`;
  return (
    <div className="flex flex-col gap-ds-4">
      <Label htmlFor={id} className="font-bold text-ds-ink-default-default">
        {label}
      </Label>
      <Input
        id={id}
        data-field={name}
        type={type}
        inputMode={inputMode}
        value={value}
        required={required}
        aria-required={required}
        aria-invalid={Boolean(message)}
        aria-describedby={message || hint ? noteId : undefined}
        state={message ? 'error' : 'default'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {message || hint ? (
        <DsText
          as="p"
          id={noteId}
          role="meta"
          className={`m-0 ${formFieldNoteTextClassName(message ? 'error' : 'default')}`}
        >
          {message ?? hint}
        </DsText>
      ) : null}
    </div>
  );
}

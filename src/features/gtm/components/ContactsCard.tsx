// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  deleteContacts,
  getHubSpot,
  gtmErrorMessage,
} from '../api';
import type { StoredContact } from '../types';
import { useFormatTime } from './Evidence';

/** Rows shown before Show all. */
const FIRST_ROWS = 10;

/**
 * The HubSpot contacts stored for one account, with a way to delete them
 * from NorthGTM (H-16). Shows nothing but its announcement when there are
 * none, so "Contacts deleted." is still read out once the card is gone.
 */
export default function ContactsCard({
  spaceId,
  domain,
  contacts,
  onDeleted,
}: {
  spaceId: string;
  domain: string;
  contacts: StoredContact[];
  /** The contacts are gone; the page moves focus to its heading. */
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const headingId = useId();
  const tableBody = useRef<HTMLTableSectionElement>(null);
  const [showAll, setShowAll] = useState(false);
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<'delete' | 'running' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (focusRow === null) return;
    tableBody.current
      ?.querySelectorAll<HTMLTableRowElement>('tr')
      [focusRow]?.focus();
    setFocusRow(null);
  }, [focusRow]);

  const openDelete = async () => {
    setError(null);
    setStatus('');
    // Contacts can't be deleted while an import may write them again.
    const view = await getHubSpot(spaceId).catch(() => null);
    setConfirm(view?.last_import?.state === 'running' ? 'running' : 'delete');
  };

  const remove = async () => {
    setConfirm(null);
    setDeleting(true);
    try {
      await deleteContacts(spaceId, domain);
      setStatus(t('layout.gtm-contacts-deleted'));
      onDeleted();
    } catch (caught) {
      setError(
        caught instanceof GtmApiError && caught.code === 'import_running'
          ? t('layout.gtm-contacts-delete-running')
          : t('layout.gtm-contacts-delete-failed', {
              message: gtmErrorMessage(caught),
            })
      );
    } finally {
      setDeleting(false);
    }
  };

  const shown = showAll ? contacts : contacts.slice(0, FIRST_ROWS);
  const newest = contacts.reduce(
    (latest, contact) =>
      contact.imported_at > latest ? contact.imported_at : latest,
    ''
  );

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {status}
      </div>
      {contacts.length > 0 ? (
        <section
          aria-labelledby={headingId}
          className="flex flex-col gap-ds-12"
        >
          <DsText
            as="h3"
            id={headingId}
            role="body-large"
            weight="semibold"
            className="m-0"
          >
            {t('layout.gtm-contacts')}
          </DsText>
          <Card className="flex flex-col gap-ds-12 p-ds-card-inset">
            <DsText
              as="p"
              role="meta"
              className="m-0 text-ds-ink-muted-default"
            >
              {t('layout.gtm-contacts-from-hubspot', {
                time: formatTime(newest),
              })}
            </DsText>
            <Table aria-labelledby={headingId}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('layout.gtm-contacts-col-name')}</TableHead>
                  <TableHead>{t('layout.gtm-contacts-col-title')}</TableHead>
                  <TableHead>{t('layout.gtm-contacts-col-email')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody ref={tableBody}>
                {shown.map((contact) => (
                  <TableRow key={contact.id} tabIndex={-1}>
                    <TableCell>{contact.name}</TableCell>
                    <TableCell
                      className={
                        contact.title ? undefined : 'text-ds-ink-muted-default'
                      }
                    >
                      {contact.title ?? t('layout.gtm-contacts-no-title')}
                    </TableCell>
                    <TableCell
                      className={
                        contact.email
                          ? 'break-all'
                          : 'text-ds-ink-muted-default'
                      }
                    >
                      {contact.email ?? t('layout.gtm-contacts-no-email')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {error ? (
              <Alert tone="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <div className="flex flex-wrap gap-ds-control-gap">
              {!showAll && contacts.length > FIRST_ROWS ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setShowAll(true);
                    setFocusRow(FIRST_ROWS);
                  }}
                >
                  {t('layout.gtm-contacts-show-all', {
                    count: contacts.length,
                  })}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => void openDelete()}
              >
                {t('layout.gtm-contacts-delete')}
              </Button>
            </div>
          </Card>
        </section>
      ) : null}
      <ConfirmModal
        isOpen={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title={t('layout.gtm-contacts-delete-title', {
          count: contacts.length,
          domain,
        })}
        message={t('layout.gtm-contacts-delete-body')}
        confirmText={t('layout.gtm-contacts-delete-confirm')}
        cancelText={t('layout.cancel')}
        confirmVariant="primary"
        confirmTone="error"
      />
      <ConfirmModal
        isOpen={confirm === 'running'}
        onClose={() => setConfirm(null)}
        onConfirm={() => setConfirm(null)}
        title={t('layout.gtm-contacts-delete-title', {
          count: contacts.length,
          domain,
        })}
        message={t('layout.gtm-contacts-delete-running')}
        confirmText={t('layout.close')}
        hideCancel
      />
    </>
  );
}

// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Building2, Plus, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { listAccountRows } from '../accounts';
import {
  countSpaceAccounts,
  gtmErrorMessage,
  type CampaignAccountsChoice,
  type GtmApiError,
} from '../api';
import type { ResearchAccountForm } from '../hooks';
import { useContacts, useFollowImport } from '../hubspot';
import type {
  HubSpotImport,
  ImportedAccount,
  ImportResult,
  RunRecord,
  UndoImportResult,
} from '../types';
import AddToCampaignDialog, {
  type AddedToCampaign,
} from './AddToCampaignDialog';
import { NotResearchedTag, RunStatusTag, useFormatTime } from './Evidence';
import HubSpotImportDialog from './HubSpotImportDialog';
import ImportAccountsDialog from './ImportAccountsDialog';
import RemoveAccountConfirm from './RemoveAccountConfirm';
import ResearchAccountDialog from './ResearchAccountDialog';
import { RunStateAnnouncer, useRunCancel } from './RunActivity';

/** A count an imported account doesn't have yet: a dash, read as "None". */
function NoCount() {
  const { t } = useTranslation();
  return (
    <>
      <span aria-hidden>–</span>
      <span className="sr-only">{t('layout.gtm-count-none')}</span>
    </>
  );
}

interface AccountsViewProps {
  runs: RunRecord[];
  /** Imported accounts; those with no runs are listed as not researched. */
  importedAccounts: ImportedAccount[];
  /** False without an active Space, where nothing can be imported. */
  hasSpace: boolean;
  /** The active Space, for HubSpot imports and stored contacts. */
  spaceId?: string | null;
  /** Read the accounts again, as after a HubSpot import ends. */
  onAccountsChanged?: () => void;
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  onResearch: (form: ResearchAccountForm) => Promise<unknown>;
  /** Stop a running run; rejects with the reason when it cannot. */
  onCancel: (runId: string) => Promise<unknown>;
  onOpenAccount: (domain: string) => void;
  onImport: (csv: string) => Promise<ImportResult>;
  onUndoImport: (importId: string) => Promise<UndoImportResult>;
  /** Remove an imported account with no runs; rejects with the reason. */
  onRemoveAccount: (id: string) => Promise<unknown>;
  /** Focus Import CSV once shown, as after an account page removed its account. */
  focusImport?: boolean;
  onImportFocused?: () => void;
  /** The Space's persona and offer, filled in when research starts. */
  researchDefaults?: { persona: string; angle: string };
  /**
   * Accounts can be ticked and added to a campaign: false without a Space
   * or in a read-only one (C-14).
   */
  canAddToCampaign?: boolean;
  onOpenCampaign?: (id: string) => void;
}

/**
 * One row per company: researched accounts from the runs the Brain has
 * stored, and imported accounts that have no runs yet.
 */
const ROW_PAGE_SIZE = 100;

export default function AccountsView({
  runs,
  importedAccounts,
  hasSpace,
  spaceId = null,
  onAccountsChanged,
  loading,
  error,
  onRetry,
  onResearch,
  onCancel,
  onOpenAccount,
  onImport,
  onUndoImport,
  onRemoveAccount,
  focusImport = false,
  onImportFocused,
  researchDefaults,
  canAddToCampaign = false,
  onOpenCampaign,
}: AccountsViewProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [hubspotOpen, setHubspotOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const hubspotOpenRef = useRef(false);
  useEffect(() => {
    hubspotOpenRef.current = hubspotOpen;
  }, [hubspotOpen]);
  const onImportEnded = useCallback(
    (_record: HubSpotImport) => {
      onAccountsChanged?.();
      if (!hubspotOpenRef.current) {
        setAnnouncement(t('layout.gtm-hubspot-import-finished'));
      }
    },
    [onAccountsChanged, t]
  );
  const hubspotImport = useFollowImport(onImportEnded);
  const showHubSpot = isDesktop();
  const hubspotLabel = t('layout.gtm-hubspot-import');
  const accounts = useMemo(
    () => listAccountRows(runs, importedAccounts),
    [runs, importedAccounts]
  );
  const researchLabel = t('layout.gtm-research-account');
  const importLabel = t('layout.gtm-import-csv');
  const firstLoad = loading && accounts.length === 0;
  const empty = !firstLoad && !error && accounts.length === 0;
  // Each row's account button, so focus has somewhere to go when the
  // row's Cancel or Remove button disappears.
  const accountButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusAccountOfRun = useCallback(
    (runId: string) => {
      const row = accounts.find(
        (account) => account.research?.latest.id === runId
      );
      if (row) accountButtons.current.get(row.domain)?.focus();
    },
    [accounts]
  );
  const cancellation = useRunCancel(onCancel, focusAccountOfRun);

  // A HubSpot import can add 10,000 accounts; rendering every row at once
  // crashed the window, so rows show 100 at a time.
  const [visibleRows, setVisibleRows] = useState(ROW_PAGE_SIZE);
  const shownAccounts = accounts.slice(0, visibleRows);
  const remaining = accounts.length - shownAccounts.length;
  const [focusRow, setFocusRow] = useState<string | null>(null);
  useEffect(() => {
    if (!focusRow) return;
    accountButtons.current.get(focusRow)?.focus();
    setFocusRow(null);
  }, [focusRow]);
  const showMore = () => {
    setFocusRow(accounts[visibleRows]?.domain ?? null);
    setVisibleRows((count) => count + ROW_PAGE_SIZE);
  };
  const personRuns = useMemo(
    () => runs.filter((run) => !run.campaign_id),
    [runs]
  );

  // Ticking accounts for a campaign: the domains ticked, or every account
  // in the Space, which the Brain resolves (C-2).
  const selectable = canAddToCampaign && spaceId !== null;
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [allInSpace, setAllInSpace] = useState(false);
  const [spaceTotal, setSpaceTotal] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const headerCheckbox = useRef<HTMLButtonElement>(null);
  const selectionCount = allInSpace ? (spaceTotal ?? 0) : selected.size;
  const anySelected = allInSpace || selected.size > 0;
  useEffect(() => {
    if (!selectable || !spaceId || !anySelected) return;
    let alive = true;
    countSpaceAccounts(spaceId)
      .then((total) => {
        if (alive) setSpaceTotal(total);
      })
      // Without the count, Select all isn't offered.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selectable, spaceId, anySelected, accounts.length]);
  const isTicked = (domain: string) => allInSpace || selected.has(domain);
  const allShownTicked =
    shownAccounts.length > 0 &&
    shownAccounts.every((row) => isTicked(row.domain));
  const tickRow = (domain: string, checked: boolean) => {
    const next = new Set(
      allInSpace ? accounts.map((row) => row.domain) : selected
    );
    if (checked) next.add(domain);
    else next.delete(domain);
    setAllInSpace(false);
    setSelected(next);
  };
  const tickShown = (checked: boolean) => {
    const next = new Set(
      allInSpace ? accounts.map((row) => row.domain) : selected
    );
    for (const row of shownAccounts) {
      if (checked) next.add(row.domain);
      else next.delete(row.domain);
    }
    setAllInSpace(false);
    setSelected(next);
  };
  const clearSelection = () => {
    setSelected(new Set());
    setAllInSpace(false);
  };
  const campaignChoice: CampaignAccountsChoice = allInSpace
    ? { all_in_space: true }
    : { domains: [...selected] };
  // Set once accounts are added: the dialog then gives focus to the header
  // checkbox, since the selection bar is gone.
  const added = useRef(false);
  const onAdded = ({ campaign, added: count, already }: AddedToCampaign) => {
    added.current = true;
    clearSelection();
    onAccountsChanged?.();
    toast.success(
      t('layout.gtm-campaign-added', { count, name: campaign.name }),
      {
        description:
          already > 0
            ? t('layout.gtm-campaign-added-already', { count: already })
            : undefined,
        action: onOpenCampaign
          ? {
              label: t('layout.gtm-campaign-open'),
              onClick: () => onOpenCampaign(campaign.id),
            }
          : undefined,
      }
    );
  };

  // Import CSV is in the header, or in the empty state when there are no
  // accounts; the empty state's is its second button.
  const headerImport = useRef<HTMLButtonElement>(null);
  const emptyState = useRef<HTMLDivElement>(null);
  const importButton = useCallback(
    (): HTMLButtonElement | null =>
      headerImport.current ??
      emptyState.current?.querySelector<HTMLButtonElement>(
        'button:nth-of-type(2)'
      ) ??
      null,
    []
  );

  useEffect(() => {
    if (!focusImport || firstLoad) return;
    importButton()?.focus();
    onImportFocused?.();
  }, [focusImport, firstLoad, importButton, onImportFocused]);

  // Removing an imported account: the row waiting for confirmation, the
  // one whose removal is on its way, where focus goes once its row is gone,
  // and why the last removal failed.
  const [confirming, setConfirming] = useState<ImportedAccount | null>(null);
  // Removing an account deletes its HubSpot contacts; the confirmation says so.
  const confirmingContacts = useContacts(
    spaceId,
    confirming?.domain ?? null
  ).contacts;
  const [removing, setRemoving] = useState<string | null>(null);
  const [focusAfterRemove, setFocusAfterRemove] = useState<{
    removed: ImportedAccount;
    next: string | null;
  } | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const remove = async (account: ImportedAccount) => {
    const domains = shownAccounts.map((row) => row.domain);
    const index = domains.indexOf(account.domain);
    const next = domains[index + 1] ?? domains[index - 1] ?? null;
    setRemoving(account.id);
    setRemoveError(null);
    try {
      await onRemoveAccount(account.id);
      setFocusAfterRemove({ removed: account, next });
    } catch (caught) {
      setRemoveError(
        t('layout.gtm-remove-failed', {
          domain: account.domain,
          message: gtmErrorMessage(caught),
        })
      );
    } finally {
      setRemoving(null);
    }
  };

  useEffect(() => {
    if (!focusAfterRemove) return;
    const { removed, next } = focusAfterRemove;
    if (importedAccounts.some((account) => account.id === removed.id)) return;
    // The domain keeps its row when another Space imported it too.
    const target =
      accountButtons.current.get(removed.domain) ??
      (next ? accountButtons.current.get(next) : undefined);
    (target ?? importButton())?.focus();
    setFocusAfterRemove(null);
  }, [importedAccounts, focusAfterRemove, importButton]);

  const actions = (
    <div className="flex flex-wrap items-center gap-ds-control-gap">
      <Button
        ref={headerImport}
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setImportOpen(true)}
      >
        <DsIcon icon={Upload} aria-hidden />
        {importLabel}
      </Button>
      {showHubSpot ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setHubspotOpen(true)}
        >
          {hubspotLabel}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => setDialogOpen(true)}
      >
        <DsIcon icon={Plus} aria-hidden />
        {researchLabel}
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-ds-16 p-ds-16">
      {/* A campaign's runs aren't announced one by one. */}
      <RunStateAnnouncer runs={personRuns} ready={!loading} />
      <div role="status" aria-live="polite" className="sr-only">
        {selectionCount > 0
          ? t('layout.gtm-campaign-selected', { count: selectionCount })
          : ''}
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <div className="flex items-start justify-between gap-ds-16">
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-accounts-description')}
        </DsText>
        {/* The empty state carries both actions instead. */}
        {empty ? null : actions}
      </div>

      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-accounts-error', { message: error.message })}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {cancellation.error ? (
        <Alert tone="error">
          <AlertDescription>{cancellation.error}</AlertDescription>
        </Alert>
      ) : null}

      {removeError ? (
        <Alert tone="error">
          <AlertDescription>{removeError}</AlertDescription>
        </Alert>
      ) : null}

      {selectable && anySelected ? (
        <div className="flex flex-wrap items-center gap-ds-control-gap">
          <DsText role="base" className="m-0">
            {t('layout.gtm-campaign-selected', { count: selectionCount })}
          </DsText>
          {!allInSpace && spaceTotal !== null && selected.size < spaceTotal ? (
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => setAllInSpace(true)}
            >
              {t('layout.gtm-campaign-select-all', { count: spaceTotal })}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="text"
            size="sm"
            onClick={() => {
              clearSelection();
              headerCheckbox.current?.focus();
            }}
          >
            {t('layout.gtm-campaign-clear-selection')}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setAddOpen(true)}
          >
            {t('layout.gtm-campaign-add-to')}
          </Button>
        </div>
      ) : null}

      {firstLoad && !error ? (
        <div
          role="status"
          aria-label={t('layout.gtm-accounts-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : empty ? (
        <div ref={emptyState}>
          <HomeHubEmptyState
            icon={Building2}
            headingLevel="h2"
            title={t('layout.gtm-accounts-empty-title')}
            description={t('layout.gtm-accounts-empty-body')}
            actionLabel={researchLabel}
            actionVariant="primary"
            onAction={() => setDialogOpen(true)}
            secondaryActionLabel={importLabel}
            onSecondaryAction={() => setImportOpen(true)}
            tertiaryActionLabel={showHubSpot ? hubspotLabel : undefined}
            onTertiaryAction={
              showHubSpot ? () => setHubspotOpen(true) : undefined
            }
            announce={false}
          />
        </div>
      ) : accounts.length > 0 ? (
        <div className="scrollbar-always-visible min-h-0 flex-1 overflow-y-auto">
          <Table aria-label={t('layout.gtm-accounts')}>
            <TableHeader>
              <TableRow>
                {selectable ? (
                  <TableHead className="w-0">
                    <Checkbox
                      ref={headerCheckbox}
                      checked={allShownTicked}
                      onCheckedChange={(checked) => tickShown(checked === true)}
                      aria-label={t('layout.gtm-campaign-select-shown', {
                        count: shownAccounts.length,
                      })}
                    />
                  </TableHead>
                ) : null}
                <TableHead>{t('layout.gtm-col-account')}</TableHead>
                <TableHead>{t('layout.gtm-col-status')}</TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-col-signal-count')}
                </TableHead>
                <TableHead className="text-right">
                  {/* The key predates the rename; it now reads "Sources". */}
                  {t('layout.gtm-col-signals')}
                </TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-col-claims')}
                </TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-col-unknowns')}
                </TableHead>
                <TableHead>{t('layout.gtm-col-last-run')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shownAccounts.map(({ domain, research, imported }) => (
                <TableRow key={domain}>
                  {selectable ? (
                    <TableCell className="w-0">
                      <Checkbox
                        checked={isTicked(domain)}
                        onCheckedChange={(checked) =>
                          tickRow(domain, checked === true)
                        }
                        aria-label={t('layout.gtm-campaign-select-account', {
                          domain,
                        })}
                      />
                    </TableCell>
                  ) : null}
                  <TableCell>
                    <Button
                      ref={(node) => {
                        if (node) {
                          accountButtons.current.set(domain, node);
                        } else {
                          accountButtons.current.delete(domain);
                        }
                      }}
                      type="button"
                      variant="text"
                      size="sm"
                      onClick={() => onOpenAccount(domain)}
                      aria-label={t('layout.gtm-open-account', { domain })}
                    >
                      {domain}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-ds-8">
                      {research ? (
                        <>
                          <RunStatusTag state={research.status} />
                          {research.status === 'running' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={cancellation.cancelling(
                                research.latest.id
                              )}
                              aria-label={t('layout.gtm-cancel-run-for', {
                                domain,
                              })}
                              onClick={() =>
                                void cancellation.cancel(research.latest.id)
                              }
                            >
                              {cancellation.cancelling(research.latest.id)
                                ? t('layout.gtm-cancelling')
                                : t('layout.cancel')}
                            </Button>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <NotResearchedTag />
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            buttonContent="icon-only"
                            disabled={removing === imported.id}
                            aria-label={t('layout.gtm-remove-account-for', {
                              domain,
                            })}
                            onClick={() => setConfirming(imported)}
                          >
                            <DsIcon
                              icon={Trash2}
                              recipe="main-compact"
                              aria-hidden
                            />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                  {research ? (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {research.signals}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {research.sources}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {research.claims}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {research.unknowns}
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="text-right">
                        <NoCount />
                      </TableCell>
                      <TableCell className="text-right">
                        <NoCount />
                      </TableCell>
                      <TableCell className="text-right">
                        <NoCount />
                      </TableCell>
                      <TableCell className="text-right">
                        <NoCount />
                      </TableCell>
                    </>
                  )}
                  {/* One line: a wrapped date made every row five lines tall
                      at 200% zoom; the table scrolls sideways instead. */}
                  <TableCell className="whitespace-nowrap text-ds-ink-muted-default">
                    {research
                      ? formatTime(research.lastRunAt)
                      : t(
                          imported.source === 'hubspot'
                            ? 'layout.gtm-imported-from-hubspot-at'
                            : 'layout.gtm-imported-at',
                          { time: formatTime(imported.created_at) }
                        )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
      {remaining > 0 ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={showMore}
        >
          {t('layout.gtm-accounts-show-more', {
            count: Math.min(ROW_PAGE_SIZE, remaining),
          })}
        </Button>
      ) : null}

      <ResearchAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={onResearch}
        defaults={researchDefaults}
      />
      <ImportAccountsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        hasSpace={hasSpace}
        onImport={onImport}
        onUndo={onUndoImport}
        fallbackFocus={importButton}
      />
      {showHubSpot ? (
        <HubSpotImportDialog
          open={hubspotOpen}
          onOpenChange={setHubspotOpen}
          spaceId={hasSpace ? spaceId : null}
          record={hubspotImport.record}
          onRecord={hubspotImport.setRecord}
          followError={hubspotImport.error}
          onUndo={onUndoImport}
          fallbackFocus={importButton}
        />
      ) : null}
      {selectable && spaceId ? (
        <AddToCampaignDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          spaceId={spaceId}
          accounts={campaignChoice}
          count={selectionCount}
          onAdded={onAdded}
          onCloseFocus={() => {
            if (!added.current) return null;
            added.current = false;
            return headerCheckbox.current;
          }}
        />
      ) : null}
      <RemoveAccountConfirm
        domain={confirming?.domain ?? null}
        contactCount={confirmingContacts.length}
        campaignCount={confirming?.campaigns ?? 0}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) void remove(confirming);
        }}
      />
    </div>
  );
}

// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Building2, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  countSpaceAccounts,
  gtmErrorMessage,
  type CampaignAccountsChoice,
} from '../api';
import type { AccountRowsState, ResearchAccountForm } from '../hooks';
import { useContacts, useFollowImport } from '../hubspot';
import type {
  HubSpotImport,
  ImportedAccount,
  ImportResult,
  RunRecord,
  UndoImportResult,
} from '../types';
import { focusAfterDialogs } from '../useReturnFocus';
import AddToCampaignDialog, {
  type AddedToCampaign,
} from './AddToCampaignDialog';
import DeleteRecordsDialog from './DeleteRecordsDialog';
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
  /** The runs poll's runs, for announcing a run's state as it changes. */
  runs: RunRecord[];
  /** Whether the runs poll has answered, so a first answer isn't announced. */
  runsLoaded: boolean;
  /** The accounts listed, read from the Brain a page at a time. */
  rows: AccountRowsState;
  /** The search typed on Accounts, kept while an account is open. */
  query: string;
  onQueryChange: (query: string) => void;
  /** False without an active Space, where nothing can be imported. */
  hasSpace: boolean;
  /** The active Space, for HubSpot imports and stored contacts. */
  spaceId?: string | null;
  /** Read the accounts again, as after a HubSpot import ends. */
  onAccountsChanged?: () => void;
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
   * Accounts can be ticked, added to a campaign and deleted: false without
   * a Space or in a read-only one (C-14, D-13).
   */
  canAddToCampaign?: boolean;
  onOpenCampaign?: (id: string) => void;
}

/**
 * One row per company in the Space (or No Space without one), researched or
 * imported, read from the Brain 100 at a time and searched there (L-1, L-2).
 */
export default function AccountsView({
  runs,
  runsLoaded,
  rows,
  query,
  onQueryChange,
  hasSpace,
  spaceId = null,
  onAccountsChanged,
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
  const accounts = rows.items;
  const { error } = rows;
  const searched = rows.query !== '';
  const researchLabel = t('layout.gtm-research-account');
  const importLabel = t('layout.gtm-import-csv');
  // Held rows (a search's answer while the next loads) aren't a first load.
  const firstLoad = rows.loading && !rows.held && accounts.length === 0;
  const settled = !firstLoad && !rows.searching && !error;
  const empty = settled && !searched && accounts.length === 0;
  const noMatch = settled && searched && accounts.length === 0;
  const searchField = useRef<HTMLInputElement>(null);
  const searchAnnouncement =
    searched && settled
      ? accounts.length > 0
        ? t('layout.gtm-accounts-found', { count: rows.total })
        : t('layout.gtm-accounts-none-found')
      : '';
  // Each row's account button, so focus has somewhere to go when the
  // row's Cancel or Remove button disappears.
  const accountButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusAccountOfRun = useCallback(
    (runId: string) => {
      const row = accounts.find((account) => account.latest?.id === runId);
      if (row) accountButtons.current.get(row.domain)?.focus();
    },
    [accounts]
  );
  const cancellation = useRunCancel(onCancel, focusAccountOfRun);

  // Show more moves focus to the first row it added.
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  useEffect(() => {
    if (focusIndex === null) return;
    const row = accounts[focusIndex];
    if (row) accountButtons.current.get(row.domain)?.focus();
    setFocusIndex(null);
  }, [focusIndex, accounts]);
  const showMore = async () => {
    const before = accounts.length;
    await rows.showMore();
    setFocusIndex(before);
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
  // With Select all, the accounts unticked since: every other one is in.
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [spaceTotal, setSpaceTotal] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const headerCheckbox = useRef<HTMLButtonElement>(null);
  const selectionCount = allInSpace
    ? Math.max(0, (spaceTotal ?? 0) - excluded.size)
    : selected.size;
  const anySelected = allInSpace || selected.size > 0;
  // The ticked set no longer matches what is listed once the search changes.
  const [searchedFor, setSearchedFor] = useState(query);
  if (searchedFor !== query) {
    setSearchedFor(query);
    if (anySelected) {
      setSelected(new Set());
      setAllInSpace(false);
      setExcluded(new Set());
      setAnnouncement(t('layout.gtm-campaign-selection-cleared'));
    }
  }
  const searchQuery = rows.query;
  useEffect(() => {
    if (!selectable || !spaceId || !anySelected) return;
    let alive = true;
    setSpaceTotal(null);
    countSpaceAccounts(spaceId, searchQuery || undefined)
      .then((total) => {
        if (alive) setSpaceTotal(total);
      })
      // Without the count, Select all isn't offered.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selectable, spaceId, anySelected, searchQuery, rows.total]);
  const isTicked = (domain: string) =>
    allInSpace ? !excluded.has(domain) : selected.has(domain);
  const allShownTicked =
    accounts.length > 0 && accounts.every((row) => isTicked(row.domain));
  const clearSelection = () => {
    setSelected(new Set());
    setAllInSpace(false);
    setExcluded(new Set());
  };
  // Ticks the given rows, or unticks them. After Select all, unticking
  // leaves those out; the rest of the Space, loaded or not, stays in.
  const tick = (domains: string[], checked: boolean) => {
    const next = new Set(allInSpace ? excluded : selected);
    for (const domain of domains) {
      if (checked === allInSpace) next.delete(domain);
      else next.add(domain);
    }
    if (!allInSpace) setSelected(next);
    else if (spaceTotal !== null && next.size >= spaceTotal) clearSelection();
    else setExcluded(next);
  };
  const tickRow = (domain: string, checked: boolean) => tick([domain], checked);
  const tickShown = (checked: boolean) =>
    tick(
      accounts.map((row) => row.domain),
      checked
    );
  const campaignChoice: CampaignAccountsChoice = allInSpace
    ? {
        all_in_space: true,
        ...(searchQuery ? { q: searchQuery } : {}),
        ...(excluded.size ? { except_domains: [...excluded] } : {}),
      }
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
    const domains = accounts.map((row) => row.domain);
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
    if (accounts.some((row) => row.imported?.id === removed.id)) return;
    const target = next ? accountButtons.current.get(next) : undefined;
    (target ?? importButton())?.focus();
    setFocusAfterRemove(null);
  }, [accounts, focusAfterRemove, importButton]);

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
      <RunStateAnnouncer runs={personRuns} ready={runsLoaded} />
      <div role="status" aria-live="polite" className="sr-only">
        {selectionCount > 0
          ? t('layout.gtm-campaign-selected', { count: selectionCount })
          : ''}
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <div aria-live="polite" className="sr-only">
        {searchAnnouncement}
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void rows.refresh()}
            >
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
          {spaceTotal !== null && selectionCount < spaceTotal ? (
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => {
                setAllInSpace(true);
                setExcluded(new Set());
              }}
            >
              {t(
                searchQuery
                  ? 'layout.gtm-campaign-select-found'
                  : 'layout.gtm-campaign-select-all',
                { count: spaceTotal }
              )}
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
            variant="outline"
            tone="error"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            {t('layout.delete')}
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

      {!firstLoad && !empty ? (
        <div className="flex flex-wrap items-center gap-ds-control-gap">
          <Input
            ref={searchField}
            type="search"
            size="sm"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.preventDefault();
                event.stopPropagation();
                onQueryChange('');
              }
            }}
            leadingIcon={<DsIcon icon={Search} />}
            aria-label={t('layout.gtm-accounts-search')}
            placeholder={t('layout.gtm-accounts-search')}
          />
          {settled ? (
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {t(
                searched
                  ? 'layout.gtm-accounts-found'
                  : 'layout.gtm-accounts-total',
                { count: rows.total }
              )}
            </DsText>
          ) : null}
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
      ) : noMatch ? (
        <HomeHubEmptyState
          icon={Search}
          headingLevel="h2"
          title={t('layout.gtm-accounts-no-match', { query: searchQuery })}
          actionLabel={t('layout.gtm-accounts-clear-search')}
          onAction={() => {
            onQueryChange('');
            searchField.current?.focus();
          }}
          announce={false}
        />
      ) : accounts.length > 0 ? (
        <div className="scrollbar-always-visible min-h-0 flex-1 overflow-y-auto">
          <Table
            aria-label={t('layout.gtm-accounts')}
            aria-busy={rows.searching || undefined}
          >
            <TableHeader>
              <TableRow>
                {selectable ? (
                  <TableHead className="w-0">
                    <Checkbox
                      ref={headerCheckbox}
                      checked={allShownTicked}
                      onCheckedChange={(checked) => tickShown(checked === true)}
                      aria-label={t('layout.gtm-campaign-select-shown', {
                        count: accounts.length,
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
              {accounts.map(({ domain, name, latest, imported }) => (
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
                    <div className="flex min-w-0 items-center gap-ds-8">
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
                        aria-label={t('layout.gtm-open-account', {
                          domain: name ? `${domain} ${name}` : domain,
                        })}
                      >
                        {domain}
                      </Button>
                      {name ? (
                        <DsText
                          role="meta"
                          aria-hidden
                          className="m-0 min-w-0 truncate text-ds-ink-muted-default"
                        >
                          {name}
                        </DsText>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-ds-8">
                      {latest ? (
                        <>
                          <RunStatusTag state={latest.state} />
                          {latest.state === 'running' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={cancellation.cancelling(latest.id)}
                              aria-label={t('layout.gtm-cancel-run-for', {
                                domain,
                              })}
                              onClick={() =>
                                void cancellation.cancel(latest.id)
                              }
                            >
                              {cancellation.cancelling(latest.id)
                                ? t('layout.gtm-cancelling')
                                : t('layout.cancel')}
                            </Button>
                          ) : null}
                        </>
                      ) : imported ? (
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
                      ) : null}
                    </div>
                  </TableCell>
                  {latest ? (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {latest.signals}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {latest.sources}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {latest.claims}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {latest.unknowns}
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
                    {latest || !imported
                      ? formatTime(latest?.created_at ?? null)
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
      {rows.moreCount > 0 && !rows.searching ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => void showMore()}
        >
          {t('layout.gtm-accounts-show-more', { count: rows.moreCount })}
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
      {selectable && spaceId ? (
        <DeleteRecordsDialog
          target={deleteOpen ? { space_id: spaceId, ...campaignChoice } : null}
          title={t('layout.gtm-delete-accounts-title', {
            count: selectionCount,
          })}
          accounts={selectionCount === 1 ? 'one' : 'many'}
          onClose={() => setDeleteOpen(false)}
          onDeleted={(counts) => {
            setDeleteOpen(false);
            clearSelection();
            setAnnouncement(
              t('layout.gtm-deleted-accounts', { count: counts.accounts })
            );
            focusAfterDialogs(() => headerCheckbox.current ?? importButton());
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

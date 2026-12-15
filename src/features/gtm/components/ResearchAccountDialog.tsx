// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { isAccountPlaybook, type ResearchAccountForm } from '../hooks';
import { NoModelConfiguredError } from '../modelSettings';
import { useSearchConfigured } from '../searchSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  ACCOUNT_PLAYBOOK_IDS,
  type AccountPlaybookId,
  type Seniority,
  type StoredContact,
} from '../types';
import { useReturnFocus } from '../useReturnFocus';

const SENIORITIES: Seniority[] = [
  'individual',
  'manager',
  'director',
  'vp',
  'c_level',
];

const EMPTY_FORM: ResearchAccountForm = {
  playbookId: ACCOUNT_OUTREACH_PLAYBOOK_ID,
  companyDomain: '',
  persona: '',
  angle: '',
  contactName: '',
  contactTitle: '',
  contactEmail: '',
  seniority: 'director',
};

interface ResearchAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (form: ResearchAccountForm) => Promise<unknown>;
  /**
   * The Space's persona and offer, filled in when the dialog opens, and the
   * company when research starts from an account page.
   */
  defaults?: { persona: string; angle: string; companyDomain?: string };
  /**
   * A whole form to start from, such as the run being researched again;
   * replaces what was typed before.
   */
  prefill?: ResearchAccountForm | null;
  /** The playbook chosen when it opens, as from that playbook's Start. */
  playbookId?: AccountPlaybookId;
  /**
   * The account's stored HubSpot contacts, offered in a Contact picker. Only
   * passed from the account's own page.
   */
  contacts?: StoredContact[];
}

/** The picker's first option: the contact is typed in the fields below. */
const TYPED_CONTACT = 'typed';

/**
 * Collects what an account playbook needs (account outreach or outbound
 * sequence: both write to one contact) and starts a run.
 */
export default function ResearchAccountDialog({
  open,
  onOpenChange,
  onSubmit,
  defaults,
  prefill,
  playbookId,
  contacts = [],
}: ResearchAccountDialogProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<ResearchAccountForm>(EMPTY_FORM);
  const [picked, setPicked] = useState(TYPED_CONTACT);
  const returnFocus = useReturnFocus();
  // Null until known: the note shows only once no provider is certain.
  const searchConfigured = useSearchConfigured(open);
  const defaultPersona = defaults?.persona ?? '';
  const defaultAngle = defaults?.angle ?? '';
  const defaultDomain = defaults?.companyDomain ?? '';

  // Fields left empty start from the Space's settings each time it opens.
  useEffect(() => {
    if (!open) return;
    if (prefill) {
      setForm(prefill);
      return;
    }
    setForm((prev) => ({
      ...prev,
      playbookId: playbookId ?? prev.playbookId,
      companyDomain: prev.companyDomain.trim()
        ? prev.companyDomain
        : defaultDomain,
      persona: prev.persona.trim() ? prev.persona : defaultPersona,
      angle: prev.angle.trim() ? prev.angle : defaultAngle,
    }));
  }, [open, prefill, playbookId, defaultPersona, defaultAngle, defaultDomain]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof ResearchAccountForm>(
    key: K,
    value: ResearchAccountForm[K]
  ) => setForm((prev) => ({ ...prev, [key]: value }));

  const valid =
    form.companyDomain.trim() !== '' &&
    form.persona.trim() !== '' &&
    form.contactName.trim() !== '';

  const handleOpenChange = (next: boolean) => {
    if (submitting) return;
    if (!next) {
      setError(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(form);
      setForm(EMPTY_FORM);
      setPicked(TYPED_CONTACT);
      onOpenChange(false);
    } catch (caught) {
      setError(
        caught instanceof NoModelConfiguredError
          ? t('layout.gtm-research-no-model')
          : t('layout.gtm-research-start-failed', {
              message: gtmErrorMessage(caught),
            })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {/* The dialog recipe owns the height limit; its content section scrolls. */}
      <DialogContent size="lg" overlayVariant="dimmed" {...returnFocus}>
        <DialogHeader
          title={t('layout.gtm-research-account')}
          subtitle={t(
            form.playbookId === ACCOUNT_OUTREACH_PLAYBOOK_ID
              ? 'layout.gtm-research-description'
              : 'layout.gtm-research-description-sequence'
          )}
        />
        <DialogContentSection>
          <form
            id="gtm-research-form"
            onSubmit={handleSubmit}
            className="flex flex-col gap-ds-16"
          >
            <div className="flex flex-col gap-ds-4">
              <span
                id="gtm-playbook-label"
                className="text-ds-text-meta font-bold text-ds-ink-default-default"
              >
                {t('layout.gtm-field-playbook')}
              </span>
              <Select
                value={form.playbookId}
                onValueChange={(value) => {
                  // The select reports "" when its value is reset.
                  if (isAccountPlaybook(value)) set('playbookId', value);
                }}
              >
                <SelectTrigger
                  variant="secondary"
                  aria-labelledby="gtm-playbook-label"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {ACCOUNT_PLAYBOOK_IDS.map((id) => (
                      <SelectItem key={id} value={id}>
                        {t(`layout.gtm-playbook-option-${id}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <Input
              title={t('layout.gtm-field-company')}
              aria-label={t('layout.gtm-field-company')}
              required
              value={form.companyDomain}
              onChange={(event) => set('companyDomain', event.target.value)}
              placeholder={t('layout.gtm-field-company-placeholder')}
              autoComplete="off"
            />
            <Input
              title={t('layout.gtm-field-persona')}
              aria-label={t('layout.gtm-field-persona')}
              required
              value={form.persona}
              onChange={(event) => set('persona', event.target.value)}
              placeholder={t('layout.gtm-field-persona-placeholder')}
            />
            <Input
              title={t('layout.gtm-field-angle')}
              aria-label={t('layout.gtm-field-angle')}
              optional
              value={form.angle}
              onChange={(event) => set('angle', event.target.value)}
              placeholder={t('layout.gtm-field-angle-placeholder')}
            />
            {contacts.length > 0 ? (
              <div className="flex flex-col gap-ds-4">
                <span
                  id="gtm-contact-pick-label"
                  className="text-ds-text-meta font-bold text-ds-ink-default-default"
                >
                  {t('layout.gtm-field-contact-pick')}
                </span>
                <Select
                  value={picked}
                  onValueChange={(value) => {
                    if (!value) return;
                    setPicked(value);
                    const contact = contacts.find((c) => c.id === value);
                    if (!contact) return;
                    // The fields stay editable; seniority is left as it is.
                    setForm((prev) => ({
                      ...prev,
                      contactName: contact.name,
                      contactTitle: contact.title ?? '',
                      contactEmail: contact.email ?? '',
                    }));
                  }}
                >
                  <SelectTrigger
                    variant="secondary"
                    aria-labelledby="gtm-contact-pick-label"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={TYPED_CONTACT}>
                        {t('layout.gtm-field-contact-typed')}
                      </SelectItem>
                      {contacts.map((contact) => (
                        <SelectItem key={contact.id} value={contact.id}>
                          {contact.title
                            ? t('layout.gtm-field-contact-option', {
                                name: contact.name,
                                title: contact.title,
                              })
                            : contact.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <Input
              title={t('layout.gtm-field-contact-name')}
              aria-label={t('layout.gtm-field-contact-name')}
              required
              value={form.contactName}
              onChange={(event) => set('contactName', event.target.value)}
              autoComplete="off"
            />
            <Input
              title={t('layout.gtm-field-contact-title')}
              aria-label={t('layout.gtm-field-contact-title')}
              optional
              value={form.contactTitle}
              onChange={(event) => set('contactTitle', event.target.value)}
            />
            <Input
              type="email"
              title={t('layout.gtm-field-contact-email')}
              aria-label={t('layout.gtm-field-contact-email')}
              optional
              value={form.contactEmail}
              onChange={(event) => set('contactEmail', event.target.value)}
              autoComplete="off"
            />
            <div className="flex flex-col gap-ds-4">
              <span
                id="gtm-seniority-label"
                className="text-ds-text-meta font-bold text-ds-ink-default-default"
              >
                {t('layout.gtm-field-seniority')}
              </span>
              <Select
                value={form.seniority}
                onValueChange={(value) => set('seniority', value as Seniority)}
              >
                <SelectTrigger
                  variant="secondary"
                  aria-labelledby="gtm-seniority-label"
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
            </div>
            {/* Text, not a link: leaving the dialog loses what was typed. */}
            {searchConfigured === false ? (
              <DsText
                as="p"
                role="meta"
                className="m-0 text-ds-ink-muted-default"
              >
                {t('layout.gtm-research-no-search')}
              </DsText>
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
            form="gtm-research-form"
            variant="primary"
            disabled={!valid || submitting}
          >
            {submitting
              ? t('layout.gtm-research-starting')
              : t('layout.gtm-research-submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

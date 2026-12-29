// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

/**
 * The in-place form for editing a pending review item (Phase 4.5). It edits
 * only the fields a person may change; the Brain builds the edited output
 * from the original and checks it again.
 */

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Trash2 } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  Claim,
  EditOutput,
  Paragraph,
  ResearchBrief,
  ReviewItemView,
} from '../types';

type Email = { subject: string | null; body: string; claim_ids: string[] };

/** The editable fields of the view's current output. */
export function editableOutput(view: ReviewItemView): EditOutput {
  if (view.draft) {
    const { subject, body, claim_ids } = view.draft;
    return { draft: { subject, body, claim_ids } };
  }
  if (view.sequence) {
    return {
      sequence: {
        emails: view.sequence.emails.map(({ subject, body, claim_ids }) => ({
          subject,
          body,
          claim_ids,
        })),
      },
    };
  }
  if (view.battlecard) {
    const card = view.battlecard;
    return {
      battlecard: {
        overview: card.overview,
        products_and_pricing: card.products_and_pricing,
        who_they_sell_to: card.who_they_sell_to,
        positioning: card.positioning,
        objections: card.objections,
      },
    };
  }
  if (view.launch_kit) {
    const { email, one_pager, slides } = view.launch_kit;
    return { launch_kit: { email, one_pager, slides } };
  }
  if (view.digest) return { digest: { summary: view.digest.summary } };
  return {};
}

/** Paths of required text fields left empty, in form order. */
export function emptyFields(output: EditOutput, hasSubject: boolean): string[] {
  const empty: string[] = [];
  const need = (value: string | null | undefined, path: string) => {
    if (!value?.trim()) empty.push(path);
  };
  if (output.draft) {
    if (hasSubject) need(output.draft.subject, 'subject');
    need(output.draft.body, 'body');
  }
  output.sequence?.emails.forEach((email, n) => {
    if (hasSubject) need(email.subject, `emails.${n}.subject`);
    need(email.body, `emails.${n}.body`);
  });
  if (output.battlecard) {
    output.battlecard.positioning.forEach((point, n) =>
      need(point.text, `positioning.${n}.text`)
    );
    output.battlecard.objections.forEach((item, n) => {
      need(item.objection, `objections.${n}.objection`);
      need(item.answer, `objections.${n}.answer`);
    });
  }
  if (output.launch_kit) {
    const kit = output.launch_kit;
    need(kit.email.subject, 'email.subject');
    need(kit.email.body, 'email.body');
    need(kit.one_pager.title, 'one_pager.title');
    kit.one_pager.paragraphs.forEach((p, n) =>
      need(p.text, `one_pager.paragraphs.${n}.text`)
    );
    kit.slides.forEach((slide, n) => {
      need(slide.title, `slides.${n}.title`);
      slide.bullets.forEach((b, m) =>
        need(b.text, `slides.${n}.bullets.${m}.text`)
      );
    });
  }
  if (output.digest) need(output.digest.summary, 'summary');
  return empty;
}

export interface EditFormProps {
  view: ReviewItemView;
  value: EditOutput;
  onChange: (value: EditOutput) => void;
  /** Paths of fields shown as empty after a save was tried. */
  invalid: string[];
  /** Prefix for field ids, so a path can be focused: `${idPrefix}-${path}`. */
  idPrefix: string;
}

export default function EditForm({
  view,
  value,
  onChange,
  invalid,
  idPrefix,
}: EditFormProps) {
  const { t } = useTranslation();
  const brief = view.brief;
  const claims = brief?.claims ?? [];
  const field = (path: string) => ({
    id: `${idPrefix}-${path}`,
    invalid: invalid.includes(path),
  });
  const focus = (path: string) =>
    // After React renders the list without the removed item.
    requestAnimationFrame(() =>
      document.getElementById(`${idPrefix}-${path}`)?.focus()
    );

  if (value.digest) {
    return (
      <TextField
        {...field('summary')}
        label={t('layout.gtm-field-summary')}
        multiline
        value={value.digest.summary}
        onChange={(summary) => onChange({ digest: { summary } })}
      />
    );
  }

  if (value.draft) {
    const draft = value.draft;
    return (
      <EmailFields
        email={draft}
        hasSubject={view.draft?.channel === 'email'}
        claims={claims}
        field={field}
        prefix=""
        onChange={(email) => onChange({ draft: email })}
      />
    );
  }

  if (value.sequence) {
    const emails = value.sequence.emails;
    const days = view.sequence?.emails.map((email) => email.day) ?? [];
    return (
      <div className="flex flex-col gap-ds-16">
        {emails.map((email, n) => (
          <Group key={n} title={t('layout.gtm-sequence-day', { day: days[n] })}>
            <EmailFields
              email={email}
              hasSubject={view.sequence?.emails[n]?.channel === 'email'}
              claims={claims}
              field={field}
              prefix={`emails.${n}.`}
              onChange={(next) =>
                onChange({
                  sequence: {
                    emails: emails.map((e, i) => (i === n ? next : e)),
                  },
                })
              }
            />
          </Group>
        ))}
      </div>
    );
  }

  if (value.battlecard) {
    const card = value.battlecard;
    const set = (patch: Partial<typeof card>) =>
      onChange({ battlecard: { ...card, ...patch } });
    const sections = [
      ['overview', 'layout.gtm-battlecard-overview'],
      ['products_and_pricing', 'layout.gtm-battlecard-products'],
      ['who_they_sell_to', 'layout.gtm-battlecard-audience'],
    ] as const;
    return (
      <div className="flex flex-col gap-ds-16">
        {sections.map(([key, label]) => (
          <Group key={key} title={t(label)}>
            {card[key].length === 0 ? (
              <DsText role="base" className="m-0 text-ds-ink-muted-default">
                {t('layout.gtm-battlecard-nothing-found')}
              </DsText>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-ds-8 p-0">
                {card[key].map((claimId, n) => (
                  <li key={claimId} className="flex items-start gap-ds-8">
                    <DsText role="base" className="m-0 min-w-0 flex-1">
                      {claimText(brief, claimId)}
                    </DsText>
                    <RemoveButton
                      label={t('layout.gtm-remove-claim-from', {
                        section: t(label),
                      })}
                      onClick={() => {
                        set({
                          [key]: card[key].filter((id) => id !== claimId),
                        });
                        const next = card[key][n + 1] ?? card[key][n - 1];
                        if (next) focus(`${key}.${next}.remove`);
                      }}
                      id={`${idPrefix}-${key}.${claimId}.remove`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Group>
        ))}
        <Group title={t('layout.gtm-battlecard-changes')}>
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {(brief?.signals?.length ?? 0) > 0
              ? brief?.signals?.map((signal) => signal.summary).join(' · ')
              : t('layout.gtm-battlecard-nothing-found')}
          </DsText>
        </Group>
        <Group title={t('layout.gtm-offer-checked-against')}>
          <DsText role="base" className="m-0 whitespace-pre-wrap">
            {view.battlecard?.offer}
          </DsText>
        </Group>
        <Group title={t('layout.gtm-battlecard-positioning')}>
          {card.positioning.map((point, n) => (
            <Item
              key={n}
              removeLabel={t('layout.gtm-remove-point', { number: n + 1 })}
              onRemove={() => {
                set({
                  positioning: card.positioning.filter((_, i) => i !== n),
                });
                focus(
                  n + 1 < card.positioning.length
                    ? `positioning.${n}.text`
                    : 'positioning.add'
                );
              }}
            >
              <TextField
                {...field(`positioning.${n}.text`)}
                label={t('layout.gtm-field-point', { number: n + 1 })}
                multiline
                value={point.text}
                onChange={(text) =>
                  set({
                    positioning: card.positioning.map((p, i) =>
                      i === n ? { ...p, text } : p
                    ),
                  })
                }
              />
              <TextField
                {...field(`positioning.${n}.offer_quote`)}
                label={t('layout.gtm-field-offer-quote')}
                optional
                value={point.offer_quote}
                onChange={(offer_quote) =>
                  set({
                    positioning: card.positioning.map((p, i) =>
                      i === n ? { ...p, offer_quote } : p
                    ),
                  })
                }
              />
              <ClaimPicker
                claims={claims}
                selected={point.claim_ids}
                onChange={(claim_ids) =>
                  set({
                    positioning: card.positioning.map((p, i) =>
                      i === n ? { ...p, claim_ids } : p
                    ),
                  })
                }
              />
            </Item>
          ))}
          <AddButton
            id={`${idPrefix}-positioning.add`}
            label={t('layout.gtm-add-point')}
            onClick={() => {
              set({
                positioning: [
                  ...card.positioning,
                  { text: '', claim_ids: [], offer_quote: '' },
                ],
              });
              focus(`positioning.${card.positioning.length}.text`);
            }}
          />
        </Group>
        <Group title={t('layout.gtm-battlecard-objections')}>
          {card.objections.map((item, n) => {
            const update = (patch: Partial<typeof item>) =>
              set({
                objections: card.objections.map((o, i) =>
                  i === n ? { ...o, ...patch } : o
                ),
              });
            return (
              <Item
                key={n}
                removeLabel={t('layout.gtm-remove-objection', {
                  number: n + 1,
                })}
                onRemove={() => {
                  set({
                    objections: card.objections.filter((_, i) => i !== n),
                  });
                  focus(
                    n + 1 < card.objections.length
                      ? `objections.${n}.objection`
                      : 'objections.add'
                  );
                }}
              >
                <TextField
                  {...field(`objections.${n}.objection`)}
                  label={t('layout.gtm-field-objection', { number: n + 1 })}
                  multiline
                  value={item.objection}
                  onChange={(objection) => update({ objection })}
                />
                <TextField
                  {...field(`objections.${n}.answer`)}
                  label={t('layout.gtm-battlecard-answer')}
                  multiline
                  value={item.answer}
                  onChange={(answer) => update({ answer })}
                />
                <TextField
                  {...field(`objections.${n}.offer_quote`)}
                  label={t('layout.gtm-field-offer-quote')}
                  optional
                  value={item.offer_quote}
                  onChange={(offer_quote) => update({ offer_quote })}
                />
                <ClaimPicker
                  claims={claims}
                  selected={item.claim_ids}
                  onChange={(claim_ids) => update({ claim_ids })}
                />
              </Item>
            );
          })}
          <AddButton
            id={`${idPrefix}-objections.add`}
            label={t('layout.gtm-add-objection')}
            onClick={() => {
              set({
                objections: [
                  ...card.objections,
                  { objection: '', answer: '', claim_ids: [], offer_quote: '' },
                ],
              });
              focus(`objections.${card.objections.length}.objection`);
            }}
          />
        </Group>
      </div>
    );
  }

  if (value.launch_kit) {
    const kit = value.launch_kit;
    const set = (patch: Partial<typeof kit>) =>
      onChange({ launch_kit: { ...kit, ...patch } });
    const paragraphs = kit.one_pager.paragraphs;
    const setParagraphs = (next: Paragraph[]) =>
      set({ one_pager: { ...kit.one_pager, paragraphs: next } });
    return (
      <div className="flex flex-col gap-ds-16">
        <Group title={t('layout.gtm-launch-email-title')}>
          <EmailFields
            email={kit.email}
            hasSubject
            claims={claims}
            field={field}
            prefix="email."
            onChange={(email) =>
              set({ email: { ...email, subject: email.subject ?? '' } })
            }
          />
        </Group>
        <Group title={t('layout.gtm-one-pager-title')}>
          <TextField
            {...field('one_pager.title')}
            label={t('layout.gtm-field-title')}
            value={kit.one_pager.title}
            onChange={(title) =>
              set({ one_pager: { ...kit.one_pager, title } })
            }
          />
          {paragraphs.map((paragraph, n) => (
            <Item
              key={n}
              removeLabel={t('layout.gtm-remove-paragraph', { number: n + 1 })}
              onRemove={() => {
                setParagraphs(paragraphs.filter((_, i) => i !== n));
                focus(
                  n + 1 < paragraphs.length
                    ? `one_pager.paragraphs.${n}.text`
                    : 'one_pager.add'
                );
              }}
            >
              <PieceFields
                piece={paragraph}
                path={`one_pager.paragraphs.${n}.text`}
                label={t('layout.gtm-field-paragraph', { number: n + 1 })}
                multiline
                claims={claims}
                field={field}
                onChange={(next) =>
                  setParagraphs(paragraphs.map((p, i) => (i === n ? next : p)))
                }
              />
            </Item>
          ))}
          <AddButton
            id={`${idPrefix}-one_pager.add`}
            label={t('layout.gtm-add-paragraph')}
            onClick={() => {
              setParagraphs([...paragraphs, { text: '', claim_ids: [] }]);
              focus(`one_pager.paragraphs.${paragraphs.length}.text`);
            }}
          />
        </Group>
        <Group title={t('layout.gtm-slides-title')}>
          {kit.slides.map((slide, n) => {
            const setSlide = (patch: Partial<typeof slide>) =>
              set({
                slides: kit.slides.map((s, i) =>
                  i === n ? { ...s, ...patch } : s
                ),
              });
            return (
              <Item
                key={n}
                heading={t('layout.gtm-field-slide', { number: n + 1 })}
                removeLabel={t('layout.gtm-remove-slide', { number: n + 1 })}
                onRemove={() => {
                  set({ slides: kit.slides.filter((_, i) => i !== n) });
                  focus(
                    n + 1 < kit.slides.length
                      ? `slides.${n}.title`
                      : 'slides.add'
                  );
                }}
              >
                <TextField
                  {...field(`slides.${n}.title`)}
                  label={t('layout.gtm-field-title')}
                  value={slide.title}
                  onChange={(title) => setSlide({ title })}
                />
                {slide.bullets.map((bullet, m) => (
                  <Item
                    key={m}
                    removeLabel={t('layout.gtm-remove-bullet', {
                      number: m + 1,
                    })}
                    onRemove={() => {
                      setSlide({
                        bullets: slide.bullets.filter((_, i) => i !== m),
                      });
                      focus(
                        m + 1 < slide.bullets.length
                          ? `slides.${n}.bullets.${m}.text`
                          : `slides.${n}.add`
                      );
                    }}
                  >
                    <PieceFields
                      piece={bullet}
                      path={`slides.${n}.bullets.${m}.text`}
                      label={t('layout.gtm-field-bullet', { number: m + 1 })}
                      claims={claims}
                      field={field}
                      onChange={(next) =>
                        setSlide({
                          bullets: slide.bullets.map((b, i) =>
                            i === m ? next : b
                          ),
                        })
                      }
                    />
                  </Item>
                ))}
                <AddButton
                  id={`${idPrefix}-slides.${n}.add`}
                  label={t('layout.gtm-add-bullet')}
                  onClick={() => {
                    setSlide({
                      bullets: [...slide.bullets, { text: '', claim_ids: [] }],
                    });
                    focus(`slides.${n}.bullets.${slide.bullets.length}.text`);
                  }}
                />
              </Item>
            );
          })}
          <AddButton
            id={`${idPrefix}-slides.add`}
            label={t('layout.gtm-add-slide')}
            onClick={() => {
              set({ slides: [...kit.slides, { title: '', bullets: [] }] });
              focus(`slides.${kit.slides.length}.title`);
            }}
          />
        </Group>
      </div>
    );
  }
  return null;
}

function claimText(brief: ResearchBrief | null, id: string): string {
  return brief?.claims.find((claim) => claim.id === id)?.text ?? id;
}

type FieldProps = (path: string) => { id: string; invalid: boolean };

function EmailFields({
  email,
  hasSubject,
  claims,
  field,
  prefix,
  onChange,
}: {
  email: Email;
  hasSubject: boolean;
  claims: Claim[];
  field: FieldProps;
  prefix: string;
  onChange: (email: Email) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-ds-12">
      {hasSubject ? (
        <TextField
          {...field(`${prefix}subject`)}
          label={t('layout.gtm-field-subject')}
          value={email.subject ?? ''}
          onChange={(subject) => onChange({ ...email, subject })}
        />
      ) : null}
      <TextField
        {...field(`${prefix}body`)}
        label={t('layout.gtm-field-body')}
        multiline
        value={email.body}
        onChange={(body) => onChange({ ...email, body })}
      />
      <ClaimPicker
        claims={claims}
        selected={email.claim_ids}
        onChange={(claim_ids) => onChange({ ...email, claim_ids })}
      />
    </div>
  );
}

function PieceFields({
  piece,
  path,
  label,
  multiline = false,
  claims,
  field,
  onChange,
}: {
  piece: Paragraph;
  path: string;
  label: string;
  multiline?: boolean;
  claims: Claim[];
  field: FieldProps;
  onChange: (piece: Paragraph) => void;
}) {
  return (
    <>
      <TextField
        {...field(path)}
        label={label}
        multiline={multiline}
        value={piece.text}
        onChange={(text) => onChange({ ...piece, text })}
      />
      <ClaimPicker
        claims={claims}
        selected={piece.claim_ids}
        onChange={(claim_ids) => onChange({ ...piece, claim_ids })}
      />
    </>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  invalid,
  multiline = false,
  optional = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  multiline?: boolean;
  /** An Offer quote may be empty (E-15 lists the fields that may not). */
  optional?: boolean;
}) {
  const { t } = useTranslation();
  const errorId = `${id}-error`;
  const shared = {
    id,
    title: label,
    'aria-label': label,
    required: !optional,
    state: invalid ? ('error' as const) : ('default' as const),
    'aria-invalid': invalid || undefined,
    'aria-describedby': invalid ? errorId : undefined,
    value,
  };
  return (
    <div className="flex flex-col gap-ds-4">
      {multiline ? (
        <Textarea
          {...shared}
          variant="outlined"
          className="field-sizing-content"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          {...shared}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          // Enter in a single-line field never saves the edit.
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
        />
      )}
      {invalid ? (
        <DsText
          id={errorId}
          role="meta"
          className="m-0 text-ds-text-status-error-strong-default"
        >
          {t('layout.gtm-input-required', { label })}
        </DsText>
      ) : null}
    </div>
  );
}

/**
 * "Claims used: n", expanding to one checkbox per supported claim. A claim
 * with no source is listed only while the piece still uses it, marked
 * "No source", so it can be unticked but never added (E-5).
 */
function ClaimPicker({
  claims,
  selected,
  onChange,
}: {
  claims: Claim[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // Claims without a source the piece used when the list opened. They stay
  // listed while it is open, so unticking one doesn't move the list.
  const [kept, setKept] = useState<string[]>([]);
  const listId = useId();
  const known = new Set(claims.map((claim) => claim.id));
  const options: { claim: Claim; supported: boolean }[] = [
    ...claims
      .filter((claim) => claim.source_ids.length > 0 || kept.includes(claim.id))
      .map((claim) => ({ claim, supported: claim.source_ids.length > 0 })),
    // An id the brief doesn't have at all.
    ...kept
      .filter((id) => !known.has(id))
      .map((id) => ({
        claim: { id, text: id, source_ids: [] },
        supported: false,
      })),
  ];
  return (
    <div className="flex flex-col gap-ds-8">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          if (!open) {
            const supported = new Set(
              claims
                .filter((claim) => claim.source_ids.length > 0)
                .map((claim) => claim.id)
            );
            setKept(selected.filter((id) => !supported.has(id)));
          }
          setOpen(!open);
        }}
      >
        {t('layout.gtm-draft-claims-used', { count: selected.length })}
      </Button>
      {open ? (
        <ul id={listId} className="m-0 flex list-none flex-col gap-ds-8 p-0">
          {options.map(({ claim, supported }) => {
            const checkboxId = `${listId}-${claim.id}`;
            return (
              <li key={claim.id} className="flex items-start gap-ds-8">
                <Checkbox
                  id={checkboxId}
                  checked={selected.includes(claim.id)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked === true
                        ? [...selected, claim.id]
                        : selected.filter((id) => id !== claim.id)
                    )
                  }
                />
                <label htmlFor={checkboxId} className="min-w-0 flex-1">
                  <DsText role="base" className="m-0">
                    {claim.text}
                  </DsText>
                  {supported ? null : (
                    <DsText
                      role="meta"
                      className="m-0 text-ds-ink-muted-default"
                    >
                      {t('layout.gtm-claim-unsupported')}
                    </DsText>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-ds-12 border-x-0 border-y-0 p-0">
      <legend className="mb-ds-8 p-0">
        <DsText as="span" role="base" weight="semibold">
          {title}
        </DsText>
      </legend>
      {children}
    </fieldset>
  );
}

function Item({
  heading,
  removeLabel,
  onRemove,
  children,
}: {
  heading?: string;
  removeLabel: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-ds-8">
      <div className="flex min-w-0 flex-1 flex-col gap-ds-12">
        {heading ? (
          <DsText role="base" weight="semibold" className="m-0">
            {heading}
          </DsText>
        ) : null}
        {children}
      </div>
      <RemoveButton label={removeLabel} onClick={onRemove} />
    </div>
  );
}

function RemoveButton({
  label,
  onClick,
  id,
}: {
  label: string;
  onClick: () => void;
  id?: string;
}) {
  return (
    <Button
      id={id}
      type="button"
      variant="ghost"
      size="sm"
      buttonContent="icon-only"
      aria-label={label}
      onClick={onClick}
    >
      <DsIcon icon={Trash2} />
    </Button>
  );
}

function AddButton({
  id,
  label,
  onClick,
}: {
  id: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      id={id}
      type="button"
      variant="ghost"
      size="sm"
      className="self-start"
      onClick={onClick}
    >
      <DsIcon icon={Plus} />
      {label}
    </Button>
  );
}

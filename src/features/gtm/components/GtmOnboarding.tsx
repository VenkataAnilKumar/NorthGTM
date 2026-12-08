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

import { ModelConfigurationDialog } from '@/components/Settings/Models/ModelConfigurationDialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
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
import { Tag } from '@/components/ui/tag';
import { providerDefinition } from '@/lib/configuredModels';
import { isPlaceholderSpaceNameStatic } from '@/service/orchestration/spaceLabel';
import { openSettings } from '@/store/settingsStore';
import type { Space } from '@/store/spaceStore';
import { Rocket } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { accountDomain } from '../accounts';
import { gtmErrorMessage, type GtmApiError } from '../api';
import { researchFormFromRun, type ResearchAccountForm } from '../hooks';
import {
  GTM_MODEL_PROVIDERS,
  ONBOARDING_STEP_COUNT,
  onboardingProgress,
  useCreateGtmSpace,
  useGtmModel,
  type OnboardingStep,
} from '../onboarding';
import type { RunRecord, SpaceSettingsRecord } from '../types';
import { RunStatusTag } from './Evidence';
import GtmSpaceSettings from './GtmSpaceSettings';
import { RunStateAnnouncer } from './RunActivity';

/** The model offered first: a local model, which needs no key. */
const DEFAULT_PROVIDER_ID = 'ollama';

interface GtmOnboardingProps {
  /** The current GTM Space; null until one is set up. */
  space: Space | null;
  /** The current Space's GTM settings, as GTM loaded them. */
  settings: {
    data: SpaceSettingsRecord | null;
    loading: boolean;
    error: GtmApiError | null;
    reload: () => Promise<void>;
  };
  /** The Space's runs. */
  runs: RunRecord[];
  /** False until the first runs response arrives. */
  runsReady: boolean;
  /** Open the Research account dialog. */
  /** With the form of the run being researched again, if any. */
  onStartResearch: (prefill?: ResearchAccountForm) => void;
  onSkip: () => void;
  /** Setup is finished; open Review or the account's brief. */
  onFinish: (destination: { review: true } | { account: string }) => void;
}

/**
 * GTM setup on Home: a model, the Space's GTM basics, then a first account's
 * research, ending at its brief and the draft in Review. Each step reads what
 * is already set up, so setup resumes where it left off. Nothing here is a
 * gate: **Skip for now** and the sidebar stay available throughout.
 */
export default function GtmOnboarding({
  space,
  settings,
  runs,
  runsReady,
  onStartResearch,
  onSkip,
  onFinish,
}: GtmOnboardingProps) {
  const { t } = useTranslation();
  const model = useGtmModel();
  // Settings still held for a Space that is no longer current don't count.
  const spaceSettings =
    space && settings.data?.space_id === space.id ? settings.data : null;
  const progress = onboardingProgress({
    hasModel: Boolean(model.provider),
    settings: spaceSettings,
    runs,
  });
  // Until the model and the Space's settings have loaded, the current step
  // is not known yet.
  const known = !model.loading && !(space && settings.loading);
  const titleId = useId();
  const step1Heading = useRef<HTMLHeadingElement>(null);
  const step2Heading = useRef<HTMLHeadingElement>(null);
  const step3Heading = useRef<HTMLHeadingElement>(null);
  const currentStep = progress.current;

  // When a step is finished, its controls go away: focus moves to the
  // heading of the step that is now current, so keyboard users keep their
  // place. Loading what is already set up moves nothing: the first known
  // step is the starting point.
  const shownStep = useRef<OnboardingStep | null>(null);
  useEffect(() => {
    if (!known) return;
    const before = shownStep.current;
    shownStep.current = currentStep;
    if (before !== null && currentStep > before) {
      const heading = [step1Heading, step2Heading, step3Heading][
        currentStep - 1
      ];
      heading.current?.focus();
    }
  }, [known, currentStep]);

  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col overflow-y-auto px-ds-page-gutter py-ds-24">
      <RunStateAnnouncer runs={runs} ready={runsReady} />
      <section
        aria-labelledby={titleId}
        className="flex flex-col gap-ds-stack-section"
      >
        <div className="flex flex-wrap items-center gap-ds-stack-related">
          <DsIcon
            icon={Rocket}
            recipe="illustration"
            illustrationSize={32}
            aria-hidden
            className="text-ds-ink-muted-default"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-ds-2">
            <DsText as="h2" id={titleId} role="section" weight="semibold">
              {t('layout.gtm-onboarding-title')}
            </DsText>
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-onboarding-step', {
                step: progress.current,
                total: ONBOARDING_STEP_COUNT,
              })}
            </DsText>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
            {t('layout.gtm-onboarding-skip')}
          </Button>
        </div>
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-onboarding-description')}
        </DsText>

        <ol className="m-0 flex list-none flex-col gap-ds-stack-related p-0">
          <Step
            number={1}
            title={t('layout.gtm-onboarding-model')}
            done={progress.modelDone}
            current={progress.current === 1}
            headingRef={step1Heading}
          >
            <ModelStep model={model} />
          </Step>
          <Step
            number={2}
            title={t('layout.gtm-onboarding-space')}
            done={progress.spaceDone}
            current={progress.current === 2}
            headingRef={step2Heading}
          >
            <SpaceStep
              space={space}
              settings={settings}
              settingsData={spaceSettings}
              done={progress.spaceDone}
              onCreated={() => step2Heading.current?.focus()}
            />
          </Step>
          <Step
            number={3}
            title={t('layout.gtm-onboarding-first-account')}
            done={progress.researchDone}
            current={progress.current === 3}
            headingRef={step3Heading}
          >
            <ResearchStep
              hasModel={progress.modelDone}
              modelLoading={model.loading}
              run={progress.run}
              onStartResearch={onStartResearch}
              onFinish={onFinish}
            />
          </Step>
        </ol>
      </section>
    </div>
  );
}

/** One numbered step: its heading, whether it is done, and its controls. */
function Step({
  number,
  title,
  done,
  current,
  headingRef,
  children,
}: {
  number: OnboardingStep;
  title: string;
  done: boolean;
  current: boolean;
  headingRef: RefObject<HTMLHeadingElement>;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <li aria-current={current ? 'step' : undefined}>
      <Card className="flex flex-col gap-ds-stack-related p-ds-card-inset">
        <div className="flex flex-wrap items-center gap-ds-stack-related">
          {/* DsText does not forward refs, so the focusable heading wraps it. */}
          <h3
            ref={headingRef}
            tabIndex={-1}
            className="m-0 min-w-0 flex-1 outline-none"
          >
            <DsText as="span" role="title" weight="semibold">
              {t('layout.gtm-onboarding-step-title', { number, title })}
            </DsText>
          </h3>
          {done ? (
            <Tag
              size="xs"
              variant="primary"
              emphasis="default"
              tone="success"
              text={t('layout.gtm-onboarding-done')}
            />
          ) : null}
        </div>
        {children}
      </Card>
    </li>
  );
}

function RetryAlert({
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

/** Step 1: the model GTM runs on, set up in place or in Settings → Models. */
function ModelStep({ model }: { model: ReturnType<typeof useGtmModel> }) {
  const { t } = useTranslation();
  const ids = useId();
  const [providerId, setProviderId] = useState(DEFAULT_PROVIDER_ID);
  const [configuring, setConfiguring] = useState(false);

  if (model.loading && !model.provider) {
    return (
      <div role="status" aria-label={t('layout.gtm-onboarding-model-loading')}>
        <Skeleton className="h-ds-control-md w-full" />
      </div>
    );
  }
  if (model.provider) {
    return (
      <DsText role="base" className="m-0 min-w-0 break-words">
        {t('layout.gtm-onboarding-model-connected', { model: model.label })}
      </DsText>
    );
  }

  const triggerId = `${ids}-provider`;
  return (
    <div className="flex flex-col gap-ds-stack-related">
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-onboarding-model-body')}
      </DsText>
      {model.error ? (
        <RetryAlert
          message={t('layout.gtm-onboarding-model-error')}
          onRetry={() => void model.refresh()}
        />
      ) : model.invalidOnly ? (
        <Alert tone="warning" role="note">
          <AlertDescription>
            {t('layout.gtm-onboarding-model-invalid')}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-ds-4">
        <Label
          htmlFor={triggerId}
          className="font-bold text-ds-ink-default-default"
        >
          {t('layout.gtm-onboarding-model-provider')}
        </Label>
        {/* Field, then its action: neither squeezes the other when narrow. */}
        <div className="flex flex-col items-start gap-ds-control-gap">
          <div className="w-full min-w-0">
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger id={triggerId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent fitTrigger>
                <SelectGroup>
                  {GTM_MODEL_PROVIDERS.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.id === DEFAULT_PROVIDER_ID
                        ? t('layout.gtm-onboarding-model-local', {
                            name: provider.name,
                          })
                        : provider.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <Button
            // The model dialog returns focus to this id when it closes.
            id="add-model-provider"
            type="button"
            variant="primary"
            onClick={() => setConfiguring(true)}
          >
            {t('layout.gtm-onboarding-model-set-up')}
          </Button>
        </div>
      </div>
      <div>
        <Button
          type="button"
          variant="text"
          size="sm"
          onClick={() => openSettings('models')}
        >
          {t('layout.gtm-onboarding-model-settings')}
        </Button>
      </div>
      {configuring ? (
        <ModelConfigurationDialog
          key={providerId}
          provider={providerDefinition(providerId)}
          onClose={() => {
            setConfiguring(false);
            void model.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

/** Step 2: a Space for GTM work, and who it writes to and what it offers. */
function SpaceStep({
  space,
  settings,
  settingsData,
  done,
  onCreated,
}: {
  space: Space | null;
  settings: GtmOnboardingProps['settings'];
  /** The current Space's settings, or null. */
  settingsData: SpaceSettingsRecord | null;
  done: boolean;
  onCreated: () => void;
}) {
  const { t } = useTranslation();
  const createSpace = useCreateGtmSpace();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameNoteId = useId();
  const spaceName = space?.name.trim() || t('layout.spaces-untitled');

  if (done && settingsData) {
    return (
      <DsText role="base" className="m-0 min-w-0 break-words">
        {t('layout.gtm-onboarding-space-done', {
          space: spaceName,
          persona: settingsData.icp.persona,
        })}
      </DsText>
    );
  }

  if (!space) {
    // GTM lists no blank Space with a placeholder name ("Untitled Space").
    // An empty field isn't an error yet; Create stays disabled until typed.
    const trimmedName = name.trim();
    const placeholder =
      trimmedName !== '' && isPlaceholderSpaceNameStatic(trimmedName);
    const submit = async (event: FormEvent) => {
      event.preventDefault();
      if (!name.trim() || placeholder || creating) return;
      setCreating(true);
      setError(null);
      try {
        await createSpace(name);
        setName('');
        onCreated();
      } catch (caught) {
        setError(
          t('layout.gtm-onboarding-space-create-failed', {
            message: gtmErrorMessage(caught),
          })
        );
      } finally {
        setCreating(false);
      }
    };
    return (
      <form
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-ds-stack-related"
      >
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-onboarding-space-body')}
        </DsText>
        <div className="flex flex-col items-start gap-ds-control-gap">
          <div className="w-full min-w-0">
            <Input
              title={t('layout.gtm-onboarding-space-name')}
              aria-label={t('layout.gtm-onboarding-space-name')}
              required
              value={name}
              maxLength={100}
              disabled={creating}
              placeholder={t('layout.gtm-onboarding-space-name-placeholder')}
              state={placeholder ? 'error' : 'default'}
              aria-invalid={placeholder}
              aria-describedby={placeholder ? nameNoteId : undefined}
              onChange={(event) => setName(event.target.value)}
            />
            {placeholder ? (
              <DsText
                as="p"
                id={nameNoteId}
                role="meta"
                className={`m-0 mt-ds-4 ${formFieldNoteTextClassName('error')}`}
              >
                {t('layout.gtm-onboarding-space-name-taken')}
              </DsText>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="primary"
            disabled={!name.trim() || placeholder || creating}
          >
            {creating
              ? t('layout.gtm-onboarding-space-creating')
              : t('layout.gtm-onboarding-space-create')}
          </Button>
        </div>
        {error ? (
          <Alert tone="error" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-ds-stack-related">
      <DsText role="base" className="m-0 min-w-0 break-words">
        {t('layout.gtm-onboarding-space-current', { space: spaceName })}
      </DsText>
      {/* The Space's own GTM form, limited to the basics. */}
      <GtmSpaceSettings
        key={space.id}
        spaceId={space.id}
        variant="basics"
        groupHeadingLevel="h4"
        onSaved={() => void settings.reload()}
      />
    </div>
  );
}

/** Step 3: research a first account and open its brief and draft. */
function ResearchStep({
  hasModel,
  modelLoading,
  run,
  onStartResearch,
  onFinish,
}: {
  hasModel: boolean;
  modelLoading: boolean;
  run: RunRecord | null;
  /** With the form of the run being researched again, if any. */
  onStartResearch: (prefill?: ResearchAccountForm) => void;
  onFinish: GtmOnboardingProps['onFinish'];
}) {
  const { t } = useTranslation();
  const blockedId = useId();
  const domain = run ? accountDomain(run) : '';

  if (run && run.state === 'completed') {
    return (
      <div className="flex flex-col gap-ds-stack-related">
        <RunLine run={run} domain={domain} />
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-onboarding-research-done')}
        </DsText>
        <div className="flex flex-wrap items-center gap-ds-control-gap">
          <Button
            type="button"
            variant="primary"
            onClick={() => onFinish({ review: true })}
          >
            {t('layout.gtm-home-open-review')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onFinish({ account: domain })}
          >
            {t('layout.gtm-onboarding-open-brief')}
          </Button>
        </div>
      </div>
    );
  }

  if (run && run.state === 'running') {
    return (
      <div className="flex flex-col gap-ds-stack-related">
        <RunLine run={run} domain={domain} />
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-onboarding-research-running')}
        </DsText>
      </div>
    );
  }

  const blocked = !hasModel && !modelLoading;
  return (
    <div className="flex flex-col gap-ds-stack-related">
      {run ? (
        <>
          <RunLine run={run} domain={domain} />
          {run.state === 'failed' ? (
            <Alert tone="error">
              <AlertDescription>
                {t('layout.gtm-onboarding-research-failed', {
                  message: run.result?.reason ?? run.error ?? '',
                })}
              </AlertDescription>
            </Alert>
          ) : null}
        </>
      ) : (
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-onboarding-research-body')}
        </DsText>
      )}
      <div className="flex flex-wrap items-center gap-ds-control-gap">
        <Button
          type="button"
          variant="primary"
          disabled={!hasModel}
          aria-describedby={blocked ? blockedId : undefined}
          onClick={() =>
            run ? onStartResearch(researchFormFromRun(run)) : onStartResearch()
          }
        >
          {run
            ? t('layout.gtm-onboarding-research-again')
            : t('layout.gtm-research-account')}
        </Button>
        {blocked ? (
          <DsText
            as="p"
            id={blockedId}
            role="base"
            className="m-0 text-ds-ink-muted-default"
          >
            {t('layout.gtm-onboarding-research-blocked')}
          </DsText>
        ) : null}
      </div>
    </div>
  );
}

function RunLine({ run, domain }: { run: RunRecord; domain: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-ds-12 gap-y-ds-4">
      <DsText
        role="base"
        weight="medium"
        className="max-w-full min-w-0 truncate"
        title={domain}
      >
        {domain}
      </DsText>
      <RunStatusTag state={run.state} />
    </div>
  );
}

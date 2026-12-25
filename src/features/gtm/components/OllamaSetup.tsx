// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { checkAndSaveModel } from '@/components/Settings/Models/checkAndSaveModel';
import {
  getDefaultLocalEndpoint,
  OLLAMA_PROVIDER_ID,
} from '@/components/Settings/Models/localModels';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useHost } from '@/host';
import { listLocalOllamaModels } from '@/service/ollama';
import { ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { usePoll } from '../campaigns';
import { CopyButton, CopyFailed, useCopy } from './CopyButton';

const RECOMMENDED_MODEL = 'qwen2.5:7b';
const PULL_COMMAND = `ollama pull ${RECOMMENDED_MODEL}`;
const DOWNLOAD_URL = 'https://ollama.com/download';
const CHECK_EVERY_MS = 5000;

/** Undefined until the first check answers; null while Ollama doesn't. */
function useOllamaModels(): string[] | null | undefined {
  const [models, setModels] = useState<string[] | null>();
  const load = useCallback(
    async () => setModels(await listLocalOllamaModels()),
    []
  );
  useEffect(() => {
    void load();
  }, [load]);
  usePoll(load, true, CHECK_EVERY_MS);
  return models;
}

/** What to do next to run GTM on Ollama, from its download to a saved model. */
export function OllamaSetup({
  onSaved,
  onUseAnotherAddress,
}: {
  onSaved: () => void;
  onUseAnotherAddress: () => void;
}) {
  const { t } = useTranslation();
  const host = useHost();
  const ubuntu = host?.electronAPI?.getPlatform?.() === 'linux';
  const models = useOllamaModels();
  const copying = useCopy();
  const commandId = useId();

  return (
    <div className="flex flex-col items-start gap-ds-stack-related">
      <div role="status">
        <DsText role="base" className="m-0">
          {models === undefined ? (
            t('layout.gtm-ollama-checking')
          ) : models === null ? (
            t('layout.gtm-ollama-stopped')
          ) : models.length === 0 ? (
            <Trans
              i18nKey="layout.gtm-ollama-no-model"
              values={{ model: RECOMMENDED_MODEL }}
              components={{ model: <strong /> }}
            />
          ) : (
            t('layout.gtm-ollama-running')
          )}
        </DsText>
      </div>
      {models === null ? (
        <>
          {ubuntu ? (
            <DsText role="base" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-ollama-download-ubuntu')}
            </DsText>
          ) : null}
          <Button
            type="button"
            variant="primary"
            onClick={() => window.open(DOWNLOAD_URL, '_blank', 'noopener')}
          >
            {t('layout.gtm-ollama-download')}
            <DsIcon icon={ExternalLink} aria-hidden />
          </Button>
        </>
      ) : null}
      {models?.length === 0 ? (
        <>
          <DsText role="base" className="m-0">
            {t(
              ubuntu
                ? 'layout.gtm-ollama-pull-ubuntu'
                : 'layout.gtm-ollama-pull',
              { model: RECOMMENDED_MODEL }
            )}
          </DsText>
          <div className="flex flex-wrap items-center gap-ds-control-gap">
            <DsText as="code" channel="code" id={commandId}>
              {PULL_COMMAND}
            </DsText>
            <CopyButton
              id="pull"
              text={PULL_COMMAND}
              copying={copying}
              describedBy={commandId}
            />
          </div>
          <CopyFailed id="pull" copying={copying} />
        </>
      ) : null}
      {models?.length ? (
        <ModelChoice models={models} onSaved={onSaved} />
      ) : null}
      <Button
        // The model dialog returns focus to this id when it closes.
        id="add-model-provider"
        type="button"
        variant="text"
        size="sm"
        onClick={onUseAnotherAddress}
      >
        {t('layout.gtm-ollama-another-address')}
      </Button>
      <span role="status" className="sr-only">
        {copying.copied ? t('layout.gtm-copied') : ''}
      </span>
    </div>
  );
}

function ModelChoice({
  models,
  onSaved,
}: {
  models: string[];
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const selectId = useId();
  const [chosen, setChosen] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<{ model: string; message: string }>();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const model =
    chosen && models.includes(chosen)
      ? chosen
      : models.includes(RECOMMENDED_MODEL)
        ? RECOMMENDED_MODEL
        : models[0];

  const save = async () => {
    setChecking(true);
    setError(undefined);
    try {
      const saved = await checkAndSaveModel({
        providerId: OLLAMA_PROVIDER_ID,
        model,
        endpoint: getDefaultLocalEndpoint(OLLAMA_PROVIDER_ID),
        isActive: () => active.current,
        t,
      });
      if (saved) onSaved();
    } catch (cause) {
      setError({
        model,
        message: cause instanceof Error ? cause.message : String(cause),
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <div className="flex w-full flex-col gap-ds-4">
        <Label
          htmlFor={selectId}
          className="font-bold text-ds-ink-default-default"
        >
          {t('layout.gtm-ollama-model')}
        </Label>
        <Select value={model} onValueChange={setChosen} disabled={checking}>
          <SelectTrigger id={selectId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent fitTrigger>
            <SelectGroup>
              {models.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <Button
        type="button"
        variant="primary"
        disabled={checking}
        onClick={() => void save()}
      >
        {t('layout.gtm-ollama-use-model')}
      </Button>
      <div role="status">
        {checking ? (
          <DsText role="meta" className="text-ds-ink-muted-default">
            {t('layout.gtm-ollama-checking-model')}
          </DsText>
        ) : null}
      </div>
      {error?.model === model ? (
        <Alert tone="error" role="alert">
          <AlertDescription>
            {t('layout.gtm-ollama-check-failed', error)}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}

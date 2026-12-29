// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  fetchPost,
  proxyFetchDelete,
  proxyFetchGet,
  proxyFetchPost,
  proxyFetchPut,
} from '@/api/http';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  GOOGLE_API_KEY,
  isQueritSearchEnabled,
  notifySearchConfigurationsChanged,
  QUERIT_API_KEY,
  QUERIT_ENABLED,
  SEARCH_ENGINE_ID,
  SEARXNG_URL,
} from '@/lib/searchConfig';
import { useAuthStore } from '@/store/authStore';
import type { TFunction } from 'i18next';
import { ExternalLink, Eye, EyeOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

const QUERIT_PARTNER_URL = 'https://www.querit.ai/en?sa=northgtmtt';

const GOOGLE_FIELDS = [
  {
    key: GOOGLE_API_KEY,
    labelKey: 'connectors.google-api-key',
    placeholderKey: 'connectors.google-api-key-placeholder',
    noteKey: 'connectors.google-api-key-note',
  },
  {
    key: SEARCH_ENGINE_ID,
    labelKey: 'connectors.search-engine-id',
    placeholderKey: 'connectors.search-engine-id-placeholder',
  },
] as const;

interface StoredConfig {
  id: string | number;
  config_group?: string;
  config_name: string;
  config_value?: string;
}

interface SearxngCheck {
  tone: 'success' | 'error';
  message: string;
}

function isHttpAddress(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * One test search through the instance, run by the Brain (`POST
 * /gtm/search/test`), as a sentence that says what to fix.
 */
async function checkSearxng(url: string, t: TFunction): Promise<SearxngCheck> {
  const failed = (reason: string): SearxngCheck => ({
    tone: 'error',
    message: t('connectors.searxng-test-failed', { reason }),
  });
  let reply: { ok?: unknown; code?: unknown; message?: unknown } | null;
  try {
    reply = await fetchPost('/gtm/search/test', { url });
  } catch (error) {
    return failed(error instanceof Error ? error.message : String(error));
  }
  if (reply?.ok === true) {
    return { tone: 'success', message: t('connectors.searxng-connected') };
  }
  switch (reply?.code) {
    case 'bad_address':
      return { tone: 'error', message: t('connectors.searxng-bad-address') };
    case 'unreachable':
      return {
        tone: 'error',
        message: t('connectors.searxng-unreachable', { address: url }),
      };
    case 'json_disabled':
      return { tone: 'error', message: t('connectors.searxng-json-disabled') };
    default:
      return failed(typeof reply?.message === 'string' ? reply.message : '');
  }
}

interface SearchSettingsPanelProps {
  onConfigured?: () => void;
}

export function SearchSettingsPanel({
  onConfigured,
}: SearchSettingsPanelProps) {
  const { t } = useTranslation();
  const { modelType } = useAuthStore();
  const requiresGoogleApiKey = modelType === 'custom';

  const [configs, setConfigs] = useState<StoredConfig[]>([]);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [queritEnabled, setQueritEnabled] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [searxngCheck, setSearxngCheck] = useState<SearxngCheck | null>(null);
  const queritSelectionTouched = useRef(false);
  const loadErrorMessage = t('connectors.search-config-load-failed');

  const loadConfigs = useCallback(async () => {
    const response = await proxyFetchGet('/api/v1/configs');
    const list: StoredConfig[] = Array.isArray(response)
      ? response.filter(
          (config: StoredConfig) =>
            config.config_group?.toLowerCase() === 'search'
        )
      : [];
    const nextFormData: Record<string, string> = {};
    for (const config of list) {
      nextFormData[config.config_name] = config.config_value || '';
    }
    setConfigs(list);
    setFormData(nextFormData);
    setQueritEnabled((current) =>
      queritSelectionTouched.current ? current : isQueritSearchEnabled(list)
    );
  }, []);

  useEffect(() => {
    let active = true;
    void loadConfigs()
      .catch(() => {
        if (active) {
          toast.error(loadErrorMessage);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadConfigs, loadErrorMessage]);

  const persistConfig = async (name: string, value: string) => {
    const existing = configs.find((config) => config.config_name === name);
    const normalized = value.trim();

    if (!normalized && name !== QUERIT_ENABLED) {
      if (existing) {
        await proxyFetchDelete(`/api/v1/configs/${existing.id}`);
        setConfigs((current) =>
          current.filter((config) => config.config_name !== name)
        );
      }
      return;
    }

    const payload = {
      config_group: 'Search',
      config_name: name,
      config_value: normalized,
    };
    const saved = existing
      ? await proxyFetchPut(`/api/v1/configs/${existing.id}`, payload)
      : await proxyFetchPost('/api/v1/configs', payload);
    if (saved?.id != null) {
      setConfigs((current) => {
        const next = current.filter((config) => config.config_name !== name);
        next.push(saved as StoredConfig);
        return next;
      });
    }
  };

  const handleSave = async () => {
    const searxngUrl = (formData[SEARXNG_URL] || '').trim();
    if (searxngUrl && !isHttpAddress(searxngUrl)) {
      setSearxngCheck({
        tone: 'error',
        message: t('connectors.searxng-bad-address'),
      });
      return;
    }
    const savedSearxngUrl = (
      configs.find((config) => config.config_name === SEARXNG_URL)
        ?.config_value ?? ''
    ).trim();
    setSaving(true);
    let saved = false;
    try {
      const writes = [
        persistConfig(SEARXNG_URL, searxngUrl),
        persistConfig(QUERIT_ENABLED, queritEnabled ? 'true' : 'false'),
        persistConfig(QUERIT_API_KEY, formData[QUERIT_API_KEY] || ''),
      ];
      if (requiresGoogleApiKey) {
        for (const { key } of GOOGLE_FIELDS) {
          writes.push(persistConfig(key, formData[key] || ''));
        }
      }
      await Promise.all(writes);
      saved = true;
      notifySearchConfigurationsChanged();
      queritSelectionTouched.current = false;
      onConfigured?.();
      toast.success(t('setting.configuration-saved-successfully'));
    } catch {
      toast.error(t('setting.failed-to-save-configuration'));
    } finally {
      setSaving(false);
    }
    if (!saved) return;
    // A cleared address removes the provider; an unchanged one isn't tested again.
    if (!searxngUrl) {
      setSearxngCheck(null);
    } else if (searxngUrl !== savedSearxngUrl) {
      setChecking(true);
      setSearxngCheck(await checkSearxng(searxngUrl, t));
      setChecking(false);
    }
  };

  const renderSecretIcon = (key: string) => (
    <DsIcon icon={showKeys[key] ? EyeOff : Eye} recipe="main" />
  );

  return (
    <div className="flex flex-col gap-ds-stack-section px-6 py-4">
      <div className="space-y-3">
        <div>
          <DsText as="h3" role="base" weight="semibold">
            {t('connectors.searxng-title')}
          </DsText>
          <DsText as="p" role="base" className="mt-1 text-ds-ink-muted-default">
            {t('connectors.searxng-description')}
          </DsText>
        </div>
        <div>
          <Input
            id={SEARXNG_URL}
            type="url"
            size="default"
            title={t('connectors.searxng-address')}
            // The title above the field isn't a label element.
            aria-label={t('connectors.searxng-address')}
            optional
            placeholder="http://localhost:8080"
            value={formData[SEARXNG_URL] || ''}
            disabled={loading || saving || checking}
            state={searxngCheck?.tone ?? 'default'}
            aria-describedby="searxng-check"
            onChange={(event) => {
              // A result describes the address it tested, not this one.
              setSearxngCheck(null);
              setFormData((previous) => ({
                ...previous,
                [SEARXNG_URL]: event.target.value,
              }));
            }}
            note={
              searxngCheck ? undefined : t('connectors.searxng-address-note')
            }
          />
          {/* The result is user and server text, so it is rendered here as
              text rather than through the field's note, which is HTML. */}
          <div id="searxng-check" role="status">
            {searxngCheck ? (
              <p
                className={`m-0 mt-1.5 !text-ds-text-meta break-all ${formFieldNoteTextClassName(searxngCheck.tone)}`}
              >
                {searxngCheck.message}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-ds-card border border-x border-y border-solid border-ds-hairline-default-default p-4">
        <div className="flex items-start gap-ds-control-gap">
          <div className="min-w-0 flex-1">
            <DsText as="h3" role="base" weight="semibold">
              {t('connectors.querit-configuration-title')}
            </DsText>
            <DsText
              as="p"
              role="base"
              className="mt-1 text-ds-ink-muted-default"
            >
              {t('connectors.querit-search-toggle-desc')}
            </DsText>
          </div>
          <Switch
            variant="outline"
            checked={queritEnabled}
            disabled={saving}
            onCheckedChange={(checked) => {
              queritSelectionTouched.current = true;
              setQueritEnabled(checked);
            }}
            aria-label={t('connectors.querit-search-toggle-title')}
          />
        </div>
        <div className="flex flex-col items-start">
          <Input
            id={QUERIT_API_KEY}
            size="default"
            title={t('connectors.querit-api-key')}
            optional
            type={showKeys[QUERIT_API_KEY] ? 'text' : 'password'}
            placeholder={t('connectors.querit-api-key-placeholder')}
            value={formData[QUERIT_API_KEY] || ''}
            disabled={loading || saving}
            onChange={(event) =>
              setFormData((previous) => ({
                ...previous,
                [QUERIT_API_KEY]: event.target.value,
              }))
            }
            note={t('connectors.querit-api-key-note')}
            backIcon={renderSecretIcon(QUERIT_API_KEY)}
            backIconAriaLabel={t(
              showKeys[QUERIT_API_KEY]
                ? 'connectors.hide-api-key'
                : 'connectors.show-api-key'
            )}
            onBackIconClick={() =>
              setShowKeys((previous) => ({
                ...previous,
                [QUERIT_API_KEY]: !previous[QUERIT_API_KEY],
              }))
            }
          />
          <Button asChild variant="text" size="xs" className="mt-ds-2 px-0">
            <a
              href={QUERIT_PARTNER_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('connectors.querit-get-api-key')}
              <DsIcon icon={ExternalLink} recipe="main-compact" />
            </a>
          </Button>
        </div>
      </div>

      <div className="space-y-3 border-x-0 border-t border-b-0 border-solid border-ds-hairline-default-default pt-4">
        <div>
          <DsText as="h3" role="base" weight="semibold">
            {t('connectors.google-fallback-title')}
          </DsText>
          <DsText as="p" role="base" className="mt-1 text-ds-ink-muted-default">
            {t('connectors.google-fallback-desc')}
          </DsText>
        </div>

        {requiresGoogleApiKey ? (
          <div className="space-y-3">
            {GOOGLE_FIELDS.map((field) => (
              <Input
                key={field.key}
                id={field.key}
                size="default"
                title={t(field.labelKey)}
                type={showKeys[field.key] ? 'text' : 'password'}
                placeholder={t(field.placeholderKey)}
                value={formData[field.key] || ''}
                disabled={loading || saving}
                onChange={(event) =>
                  setFormData((previous) => ({
                    ...previous,
                    [field.key]: event.target.value,
                  }))
                }
                note={'noteKey' in field ? t(field.noteKey) : undefined}
                backIcon={renderSecretIcon(field.key)}
                backIconAriaLabel={t(
                  showKeys[field.key]
                    ? 'connectors.hide-api-key'
                    : 'connectors.show-api-key'
                )}
                onBackIconClick={() =>
                  setShowKeys((previous) => ({
                    ...previous,
                    [field.key]: !previous[field.key],
                  }))
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-ds-card bg-ds-neutral-subtle-default px-4 py-3">
            <DsText as="p" role="base" className="text-ds-ink-muted-default">
              {t('connectors.google-search-default-desc')}
            </DsText>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end pt-2">
        <Button
          variant="primary"
          size="sm"
          onClick={handleSave}
          disabled={loading || saving || checking}
        >
          {saving
            ? t('setting.saving')
            : checking
              ? t('connectors.searxng-checking')
              : t('setting.save-changes')}
        </Button>
      </div>
    </div>
  );
}

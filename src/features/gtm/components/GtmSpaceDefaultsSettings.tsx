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

import {
  SettingsRow,
  SettingsRowGroup,
} from '@/components/Settings/SettingsRowGroup';
import SettingsSectionPage from '@/components/Settings/SettingsSectionPage';
import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAX_OFFER_LENGTH,
  MAX_PERSONA_LENGTH,
  useGtmSpaceDefaultsStore,
} from '../spaceDefaults';

/**
 * Settings > General: who new Spaces write to and their offer. Kept on this
 * device; a Space never saved starts with them, and the person saves them.
 */
export default function GtmSpaceDefaultsSettings() {
  const { t } = useTranslation();
  const saved = useGtmSpaceDefaultsStore();
  const [persona, setPersona] = useState(saved.persona);
  const [offer, setOffer] = useState(saved.offer);
  const [status, setStatus] = useState('');
  const dirty =
    persona.trim() !== saved.persona || offer.trim() !== saved.offer;

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!dirty) return;
    saved.setDefaults({ persona, offer });
    setPersona(persona.trim());
    setOffer(offer.trim());
    setStatus(t('layout.gtm-defaults-saved'));
  };

  return (
    <SettingsSectionPage>
      <form
        onSubmit={save}
        aria-label={t('layout.gtm-defaults-title')}
        data-testid="gtm-space-defaults"
      >
        <SettingsRowGroup>
          <SettingsRow
            title={t('layout.gtm-defaults-title')}
            description={t('layout.gtm-defaults-description')}
          />
          <SettingsRow title={t('layout.gtm-space-persona')}>
            <Input
              aria-label={t('layout.gtm-space-persona')}
              value={persona}
              maxLength={MAX_PERSONA_LENGTH}
              placeholder={t('layout.gtm-space-persona-placeholder')}
              onChange={(event) => {
                setPersona(event.target.value);
                setStatus('');
              }}
            />
          </SettingsRow>
          <SettingsRow title={t('layout.gtm-space-offer')}>
            <Input
              aria-label={t('layout.gtm-space-offer')}
              value={offer}
              maxLength={MAX_OFFER_LENGTH}
              placeholder={t('layout.gtm-space-offer-placeholder')}
              onChange={(event) => {
                setOffer(event.target.value);
                setStatus('');
              }}
            />
          </SettingsRow>
          <SettingsRow
            title={
              <span aria-live="polite">
                <DsText
                  as="span"
                  role="meta"
                  className="font-normal text-ds-ink-muted-default"
                >
                  {dirty ? t('layout.gtm-space-unsaved') : status}
                </DsText>
              </span>
            }
            action={
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!dirty}
              >
                {t('layout.gtm-defaults-save')}
              </Button>
            }
          />
        </SettingsRowGroup>
      </form>
    </SettingsSectionPage>
  );
}

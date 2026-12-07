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

import addWorkerIllustration from '@/assets/onboarding/add_worker.svg';
import dynamicWorkforceIllustration from '@/assets/onboarding/dynamic_workforce.svg';
import localModelIllustration from '@/assets/onboarding/local_model.svg';
import { Button } from '@/components/ui/button';
import { CardContent } from '@/components/ui/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from '@/components/ui/carousel';
import { DsIcon } from '@/components/ui/ds-icon';
import { useAuthStore } from '@/store/authStore';
import { Pause, Play } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const SLIDE_AUTO_ADVANCE_MS = 5000;

export const CarouselStep: React.FC = () => {
  const { t } = useTranslation();
  const { setInitState: _setInitState } = useAuthStore();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [api, setApi] = useState<any>(null);
  const [isDismissed, _setIsDismissed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // listen to carousel change
  useEffect(() => {
    if (!api) return;

    const onSelect = () => {
      setCurrentSlide(api.selectedScrollSnap());
    };

    api.on('select', onSelect);
    return () => {
      api.off('select', onSelect);
    };
  }, [api]);

  // click indicator to jump to corresponding slide
  const scrollTo = (index: number) => {
    if (api) {
      api.scrollTo(index);
    }
  };

  // mouse hover control
  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const handleIndicatorHover = (index: number) => {
    scrollTo(index);
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => !prev);
  };

  const carouselItems = [
    {
      title: t('layout.onboarding-dynamic-workforce', {
        defaultValue: 'Research any account from its public website',
      }),
      image: dynamicWorkforceIllustration,
    },
    {
      title: t('layout.onboarding-pluggable-mcp', {
        defaultValue:
          'Every claim cites a page the agent opened, and every draft waits for your approval',
      }),
      image: addWorkerIllustration,
    },
    {
      title: t('layout.onboarding-local-models', {
        defaultValue: 'Runs on a local model or your own API key',
      }),
      image: localModelIllustration,
    },
  ];

  // Auto-advance slides when not paused or hovered
  useEffect(() => {
    if (!api || isPaused || isHovered) return;

    const timer = setTimeout(() => {
      const currentIndex = api.selectedScrollSnap();
      if (currentIndex < carouselItems.length - 1) {
        api.scrollNext();
      } else {
        api.scrollTo(0);
      }
    }, SLIDE_AUTO_ADVANCE_MS);

    return () => clearTimeout(timer);
  }, [api, currentSlide, isPaused, isHovered, carouselItems.length]);

  // If carousel is dismissed, don't show anything
  // The actual transition to 'done' will be handled by useInstallationSetup
  // when both installation and backend are ready
  if (isDismissed) {
    return null;
  }

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-full min-h-0 w-full flex-col">
        <div className="mb-md text-ds-text-page font-bold text-ds-ink-default-default">
          {carouselItems[currentSlide].title}
        </div>

        <Carousel
          className="min-h-0 flex-1 bg-transparent"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          setApi={setApi}
        >
          <CarouselContent className="h-full">
            {carouselItems.map((item, index) => (
              <CarouselItem key={index} className="h-full">
                <div className="h-full w-full p-0">
                  <CardContent className="flex h-full w-full items-center justify-center p-0">
                    <div
                      key={
                        index === currentSlide
                          ? `slide-active-${currentSlide}`
                          : `slide-${index}`
                      }
                      className={`h-full w-full ${
                        index === currentSlide ? 'animate-fade-in' : ''
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className="h-full w-full rounded-3xl object-contain"
                      />
                    </div>
                  </CardContent>
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
      <div className="relative mt-2 flex items-center justify-center gap-sm">
        <div className="flex items-center justify-center gap-6">
          {carouselItems.map((item, index) => (
            <div
              key={index}
              onMouseEnter={() => handleIndicatorHover(index)}
              className={`h-1 w-32 cursor-pointer rounded-full transition-colors duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${
                index === currentSlide
                  ? 'bg-ds-neutral-default-default'
                  : 'bg-ds-neutral-subtle-default hover:bg-ds-neutral-default-default'
              }`}
            ></div>
          ))}
        </div>
        <Button
          onClick={handleTogglePause}
          variant="ghost"
          size="xs"
          buttonContent="icon-only"
          className="absolute right-0 bottom-0 rounded-full"
          aria-label={
            isPaused
              ? t('layout.resume', { defaultValue: 'Resume' })
              : t('layout.pause', { defaultValue: 'Pause' })
          }
        >
          {isPaused ? (
            <DsIcon recipe="main-compact" icon={Play} />
          ) : (
            <DsIcon recipe="main-compact" icon={Pause} />
          )}
        </Button>
      </div>
    </div>
  );
};

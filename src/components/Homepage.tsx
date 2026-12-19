import React from 'react';
import {
  Eye,
  Check,
  BookOpen,
  AudioLines,
  ArrowRight,
  MessageSquare,
  Languages,
  Volume2,
  Camera,
  ShieldCheck,
  Bell,
  GraduationCap,
  Globe,
  SlidersHorizontal,
  Layers,
} from 'lucide-react';
import { MODULES, type ModuleId } from '../types/sonnixx';
import {
  PixelFlag,
  PixelBalloon,
  PixelCatOnBlocks,
  HorizonBlocksLeft,
  HorizonCastleRight,
  VisionCardIcon,
  EchoCardIcon,
  ReadCardIcon,
  VoiceCardIcon,
} from './PixelArt';

interface HomepageProps {
  onOpenModule: (id: ModuleId) => void;
}

const SECONDARY_ICONS: Record<string, React.ReactNode> = {
  connect: <MessageSquare className="w-6 h-6" strokeWidth={2} />,
  lingua: <Languages className="w-6 h-6" strokeWidth={2} />,
  speak: <Volume2 className="w-6 h-6" strokeWidth={2} />,
  scene: <Camera className="w-6 h-6" strokeWidth={2} />,
  'access-scan': <ShieldCheck className="w-6 h-6" strokeWidth={2} />,
  alert: <Bell className="w-6 h-6" strokeWidth={2} />,
  learn: <GraduationCap className="w-6 h-6" strokeWidth={2} />,
  web: <Globe className="w-6 h-6" strokeWidth={2} />,
  controls: <SlidersHorizontal className="w-6 h-6" strokeWidth={2} />,
  studio: <Layers className="w-6 h-6" strokeWidth={2} />,
};

export const Homepage: React.FC<HomepageProps> = ({ onOpenModule }) => {
  const featured = MODULES.filter((m) => m.featured);
  const moreModules = MODULES.filter((m) => ['connect', 'lingua', 'speak', 'scene', 'learn'].includes(m.id));
  const moreAccessibility = MODULES.filter((m) => ['web', 'access-scan', 'alert', 'studio', 'controls'].includes(m.id));

  const renderFeaturedIcon = (id: ModuleId) => {
    switch (id) {
      case 'vision':
        return <VisionCardIcon className="w-14 h-14 shrink-0" />;
      case 'echo':
        return <EchoCardIcon className="w-14 h-14 shrink-0" />;
      case 'read':
        return <ReadCardIcon className="w-14 h-14 shrink-0" />;
      case 'voice':
        return <VoiceCardIcon className="w-14 h-14 shrink-0" />;
      default:
        return null;
    }
  };

  return (
    <div className="w-full">
      {/* HERO SECTION — Exact match to reference screenshot */}
      <section
        className="relative overflow-hidden border-b"
        style={{
          backgroundColor: 'var(--snx-bg)',
          borderColor: 'var(--snx-divider)',
        }}
      >
        {/* Subtle sweeping curved trajectory line + tiny square node (top-right) */}
        <svg
          className="pointer-events-none absolute top-0 right-0 w-full h-full opacity-90"
          viewBox="0 0 900 500"
          preserveAspectRatio="xMaxYMin slice"
          aria-hidden="true"
        >
          <path
            d="M 400 360 C 570 350, 740 245, 900 0"
            fill="none"
            stroke="var(--snx-divider)"
            strokeWidth="1.5"
          />
          <rect x="647" y="255" width="7" height="7" fill="var(--snx-text)" />
        </svg>

        <div className="relative w-full px-5 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 pt-10 sm:pt-14 lg:pt-16 pb-28 sm:pb-32 lg:pb-36">
          {/* Pixel Hot Air Balloon floating top-right */}
          <div className="absolute top-6 right-5 sm:top-10 sm:right-10 lg:right-16 xl:right-24 pointer-events-none select-none">
            <PixelBalloon className="w-24 h-30 sm:w-32 sm:h-40 lg:w-36 lg:h-44" />
          </div>

          {/* Pixel orange flag above headline */}
          <div className="mb-4 sm:mb-5">
            <PixelFlag className="w-10 h-11 sm:w-12 sm:h-13" />
          </div>

          {/* Display Headline */}
          <h1
            className="snx-heading-font font-extrabold tracking-[-0.03em] leading-[1.04] max-w-3xl"
            style={{
              fontSize: 'clamp(2.5rem, 6vw, 4.75rem)',
              color: 'var(--snx-text)',
            }}
          >
            Access Without
            <br />
            Limits.
          </h1>

          {/* Subtitle */}
          <p
            className="mt-5 sm:mt-6 text-lg sm:text-[21px] lg:text-[22px] leading-[1.42] max-w-2xl font-normal"
            style={{ color: 'var(--snx-text-soft)' }}
          >
            Universal AI Accessibility Platform for voice, text, visuals and assistive tech.
          </p>

          {/* 4 Quick-Access Pills (Vision, Echo, Read, Voice) */}
          <div className="mt-7 sm:mt-8 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onOpenModule('vision')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[15px] font-medium transition-colors cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--snx-surface)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              <Eye className="w-4 h-4" strokeWidth={2} />
              Vision
            </button>

            <button
              type="button"
              onClick={() => onOpenModule('echo')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[15px] font-medium transition-colors cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--snx-surface)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              <Check className="w-4 h-4 text-[#4cae5a]" strokeWidth={2.6} />
              Echo
            </button>

            <button
              type="button"
              onClick={() => onOpenModule('read')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[15px] font-medium transition-colors cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--snx-surface)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              <BookOpen className="w-4 h-4" strokeWidth={2} />
              Read
            </button>

            <button
              type="button"
              onClick={() => onOpenModule('voice')}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[15px] font-medium transition-colors cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: 'var(--snx-surface)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              <AudioLines className="w-4 h-4" strokeWidth={2} />
              Voice
            </button>
          </div>
        </div>

        {/* Pixel Black Cat on stepped yellow/orange blocks resting flush on hero bottom divider */}
        <div className="pointer-events-none select-none absolute bottom-0 left-0 sm:left-0">
          <PixelCatOnBlocks className="w-40 h-20 sm:w-52 sm:h-[98px] block" />
        </div>
      </section>

      {/* CHOOSE YOUR MODULE SECTION */}
      <section
        id="modules"
        className="relative"
        style={{ backgroundColor: 'var(--snx-bg)' }}
      >
        <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 pt-10 sm:pt-12 lg:pt-14 pb-20 sm:pb-24">
          {/* Header Row */}
          <div className="flex flex-wrap items-baseline justify-between gap-3 sm:gap-4 mb-6 sm:mb-8">
            <h2
              className="snx-heading-font text-2xl sm:text-[28px] font-extrabold tracking-tight flex items-center gap-3"
              style={{ color: 'var(--snx-text)' }}
            >
              <span
                className="inline-block w-3 h-3 shrink-0"
                style={{ backgroundColor: '#EF6438' }}
                aria-hidden="true"
              />
              Choose your module
            </h2>

            <span
              className="text-sm sm:text-[15px] font-medium shrink-0"
              style={{ color: 'var(--snx-text-soft)' }}
            >
              14 modules. One ecosystem.
            </span>
          </div>

          {/* 2×2 Featured Module Cards Grid — Exact match to reference image */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {featured.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onOpenModule(mod.id)}
                className="group text-left rounded-xl border p-6 sm:p-7 transition-all cursor-pointer flex items-start gap-5 hover:shadow-sm"
                style={{
                  backgroundColor: 'var(--snx-surface)',
                  borderColor: 'var(--snx-border)',
                }}
              >
                <div className="pt-1 transition-transform duration-200 group-hover:scale-105">
                  {renderFeaturedIcon(mod.id)}
                </div>
                <div className="flex-1 min-w-0">
                  <h3
                    className="snx-heading-font text-xl font-bold tracking-tight"
                    style={{ color: 'var(--snx-text)' }}
                  >
                    {mod.name}
                  </h3>
                  <p
                    className="mt-1.5 text-[15px] leading-[1.45]"
                    style={{ color: 'var(--snx-text-soft)' }}
                  >
                    {mod.shortDesc}
                  </p>
                  <span
                    className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold group-hover:gap-2.5 transition-all"
                    style={{ color: 'var(--snx-text)' }}
                  >
                    Open module
                    <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Modules & Accessibility sections */}
          <div className="mt-10 pt-8 border-t space-y-10" style={{ borderColor: 'var(--snx-divider)' }}>
            {[
              { title: 'Modules', items: moreModules },
              { title: 'Accessibility', items: moreAccessibility },
            ].map((group) => (
              <div key={group.title}>
                <div className="flex items-center gap-2.5 mb-4">
                  <span
                    className="inline-block w-2.5 h-2.5 shrink-0"
                    style={{ backgroundColor: '#EF6438' }}
                    aria-hidden="true"
                  />
                  <h3
                    className="snx-heading-font text-xl sm:text-2xl font-extrabold tracking-tight"
                    style={{ color: 'var(--snx-text)' }}
                  >
                    {group.title}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                  {group.items.map((mod) => (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="group text-left rounded-xl border p-5 transition-all cursor-pointer flex flex-col justify-between hover:shadow-sm"
                      style={{
                        backgroundColor: 'var(--snx-surface)',
                        borderColor: 'var(--snx-border)',
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'var(--snx-bg)',
                              borderColor: 'var(--snx-border)',
                              color: 'var(--snx-accent)',
                            }}
                          >
                            {SECONDARY_ICONS[mod.id]}
                          </span>
                          <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--snx-text-muted)' }}>
                            {mod.category === 'visual' ? 'Visual' : mod.category === 'hearing' ? 'Hearing' : 'Visual & Hearing'}
                          </span>
                        </div>
                        <h4 className="snx-heading-font text-lg font-bold" style={{ color: 'var(--snx-text)' }}>
                          {mod.name}
                        </h4>
                        <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--snx-text-soft)' }}>
                          {mod.shortDesc}
                        </p>
                      </div>
                      <span
                        className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold group-hover:gap-2 transition-all"
                        style={{ color: 'var(--snx-text)' }}
                      >
                        Open module
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pixel horizon blocks (left) + Pixel red factory & blue castle (right) resting flush on footer line */}
        <div className="pointer-events-none select-none flex items-end justify-between w-full overflow-hidden">
          <HorizonBlocksLeft className="w-40 h-10 sm:w-56 sm:h-14 block shrink-0" />
          <HorizonCastleRight className="w-40 h-20 sm:w-52 sm:h-24 block shrink-0 mr-2 sm:mr-8" />
        </div>
      </section>
    </div>
  );
};

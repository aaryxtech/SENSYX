import React, { useEffect, useState } from 'react';
import { Menu, X, Home, ArrowRight } from 'lucide-react';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { MODULES, type ModuleId } from './types/sonnixx';
import { SonnixxLogoMark, PixelSparkle } from './components/PixelArt';
import { Homepage } from './components/Homepage';
import { VisionModule } from './modules/VisionModule';
import { EchoModule } from './modules/EchoModule';
import { ReadModule } from './modules/ReadModule';
import { VoiceModule } from './modules/VoiceModule';
import { ConnectModule } from './modules/ConnectModule';
import { LinguaModule } from './modules/LinguaModule';
import { SpeakModule } from './modules/SpeakModule';
import { SceneModule } from './modules/SceneModule';
import { AccessScanModule } from './modules/AccessScanModule';
import { AlertModule } from './modules/AlertModule';
import { LearnModule } from './modules/LearnModule';
import { WebModule } from './modules/WebModule';
import { ControlsModule } from './modules/ControlsModule';
import { StudioModule } from './modules/StudioModule';

const VALID_IDS = new Set<ModuleId>(['home', ...MODULES.map((m) => m.id)]);

function getInitialModule(): ModuleId {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as ModuleId;
  return VALID_IDS.has(raw) ? raw : 'home';
}

const AppShell: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>(() => getInitialModule());
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (id: ModuleId) => {
    setActiveModule(id);
    setMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.location.hash = id === 'home' ? '' : `/${id}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onHash = () => setActiveModule(getInitialModule());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const visualModules = MODULES.filter((m) => m.category === 'visual');
  const hearingModules = MODULES.filter((m) => m.category === 'hearing');
  const bothModules = MODULES.filter((m) => m.category === 'both');

  const renderModule = () => {
    switch (activeModule) {
      case 'vision':
        return <VisionModule onNavigate={navigate} />;
      case 'echo':
        return <EchoModule onNavigate={navigate} />;
      case 'read':
        return <ReadModule onNavigate={navigate} />;
      case 'voice':
        return <VoiceModule onNavigate={navigate} />;
      case 'connect':
        return <ConnectModule onNavigate={navigate} />;
      case 'lingua':
        return <LinguaModule onNavigate={navigate} />;
      case 'speak':
        return <SpeakModule onNavigate={navigate} />;
      case 'scene':
        return <SceneModule onNavigate={navigate} />;
      case 'access-scan':
        return <AccessScanModule onNavigate={navigate} />;
      case 'alert':
        return <AlertModule onNavigate={navigate} />;
      case 'learn':
        return <LearnModule onNavigate={navigate} />;
      case 'web':
        return <WebModule onNavigate={navigate} />;
      case 'controls':
        return <ControlsModule onNavigate={navigate} />;
      case 'studio':
        return <StudioModule onNavigate={navigate} />;
      default:
        return <Homepage onOpenModule={navigate} />;
    }
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden flex flex-col"
      style={{ backgroundColor: 'var(--snx-bg)', color: 'var(--snx-text)' }}
    >
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-white"
        style={{ backgroundColor: 'var(--snx-accent)' }}
      >
        Skip to main content
      </a>

      {/* TOP HEADER BAR — Exact match to reference image */}
      <header
        className="sticky top-0 z-30 w-full border-b"
        style={{
          backgroundColor: 'var(--snx-header)',
          borderColor: 'var(--snx-divider)',
        }}
      >
        <div className="w-full flex items-stretch justify-between h-[68px]">
          {/* Left Logo Compartment separated by crisp vertical divider */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-3 px-5 sm:px-8 lg:px-12 xl:px-16 border-r cursor-pointer hover:opacity-85 transition-opacity shrink-0"
            style={{ borderColor: 'var(--snx-divider)' }}
            aria-label="SONNIXX home"
          >
            <SonnixxLogoMark className="w-8 h-8" />
            <span
              className="snx-heading-font text-[19px] sm:text-[21px] font-extrabold tracking-[0.02em] uppercase"
              style={{ color: 'var(--snx-text)' }}
            >
              SONNIXX
            </span>
          </button>

          {/* Right Side: Pill-outlined Hamburger Menu Button */}
          <div className="flex items-center px-5 sm:px-8 lg:px-12 xl:px-16">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              className="inline-flex items-center justify-center w-14 h-10 rounded-full border cursor-pointer transition-colors hover:opacity-80"
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              <Menu className="w-5 h-5" strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </header>

      {/* SLIDE-OVER NAVIGATION DRAWER (all 14 modules) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="SONNIXX navigation">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <nav
            className="relative z-10 w-full max-w-sm h-full overflow-y-auto border-l p-6 flex flex-col gap-6 shadow-xl"
            style={{
              backgroundColor: 'var(--snx-header)',
              borderColor: 'var(--snx-border)',
              color: 'var(--snx-text)',
            }}
          >
            <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--snx-divider)' }}>
              <div className="flex items-center gap-2.5">
                <SonnixxLogoMark className="w-7 h-7" />
                <span className="snx-heading-font font-extrabold text-lg uppercase">SONNIXX</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--snx-border)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: activeModule === 'home' ? 'var(--snx-accent)' : 'var(--snx-surface)',
                borderColor: activeModule === 'home' ? 'var(--snx-accent)' : 'var(--snx-border)',
                color: activeModule === 'home' ? '#fff' : 'var(--snx-text)',
              }}
            >
              <span className="inline-flex items-center gap-2">
                <Home className="w-4 h-4" />
                Home
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {[
              { title: 'Visual Accessibility', items: visualModules },
              { title: 'Hearing Accessibility', items: hearingModules },
              { title: 'Visual & Hearing', items: bothModules },
            ].map((group) => (
              <div key={group.title} className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--snx-text-muted)' }}>
                  {group.title}
                </h3>
                <div className="space-y-1">
                  {group.items.map((mod) => {
                    const active = activeModule === mod.id;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => navigate(mod.id)}
                        className="w-full text-left px-3.5 py-2 rounded-lg text-sm font-medium flex items-center justify-between cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--snx-accent)' : 'transparent',
                          color: active ? '#fff' : 'var(--snx-text)',
                        }}
                      >
                        <span>{mod.name}</span>
                        <ArrowRight className="w-3.5 h-3.5 opacity-70" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main id="main-content" className="flex-1 w-full">
        {renderModule()}
      </main>

      {/* FOOTER — Exact match to reference image */}
      <footer
        className="w-full border-t"
        style={{
          backgroundColor: 'var(--snx-header)',
          borderColor: 'var(--snx-divider)',
        }}
      >
        <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-10 sm:py-12">
          <div className="grid grid-cols-2 md:grid-cols-[1.5fr_1fr_1fr_1fr] gap-8 sm:gap-10">
            {/* Brand column */}
            <div className="col-span-2 md:col-span-1 space-y-3">
              <button
                type="button"
                onClick={() => navigate('home')}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <SonnixxLogoMark className="w-8 h-8" />
                <span
                  className="snx-heading-font text-xl font-extrabold uppercase tracking-[0.02em]"
                  style={{ color: 'var(--snx-text)' }}
                >
                  SONNIXX
                </span>
              </button>
              <p className="text-sm leading-relaxed max-w-[230px]" style={{ color: 'var(--snx-text-soft)' }}>
                Access Without Limits. Voice, text, visuals and assistive tech.
              </p>
            </div>

            {/* Navigate */}
            <div>
              <h3 className="snx-heading-font text-[15px] font-bold mb-3" style={{ color: 'var(--snx-text)' }}>
                Navigate
              </h3>
              <ul className="space-y-2 text-sm" style={{ color: 'var(--snx-text-soft)' }}>
                <li><button type="button" onClick={() => navigate('home')} className="hover:underline cursor-pointer">Home</button></li>
                <li><button type="button" onClick={() => navigate('vision')} className="hover:underline cursor-pointer">Vision</button></li>
                <li><button type="button" onClick={() => navigate('echo')} className="hover:underline cursor-pointer">Echo</button></li>
                <li><button type="button" onClick={() => navigate('read')} className="hover:underline cursor-pointer">Read</button></li>
                <li><button type="button" onClick={() => navigate('voice')} className="hover:underline cursor-pointer">Voice</button></li>
              </ul>
            </div>

            {/* Modules */}
            <div>
              <h3 className="snx-heading-font text-[15px] font-bold mb-3" style={{ color: 'var(--snx-text)' }}>
                Modules
              </h3>
              <ul className="space-y-2 text-sm" style={{ color: 'var(--snx-text-soft)' }}>
                <li><button type="button" onClick={() => navigate('connect')} className="hover:underline cursor-pointer">Connect</button></li>
                <li><button type="button" onClick={() => navigate('lingua')} className="hover:underline cursor-pointer">Lingua</button></li>
                <li><button type="button" onClick={() => navigate('speak')} className="hover:underline cursor-pointer">Speak</button></li>
                <li><button type="button" onClick={() => navigate('scene')} className="hover:underline cursor-pointer">Scene</button></li>
                <li><button type="button" onClick={() => navigate('learn')} className="hover:underline cursor-pointer">Learn</button></li>
              </ul>
            </div>

            {/* Accessibility */}
            <div>
              <h3 className="snx-heading-font text-[15px] font-bold mb-3" style={{ color: 'var(--snx-text)' }}>
                Accessibility
              </h3>
              <ul className="space-y-2 text-sm" style={{ color: 'var(--snx-text-soft)' }}>
                <li><button type="button" onClick={() => navigate('web')} className="hover:underline cursor-pointer">Web</button></li>
                <li><button type="button" onClick={() => navigate('access-scan')} className="hover:underline cursor-pointer">Access Scan</button></li>
                <li><button type="button" onClick={() => navigate('alert')} className="hover:underline cursor-pointer">Alert</button></li>
                <li><button type="button" onClick={() => navigate('studio')} className="hover:underline cursor-pointer">Universal Studio</button></li>
                <li><button type="button" onClick={() => navigate('controls')} className="hover:underline cursor-pointer">Settings</button></li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Strip — Exact match to reference image */}
        <div className="border-t" style={{ borderColor: 'var(--snx-divider)' }}>
          <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-5 flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2 pr-3 sm:pr-4 border-r" style={{ borderColor: 'var(--snx-divider)' }}>
                <SonnixxLogoMark className="w-6 h-6" />
                <span className="snx-heading-font text-base font-extrabold uppercase tracking-[0.02em]">
                  SONNIXX
                </span>
              </div>
              <span className="text-xs sm:text-sm" style={{ color: 'var(--snx-text-soft)' }}>
                © 2026 SONNIXX. All rights reserved.
              </span>
            </div>
            <PixelSparkle className="w-6 h-6 shrink-0" />
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AccessibilityProvider>
      <AppShell />
    </AccessibilityProvider>
  );
}

import React from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  Play,
  Square,
  Volume2,
  ArrowLeft,
} from 'lucide-react';
import type { AccessibilityCategory, ModuleId } from '../types/sonnixx';

interface ModuleShellProps {
  title: string;
  subtitle: string;
  categoryLabel: string;
  category: AccessibilityCategory;
  onBack: () => void;
  aiNote?: boolean;
  aiConfigured?: boolean;
  children: React.ReactNode;
}

export const ModuleShell: React.FC<ModuleShellProps> = ({
  title,
  subtitle,
  categoryLabel,
  onBack,
  aiNote = false,
  aiConfigured = true,
  children,
}) => (
  <div className="w-full px-5 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 py-8 sm:py-10">
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-2 text-sm font-medium px-3.5 py-1.5 rounded-full border transition-colors cursor-pointer mb-6"
      style={{
        borderColor: 'var(--snx-border)',
        backgroundColor: 'var(--snx-surface)',
        color: 'var(--snx-text)',
      }}
    >
      <ArrowLeft className="w-4 h-4" />
      Back to modules
    </button>

    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b" style={{ borderColor: 'var(--snx-divider)' }}>
      <div>
        <div className="inline-flex items-center gap-2 mb-2">
          <span className="inline-block w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: 'var(--snx-accent)' }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--snx-text-muted)' }}>
            {categoryLabel}
          </span>
        </div>
        <h1 className="snx-heading-font text-3xl sm:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--snx-text)' }}>
          {title}
        </h1>
        <p className="mt-2 text-base max-w-2xl" style={{ color: 'var(--snx-text-soft)' }}>
          {subtitle}
        </p>
      </div>
    </div>

    {children}
  </div>
);

export const Panel: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`rounded-xl border p-5 sm:p-6 ${className}`}
    style={{
      backgroundColor: 'var(--snx-surface)',
      borderColor: 'var(--snx-border)',
    }}
  >
    {children}
  </div>
);

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }
> = ({ loading, disabled, children, className = '', ...rest }) => (
  <button
    type={rest.type || 'button'}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    style={{ backgroundColor: 'var(--snx-accent)' }}
    {...rest}
  >
    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
    {children}
  </button>
);

export const SecondaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  className = '',
  ...rest
}) => (
  <button
    type={rest.type || 'button'}
    className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-85 ${className}`}
    style={{
      backgroundColor: 'var(--snx-bg)',
      borderColor: 'var(--snx-border)',
      color: 'var(--snx-text)',
    }}
    {...rest}
  >
    {children}
  </button>
);

export const ErrorBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-lg border px-4 py-3 text-sm flex items-start justify-between gap-3"
      style={{
        borderColor: '#dc2626',
        backgroundColor: 'rgba(220, 38, 38, 0.08)',
        color: 'var(--snx-text)',
      }}
    >
      <span className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
        {message}
      </span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs underline cursor-pointer shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
};

export const OutputActions: React.FC<{
  text: string;
  filename?: string;
  onSpeak?: () => void;
  onStop?: () => void;
  isSpeaking?: boolean;
}> = ({ text, filename = 'sonnixx-output.txt', onSpeak, onStop, isSpeaking }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {onSpeak && !isSpeaking && (
        <SecondaryButton onClick={onSpeak}>
          <Volume2 className="w-4 h-4" />
          Read aloud
        </SecondaryButton>
      )}
      {onStop && isSpeaking && (
        <SecondaryButton onClick={onStop}>
          <Square className="w-3.5 h-3.5 fill-current" />
          Stop reading
        </SecondaryButton>
      )}
      <SecondaryButton onClick={handleCopy}>
        {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
        {copied ? 'Copied' : 'Copy'}
      </SecondaryButton>
      <SecondaryButton onClick={handleDownload}>
        <Download className="w-4 h-4" />
        Download
      </SecondaryButton>
    </div>
  );
};

export const InlineHint: React.FC<{ icon?: React.ReactNode; text: string }> = ({ icon, text }) => (
  <p className="text-xs flex items-center gap-1.5" style={{ color: 'var(--snx-text-muted)' }}>
    {icon || <Play className="w-3 h-3" />}
    {text}
  </p>
);

export type NavigateFn = (id: ModuleId) => void;

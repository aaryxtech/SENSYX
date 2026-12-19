import React, { useState } from 'react';
import axe from 'axe-core';
import { Globe, Code2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  ErrorBanner,
  OutputActions,
  type NavigateFn,
} from '../components/ModuleUI';
import { fetchWebpage } from '../lib/ai';

interface ScanIssue {
  id: string;
  severity: 'critical' | 'serious' | 'moderate' | 'minor';
  wcag: string;
  element: string;
  explanation: string;
  suggestion: string;
}

const SEVERITY_COLORS: Record<ScanIssue['severity'], string> = {
  critical: '#b91c1c',
  serious: '#c2410c',
  moderate: '#b45309',
  minor: '#374151',
};

export const AccessScanModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const [tab, setTab] = useState<'url' | 'html'>('url');
  const [url, setUrl] = useState('');
  const [htmlInput, setHtmlInput] = useState(
    `<main>\n  <h3>Welcome</h3>\n  <img src="banner.jpg">\n  <form>\n    <input type="email" placeholder="Email">\n    <button></button>\n  </form>\n</main>`
  );
  const [issues, setIssues] = useState<ScanIssue[]>([]);
  const [scannedTarget, setScannedTarget] = useState('');
  const [summary, setSummary] = useState<{ headings: number; images: number; missingAlt: number; links: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runAxeOnHtml = async (html: string): Promise<ScanIssue[]> => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    container.style.position = 'fixed';
    container.style.left = '-99999px';
    container.style.top = '0';
    container.style.width = '1024px';
    // Strip scripts and inline handlers before mounting detached DOM for axe-core inspection
    doc.querySelectorAll('script, iframe, object, embed').forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name.toLowerCase().startsWith('on')) el.removeAttribute(attr.name);
      }
    });
    container.append(...Array.from(doc.body.childNodes).map((n) => document.importNode(n, true)));
    document.body.appendChild(container);
    try {
      const results = await axe.run(container, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
      });
      return results.violations.flatMap((v) =>
        v.nodes.slice(0, 3).map((node, i) => ({
          id: `${v.id}-${i}`,
          severity: (v.impact as ScanIssue['severity']) || 'moderate',
          wcag: v.tags.filter((t) => t.startsWith('wcag')).slice(0, 2).join(', ') || v.id,
          element: (node.html || '').slice(0, 140),
          explanation: v.help,
          suggestion: v.description,
        }))
      );
    } finally {
      container.remove();
    }
  };

  const handleScanUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError('Enter a website URL starting with https://');
      return;
    }
    setLoading(true);
    setError('');
    setIssues([]);
    try {
      const data = await fetchWebpage(url.trim(), true);
      let combined: ScanIssue[] = [...data.issues];
      if (data.safeHtmlSnippet) {
        const axeIssues = await runAxeOnHtml(data.safeHtmlSnippet).catch(() => []);
        const seen = new Set(combined.map((i) => i.explanation.toLowerCase()));
        for (const ai of axeIssues) {
          if (!seen.has(ai.explanation.toLowerCase())) {
            combined.push(ai);
            seen.add(ai.explanation.toLowerCase());
          }
        }
      }
      setIssues(combined);
      setScannedTarget(data.url);
      setSummary({
        headings: data.stats.headingCount,
        images: data.stats.imageCount,
        missingAlt: data.stats.missingAltCount,
        links: data.stats.linkCount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan webpage.');
    } finally {
      setLoading(false);
    }
  };

  const handleScanHtml = async () => {
    if (!htmlInput.trim()) {
      setError('Paste an HTML snippet to run axe-core checks.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const found = await runAxeOnHtml(htmlInput);
      setIssues(found);
      setScannedTarget('Pasted HTML snippet (axe-core)');
      setSummary(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'axe-core inspection failed.');
    } finally {
      setLoading(false);
    }
  };

  const reportText = [
    `SONNIXX Access Scan Report`,
    `Target: ${scannedTarget}`,
    `Automated issues found: ${issues.length}`,
    `Note: Automated scanning detects common issues but does not guarantee full WCAG compliance.`,
    '',
    ...issues.map(
      (i, idx) =>
        `${idx + 1}. [${i.severity.toUpperCase()}] ${i.explanation}\n   WCAG: ${i.wcag}\n   Element: ${i.element}\n   Suggestion: ${i.suggestion}`
    ),
  ].join('\n');

  return (
    <ModuleShell
      title="Access Scan"
      subtitle="Run real axe-core and structural HTML checks for missing alt text, form labels, heading hierarchy, empty buttons/links, and contrast issues."
      categoryLabel="Visual Accessibility"
      category="visual"
      onBack={() => onNavigate('home')}
    >
      <div className="space-y-6">
        <Panel className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('url')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer"
              style={{
                backgroundColor: tab === 'url' ? 'var(--snx-accent)' : 'var(--snx-bg)',
                borderColor: tab === 'url' ? 'var(--snx-accent)' : 'var(--snx-border)',
                color: tab === 'url' ? '#fff' : 'var(--snx-text)',
              }}
            >
              <Globe className="w-4 h-4" />
              Scan website URL
            </button>
            <button
              type="button"
              onClick={() => setTab('html')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer"
              style={{
                backgroundColor: tab === 'html' ? 'var(--snx-accent)' : 'var(--snx-bg)',
                borderColor: tab === 'html' ? 'var(--snx-accent)' : 'var(--snx-border)',
                color: tab === 'html' ? '#fff' : 'var(--snx-text)',
              }}
            >
              <Code2 className="w-4 h-4" />
              Audit HTML snippet (axe-core)
            </button>
          </div>

          {tab === 'url' ? (
            <form onSubmit={handleScanUrl} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                aria-label="Website URL to scan"
                className="flex-1 rounded-lg border px-4 py-2.5 text-sm"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              />
              <PrimaryButton type="submit" loading={loading}>
                Scan URL
              </PrimaryButton>
              {(url || scannedTarget) && (
                <SecondaryButton
                  onClick={() => {
                    setUrl('');
                    setIssues([]);
                    setScannedTarget('');
                    setSummary(null);
                    setError('');
                  }}
                >
                  Clear
                </SecondaryButton>
              )}
            </form>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={7}
                value={htmlInput}
                onChange={(e) => setHtmlInput(e.target.value)}
                aria-label="HTML markup to audit"
                className="w-full rounded-xl border p-4 text-xs font-mono leading-relaxed"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              />
              <div className="flex gap-2">
                <PrimaryButton onClick={handleScanHtml} loading={loading}>
                  Run axe-core scan
                </PrimaryButton>
                <SecondaryButton
                  onClick={() => {
                    setHtmlInput('');
                    setIssues([]);
                    setScannedTarget('');
                    setSummary(null);
                    setError('');
                  }}
                  disabled={!htmlInput && !scannedTarget}
                >
                  Clear
                </SecondaryButton>
              </div>
            </div>
          )}

          <p className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
            Automated checks help uncover common structural and WCAG issues, but manual review and keyboard testing are still required to verify full compliance.
          </p>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </Panel>

        {scannedTarget && (
          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="snx-heading-font text-lg font-bold">Scan report</h2>
                <p className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
                  Target: {scannedTarget} · {issues.length} automated issue{issues.length !== 1 ? 's' : ''} detected
                </p>
              </div>
              {issues.length > 0 && <OutputActions text={reportText} filename="sonnixx-access-scan-report.txt" />}
            </div>

            {summary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  ['Headings', summary.headings],
                  ['Images', summary.images],
                  ['Missing alt', summary.missingAlt],
                  ['Links', summary.links],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-lg border p-3" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
                    <div className="text-xl font-extrabold snx-heading-font">{val}</div>
                    <div className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>{label}</div>
                  </div>
                ))}
              </div>
            )}

            {issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border p-4 text-sm" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
                <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                No automated issues were detected by this scan. Manual testing is still recommended for full accessibility.
              </div>
            ) : (
              <div className="space-y-3">
                {issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-xl border p-4 space-y-1.5"
                    style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                        <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: SEVERITY_COLORS[issue.severity] }} />
                        {issue.explanation}
                      </span>
                      <span
                        className="text-[11px] font-bold uppercase px-2 py-0.5 rounded border"
                        style={{ color: SEVERITY_COLORS[issue.severity], borderColor: SEVERITY_COLORS[issue.severity] }}
                      >
                        {issue.severity} · {issue.wcag}
                      </span>
                    </div>
                    <p className="text-xs font-mono break-all px-2.5 py-1.5 rounded bg-black/5">
                      {issue.element}
                    </p>
                    <p className="text-sm" style={{ color: 'var(--snx-text-soft)' }}>
                      <strong>Improvement:</strong> {issue.suggestion}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};

import { useRef, useState, type ChangeEvent } from 'react';
import {
  Globe,
  Plus,
  FileUp,
  Lock,
  PanelRight,
  FileText,
  Image as ImageIcon,
  ShieldAlert,
  Loader2,
  Download,
  Puzzle,
  X,
} from 'lucide-react';
import { SidePanelApp } from './SidePanelApp';
import { extractPdfTextLocally } from '../lib/pdfExtractor';
import { fileToImageSourceData } from '../lib/imageExtractor';
import type { DocumentSource } from '../lib/types';

interface WebPlaygroundShellProps {
  sources: DocumentSource[];
  onSourcesChange: (updater: (prev: DocumentSource[]) => DocumentSource[]) => void;
}

export function WebPlaygroundShell({
  sources,
  onSourcesChange,
}: WebPlaygroundShellProps) {
  const [activeTabId, setActiveTabId] = useState<string>(sources[0]?.id ?? '');
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customUrl, setCustomUrl] = useState('https://internal.company.com/draft-memo');
  const [customContent, setCustomContent] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [extPopoverOpen, setExtPopoverOpen] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const activeSource = sources.find((s) => s.id === activeTabId) ?? sources[0];

  const handleCreateCustomTab = () => {
    if (!customTitle.trim() || !customContent.trim()) return;
    const newTab: DocumentSource = {
      id: `custom-${Date.now()}`,
      title: customTitle.trim(),
      url: customUrl.trim() || 'https://custom.local/tab',
      kind: 'custom',
      content: customContent.trim(),
      selected: true,
      badge: 'CUSTOM TAB',
    };
    onSourcesChange((prev) => [...prev, newTab].slice(0, 10));
    setActiveTabId(newTab.id);
    setCustomTitle('');
    setCustomContent('');
    setIsAddingCustom(false);
  };

  const handleBrowserAssetUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    try {
      if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)) {
        const img = await fileToImageSourceData(file);
        const imgTab: DocumentSource = {
          id: `img-${Date.now()}`,
          title: `${file.name} (Screenshot)`,
          url: `local-image://${file.name}`,
          kind: 'image',
          content: `Uploaded incident screenshot: ${file.name}.`,
          selected: true,
          badge: 'IMG · MULTIMODAL',
          imageUrl: img.previewUrl,
          imageData: { mimeType: img.mimeType, base64: img.base64 },
        };
        onSourcesChange((prev) => [imgTab, ...prev].slice(0, 10));
        setActiveTabId(imgTab.id);
        setIsAddingCustom(false);
      } else {
        const extracted = await extractPdfTextLocally(file);
        const pdfTab: DocumentSource = {
          id: `pdf-${Date.now()}`,
          title: `${extracted.fileName} (${extracted.pageCount}p)`,
          url: `local-pdf://${extracted.fileName}`,
          kind: 'pdf',
          content: extracted.text,
          selected: true,
          badge: 'LOCAL PDF',
        };
        onSourcesChange((prev) => [pdfTab, ...prev].slice(0, 10));
        setActiveTabId(pdfTab.id);
        setIsAddingCustom(false);
      }
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* LEFT 52%: Realistic Simulated Chrome Browser Window */}
      <div className="flex flex-col border-b border-slate-800 bg-slate-900/50 lg:h-full lg:w-[52%] lg:border-b-0 lg:border-r">
        {/* Browser Chrome Top Strip */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-950 px-3 pt-2.5">
          {/* Traffic Lights */}
          <div className="mr-1.5 flex items-center gap-1.5 pb-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </div>

          {/* Clickable Browser Tabs */}
          <div className="flex flex-1 items-center gap-1 overflow-x-auto">
            {sources.map((tab) => {
              const isActive = !isAddingCustom && activeSource?.id === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setIsAddingCustom(false);
                    setActiveTabId(tab.id);
                  }}
                  className={`flex max-w-[190px] shrink-0 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 py-1.5 text-[11px] font-medium transition ${
                    isActive
                      ? 'border-slate-700 bg-slate-900 text-slate-100'
                      : 'border-transparent bg-slate-950/60 text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                  }`}
                >
                  {tab.kind === 'pdf' ? (
                    <FileText className="h-3 w-3 shrink-0 text-rose-400" />
                  ) : tab.kind === 'image' ? (
                    <ImageIcon className="h-3 w-3 shrink-0 text-amber-400" />
                  ) : (
                    <Globe className="h-3 w-3 shrink-0 text-cyan-400" />
                  )}
                  <span className="truncate">{tab.title}</span>
                </button>
              );
            })}

            {/* + New Custom Tab */}
            <button
              type="button"
              onClick={() => setIsAddingCustom(true)}
              className={`flex shrink-0 items-center gap-1 rounded-t-lg border border-b-0 px-2.5 py-1.5 text-[11px] font-medium transition ${
                isAddingCustom
                  ? 'border-emerald-500/50 bg-slate-900 text-emerald-300'
                  : 'border-transparent text-slate-400 hover:bg-slate-900/50 hover:text-emerald-300'
              }`}
              title="Add a custom confidential tab"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Custom Tab</span>
            </button>

            {/* Local PDF / Screenshot Upload Tab Trigger */}
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className="flex shrink-0 items-center gap-1 rounded-t-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-400 hover:bg-slate-900/50 hover:text-cyan-300"
              title="Open a local PDF or Incident Screenshot (.png/.jpg/.webp)"
            >
              {uploadingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              ) : (
                <FileUp className="h-3.5 w-3.5" />
              )}
              <span>PDF / Img</span>
            </button>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={handleBrowserAssetUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Simulated Omnibox / Address Bar */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
          <div className="flex flex-1 items-center gap-2 rounded-full border border-slate-700/80 bg-slate-950 px-3 py-1 font-mono text-[11px] text-slate-300">
            <Lock className="h-3 w-3 shrink-0 text-emerald-400" />
            <span className="truncate">
              {isAddingCustom
                ? customUrl
                : activeSource?.url ?? 'https://intranet.chimera-labs.internal'}
            </span>
          </div>
          <span className="hidden items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-rose-300 sm:inline-flex">
            <ShieldAlert className="h-3 w-3" />
            RAW SENSITIVE DOCUMENT
          </span>
        </div>

        {/* Simulated Browser Viewport */}
        <div className="flex-1 overflow-y-auto p-5">
          {isAddingCustom ? (
            <div className="mx-auto max-w-2xl space-y-3 rounded-xl border border-slate-800 bg-slate-950/90 p-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Create Custom Simulated Browser Tab
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Paste any confidential memo, incident log, API key, email, or contract text to test CloakBrief&apos;s live 2-layer local redaction.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-300">
                  Tab Title
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Q4 M&A Valuation Memo"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-300">
                  Simulated URL
                  <input
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-300">
                Confidential Page Content
                <textarea
                  rows={10}
                  value={customContent}
                  onChange={(e) => setCustomContent(e.target.value)}
                  placeholder="Paste text containing names, emails, SSNs, Stripe/AWS keys, or revenue numbers..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingCustom(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateCustomTab}
                  disabled={!customTitle.trim() || !customContent.trim()}
                  className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  Add Tab &amp; Select for Audit
                </button>
              </div>
            </div>
          ) : activeSource ? (
            <article className="mx-auto max-w-2xl rounded-xl border border-slate-800/90 bg-slate-950/90 p-6 shadow-xl">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-100">
                    {activeSource.title}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                    Simulated Active Browser Tab · Raw Unredacted View
                  </p>
                </div>
                {activeSource.badge && (
                  <span className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                    {activeSource.badge}
                  </span>
                )}
              </div>

              {activeSource.kind === 'image' && activeSource.imageUrl ? (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900/90">
                    <img
                      src={activeSource.imageUrl}
                      alt={activeSource.title}
                      className="h-auto w-full object-contain"
                    />
                  </div>
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                    <strong>Multimodal Firewall Input:</strong> Extracted via{' '}
                    <code className="font-mono">firebase/ai</code> <code className="font-mono">inlineData</code>{' '}
                    (on-device / hybrid vision), then redacted by Layer 1 + Layer 2 before Layer 3 Cloud Synthesis.
                  </div>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-300">
                  {activeSource.content}
                </pre>
              )}
            </article>
          ) : null}
        </div>
      </div>

      {/* RIGHT 48%: CloakBrief Chrome Side Panel Frame */}
      <div className="flex flex-col bg-slate-950 lg:h-full lg:w-[48%]">
        <div className="relative flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-1.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
            <PanelRight className="h-3.5 w-3.5 text-emerald-400" />
            Chrome Side Panel — CloakBrief Preview
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExtPopoverOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              <Puzzle className="h-3 w-3 text-emerald-400" />
              Install Chrome MV3 Extension (.zip)
            </button>
          </div>

          {extPopoverOpen && (
            <div className="absolute right-3 top-10 z-40 w-80 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs text-slate-200 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-semibold text-slate-100">
                  Load CloakBrief MV3 Extension
                </span>
                <button
                  type="button"
                  onClick={() => setExtPopoverOpen(false)}
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Close extension guide"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-[11px] text-slate-300">
                <li>Download and unzip the compiled MV3 extension archive below.</li>
                <li>
                  Open <code className="font-mono text-cyan-300">chrome://extensions</code> and
                  enable <strong>Developer mode</strong>.
                </li>
                <li>
                  Click <strong>Load unpacked</strong>, select the unzipped folder, and click the
                  CloakBrief shield icon.
                </li>
              </ol>
              <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-950/90 p-2 text-[10px] text-slate-400">
                <div className="font-semibold text-cyan-300">On-Device Gemini Nano 4 Flags:</div>
                <div className="mt-0.5 font-mono text-[9.5px] text-slate-300">
                  Chrome 158+: <span className="text-emerald-300">#prompt-api</span> &amp;{' '}
                  <span className="text-emerald-300">#prompt-api-multimodal-input</span> → Enabled
                </div>
                <div className="mt-0.5 font-mono text-[9px] text-slate-500">
                  Chrome 138–155 legacy: #prompt-api-for-gemini-nano &amp; #optimization-guide-on-device-model
                </div>
              </div>
              <a
                href="/cloak-brief-mv3-extension.zip"
                download="cloak-brief-mv3-extension.zip"
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                Download cloak-brief-mv3-extension.zip
              </a>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-hidden">
          <SidePanelApp
            isExtension={false}
            sources={sources}
            onSourcesChange={onSourcesChange}
          />
        </div>
      </div>
    </div>
  );
}

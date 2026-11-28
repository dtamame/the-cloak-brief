import { useEffect, useState } from 'react';
import { SidePanelApp } from './components/SidePanelApp';
import { WebPlaygroundShell } from './components/WebPlaygroundShell';
import { PROJECT_CHIMERA_SAMPLES } from './data/sampleDocs';
import { ingestSelectableTabs, isChromeExtensionContext } from './lib/tabExtractor';
import type { DocumentSource } from './lib/types';

export function App() {
  const forceSidePanel =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'sidepanel';
  const isExtension = isChromeExtensionContext() || forceSidePanel;
  const [sources, setSources] = useState<DocumentSource[]>(PROJECT_CHIMERA_SAMPLES);

  useEffect(() => {
    if (!isChromeExtensionContext()) return;
    let active = true;
    void ingestSelectableTabs(PROJECT_CHIMERA_SAMPLES, 10).then((tabs) => {
      if (active && tabs.length > 0) {
        setSources(tabs);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (isExtension) {
    return (
      <div className="h-screen w-full overflow-hidden">
        <SidePanelApp
          isExtension={true}
          sources={sources}
          onSourcesChange={setSources}
        />
      </div>
    );
  }

  return (
    <WebPlaygroundShell
      sources={sources}
      onSourcesChange={setSources}
    />
  );
}

export default App;

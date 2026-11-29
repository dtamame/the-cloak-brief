import { useEffect, useRef, useState } from 'react';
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
  const judgeDemoLockedRef = useRef(false);

  useEffect(() => {
    if (!isChromeExtensionContext()) return;
    let active = true;
    void ingestSelectableTabs(PROJECT_CHIMERA_SAMPLES, 10).then((tabs) => {
      if (active && !judgeDemoLockedRef.current && tabs.length > 0) {
        setSources(tabs);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLockJudgeDemo = () => {
    judgeDemoLockedRef.current = true;
  };

  const handleUnlockJudgeDemo = () => {
    judgeDemoLockedRef.current = false;
  };

  if (isExtension) {
    return (
      <div className="h-screen w-full overflow-hidden">
        <SidePanelApp
          isExtension={true}
          sources={sources}
          onSourcesChange={setSources}
          onLockJudgeDemo={handleLockJudgeDemo}
          onUnlockJudgeDemo={handleUnlockJudgeDemo}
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

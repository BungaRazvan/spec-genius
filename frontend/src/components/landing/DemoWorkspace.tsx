import { useState } from 'react';

import { getTypeBadgeStyle } from './demoData';
import type { DemoTab, ValidationState } from './demoTypes';
import DemoWindowHeader from './DemoWindowHeader';
import LiveFileValidator from './LiveFileValidator';
import PartnerSpecDocument from './PartnerSpecDocument';
import { useDemoFields } from './useDemoFields';
import VisualSpecBuilder from './VisualSpecBuilder';

// State lives here so it survives switching between the three tabs.
export default function DemoWorkspace() {
  const [activeDemoTab, setActiveDemoTab] = useState<DemoTab>('builder');
  const demo = useDemoFields();

  const [docAudience, setDocAudience] = useState<
    'all' | 'business' | 'technical'
  >('all');
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [validatorState, setValidatorState] =
    useState<ValidationState>('broken');
  const [scanProgress, setScanProgress] = useState(100);

  const runValidationSimulation = (targetType: 'broken' | 'clean') => {
    setValidatorState('scanning');
    setScanProgress(25);
    setTimeout(() => setScanProgress(70), 180);
    setTimeout(() => {
      setScanProgress(100);
      setValidatorState(targetType);
    }, 450);
  };

  const handleCopyDoc = () => {
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  return (
    <div id="live-demo" className="mt-12 sm:mt-16 scroll-mt-24">
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/10 overflow-hidden">
        <DemoWindowHeader
          activeTab={activeDemoTab}
          onSelectTab={setActiveDemoTab}
        />

        {/* TAB 1: VISUAL SPEC BUILDER */}
        {activeDemoTab === 'builder' && (
          <VisualSpecBuilder
            fields={demo.fields}
            selectedField={demo.selectedField}
            selectedFieldId={demo.selectedFieldId}
            setSelectedFieldId={demo.setSelectedFieldId}
            onUpdateField={demo.updateField}
            onAddField={demo.addField}
            onDeleteField={demo.deleteField}
            onReorderFields={demo.reorderFields}
            setActiveDemoTab={setActiveDemoTab}
            getTypeBadgeStyle={getTypeBadgeStyle}
          />
        )}

        {/* TAB 2: LIVE FILE VALIDATOR */}
        {activeDemoTab === 'validator' && (
          <LiveFileValidator
            validatorState={validatorState}
            runValidationSimulation={runValidationSimulation}
            scanProgress={scanProgress}
          />
        )}

        {/* TAB 3: PARTNER SPEC DOC (AUDIENCE FILTERED) */}
        {activeDemoTab === 'doc' && (
          <PartnerSpecDocument
            fields={demo.fields}
            docAudience={docAudience}
            setDocAudience={setDocAudience}
            copiedMarkdown={copiedMarkdown}
            handleCopyDoc={handleCopyDoc}
            getTypeBadgeStyle={getTypeBadgeStyle}
          />
        )}
      </div>
    </div>
  );
}

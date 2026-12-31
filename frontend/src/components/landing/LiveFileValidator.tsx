import BrokenReport from './BrokenReport';
import CleanReport from './CleanReport';
import type { ValidationState } from './demoTypes';
import ScanningReport from './ScanningReport';
import ValidatorControls from './ValidatorControls';

type LiveFileValidatorProps = {
  validatorState: ValidationState;
  runValidationSimulation: (target: 'broken' | 'clean') => void;
  scanProgress: number;
};

export default function LiveFileValidator({
  validatorState,
  runValidationSimulation,
  scanProgress,
}: LiveFileValidatorProps) {
  return (
    <div className="p-6 sm:p-8 bg-slate-50/60">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <ValidatorControls
          validatorState={validatorState}
          runValidationSimulation={runValidationSimulation}
        />

        {/* Right Validation Report Output */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          {validatorState === 'scanning' ? (
            <ScanningReport scanProgress={scanProgress} />
          ) : validatorState === 'broken' ? (
            <BrokenReport />
          ) : (
            <CleanReport />
          )}
        </div>
      </div>
    </div>
  );
}

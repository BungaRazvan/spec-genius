import DemoWorkspace from './DemoWorkspace';
import HeroIntro from './HeroIntro';

type LandingHeroProps = {
  onEarlyAccess: () => void;
};

export default function LandingHero({ onEarlyAccess }: LandingHeroProps) {
  return (
    <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-slate-50/90 via-white to-white">
      {/* Subtle Architectural Grid Background */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.35]"
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <HeroIntro onEarlyAccess={onEarlyAccess} />

        {/* HIGH-IMPACT INTERACTIVE 3-TAB PRODUCT WORKSPACE PREVIEW */}
        <DemoWorkspace />
      </div>
    </section>
  );
}

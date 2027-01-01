import React from "react";
import { useNavigate } from "react-router-dom";
import LandingNavigation from "../components/landing/LandingNavigation";
import LandingHero from "../components/landing/LandingHero";
import LandingProblemSolution from "../components/landing/LandingProblemSolution";
import LandingWorkflow from "../components/landing/LandingWorkflow";
import LandingCapabilities from "../components/landing/LandingCapabilities";
import LandingIndustries from "../components/landing/LandingIndustries";
import LandingCallToAction from "../components/landing/LandingCallToAction";
import LandingFooter from "../components/landing/LandingFooter";
import { useLightOnly } from "../lib/theme";

const Landing = () => {
  useLightOnly();
  const navigate = useNavigate();
  const signUp = () => navigate("/login?mode=signup");

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-brand-100 selection:text-brand-900">
      {/* 1. STICKY NAVIGATION BAR */}
      <LandingNavigation onEarlyAccess={signUp} />

      {/* 2. HERO SECTION */}
      <LandingHero onEarlyAccess={signUp} />

      {/* 3. PROBLEM VS SOLUTION COMPARISON */}
      <LandingProblemSolution />

      {/* 4. 3-STEP WORKFLOW */}
      <LandingWorkflow />

      {/* 5. CORE CAPABILITIES GRID (6 CRISP BENTO CARDS) */}
      <LandingCapabilities />

      {/* 6. BUILT FOR DATA-HEAVY INDUSTRIES */}
      <LandingIndustries />

      {/* 7. BOTTOM CONVERSION BANNER */}
      <LandingCallToAction onEarlyAccess={signUp} />

      {/* CLEAN FOOTER */}
      <LandingFooter onEarlyAccess={signUp} />

    </div>
  );
};

export default Landing;

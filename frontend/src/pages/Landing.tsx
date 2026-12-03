import React, { useState } from "react";
import LandingNavigation from "../components/landing/LandingNavigation";
import LandingHero from "../components/landing/LandingHero";
import LandingProblemSolution from "../components/landing/LandingProblemSolution";
import LandingWorkflow from "../components/landing/LandingWorkflow";
import LandingCapabilities from "../components/landing/LandingCapabilities";
import LandingIndustries from "../components/landing/LandingIndustries";
import LandingCallToAction from "../components/landing/LandingCallToAction";
import LandingFooter from "../components/landing/LandingFooter";
import LandingEarlyAccessModal from "../components/landing/LandingEarlyAccessModal";

const Landing = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSubmitted, setModalSubmitted] = useState(false);
  const [leadEmail, setLeadEmail] = useState("");
  const [leadCompany, setLeadCompany] = useState("");
  const [leadRole, setLeadRole] = useState("Data Engineering");
  const [leadFormat, setLeadFormat] = useState("CSV & Excel");

  const openEarlyAccess = (preselectedRole?: string) => {
    if (preselectedRole) setLeadRole(preselectedRole);
    setModalSubmitted(false);
    setIsModalOpen(true);
  };

  const handleLeadSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!leadEmail.trim()) return;
    setModalSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-indigo-100 selection:text-indigo-900">
      {/* 1. STICKY NAVIGATION BAR */}
      <LandingNavigation onEarlyAccess={openEarlyAccess} />

      {/* 2. HERO SECTION */}
      <LandingHero onEarlyAccess={openEarlyAccess} />

      {/* 3. PROBLEM VS SOLUTION COMPARISON */}
      <LandingProblemSolution />

      {/* 4. 3-STEP WORKFLOW */}
      <LandingWorkflow />

      {/* 5. CORE CAPABILITIES GRID (6 CRISP BENTO CARDS) */}
      <LandingCapabilities />

      {/* 6. BUILT FOR DATA-HEAVY INDUSTRIES */}
      <LandingIndustries />

      {/* 7. BOTTOM CONVERSION BANNER */}
      <LandingCallToAction onEarlyAccess={openEarlyAccess} />

      {/* CLEAN FOOTER */}
      <LandingFooter onEarlyAccess={openEarlyAccess} />

      {/* EARLY ACCESS / WAITLIST MODAL */}
      <LandingEarlyAccessModal
        isOpen={isModalOpen}
        modalSubmitted={modalSubmitted}
        leadEmail={leadEmail}
        leadCompany={leadCompany}
        leadRole={leadRole}
        leadFormat={leadFormat}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleLeadSubmit}
        setLeadEmail={setLeadEmail}
        setLeadCompany={setLeadCompany}
        setLeadRole={setLeadRole}
        setLeadFormat={setLeadFormat}
      />
    </div>
  );
};

export default Landing;

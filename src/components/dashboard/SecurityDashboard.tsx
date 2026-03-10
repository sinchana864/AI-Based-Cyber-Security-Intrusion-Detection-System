import { useState } from "react";
import { ArrowLeft, FileWarning, LogIn, Bug, Network } from "lucide-react";
import UnauthorizedFileAccess from "./security/UnauthorizedFileAccess";
import SuspiciousLogins from "./security/SuspiciousLogins";
import MalwareBehavior from "./security/MalwareBehavior";
import NetworkAnomalies from "./security/NetworkAnomalies";

interface SecurityDashboardProps {
  onBack: () => void;
}

type SecurityModule = "none" | "file-access" | "logins" | "malware" | "network";

export default function SecurityDashboard({ onBack }: SecurityDashboardProps) {
  const [activeModule, setActiveModule] = useState<SecurityModule>("none");

  const modules = [
    {
      id: "file-access" as SecurityModule,
      title: "Unauthorized File Access",
      description: "Detect unauthorized access to device files and folders",
      icon: FileWarning,
      color: "bg-red-600 hover:bg-red-700",
    },
    {
      id: "logins" as SecurityModule,
      title: "Suspicious Logins",
      description: "Monitor and flag suspicious login activities",
      icon: LogIn,
      color: "bg-orange-600 hover:bg-orange-700",
    },
    {
      id: "malware" as SecurityModule,
      title: "Malware Behavior",
      description: "Analyze system for malware and suspicious behavior",
      icon: Bug,
      color: "bg-yellow-600 hover:bg-yellow-700",
    },
    {
      id: "network" as SecurityModule,
      title: "Network Anomalies",
      description: "Detect Man-in-the-Middle and network intrusions",
      icon: Network,
      color: "bg-blue-600 hover:bg-blue-700",
    },
  ];

  if (activeModule !== "none") {
    return (
      <div className="min-h-screen bg-slate-100">
        <div className="bg-white border-b border-slate-200 p-3 sm:p-4">
          <button
            onClick={() => setActiveModule("none")}
            className="flex items-center space-x-2 text-slate-600 hover:text-slate-800 transition"
          >
            <ArrowLeft className="w-4 sm:w-5 h-4 sm:h-5" />
            <span className="text-sm sm:text-base">
              Back to Security Dashboard
            </span>
          </button>
        </div>

        {activeModule === "file-access" && <UnauthorizedFileAccess />}
        {activeModule === "logins" && <SuspiciousLogins />}
        {activeModule === "malware" && <MalwareBehavior />}
        {activeModule === "network" && <NetworkAnomalies />}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
      <div className="bg-slate-800 border-b border-slate-700 p-3 sm:p-4">
        <button
          onClick={onBack}
          className="flex items-center space-x-2 text-slate-300 hover:text-white transition"
        >
          <ArrowLeft className="w-4 sm:w-5 h-4 sm:h-5" />
          <span className="text-sm sm:text-base">Back to Chat</span>
        </button>
      </div>

      <div className="max-w-7xl mx-auto p-4 sm:p-6 md:p-8">
        <div className="text-center mb-8 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-2 sm:mb-4">
            Security Dashboard
          </h1>
          <p className="text-slate-300 text-sm sm:text-base md:text-lg px-2">
            Intrusion Detection System - Monitor and simulate security threats
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {modules.map((module) => {
            const Icon = module.icon;
            return (
              <button
                key={module.id}
                onClick={() => setActiveModule(module.id)}
                className={`${module.color} text-white p-4 sm:p-6 md:p-8 rounded-lg sm:rounded-xl shadow-xl transition transform hover:scale-105`}
              >
                <div className="flex items-start space-x-3 sm:space-x-4">
                  <div className="bg-white bg-opacity-20 p-2 sm:p-3 md:p-4 rounded-lg flex-shrink-0">
                    <Icon className="w-6 sm:w-7 md:w-8 h-6 sm:h-7 md:h-8" />
                  </div>
                  <div className="flex-1 text-left">
                    <h2 className="text-lg sm:text-xl md:text-2xl font-bold mb-1 sm:mb-2">
                      {module.title}
                    </h2>
                    <p className="text-white text-opacity-90 text-xs sm:text-sm md:text-base">
                      {module.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8 sm:mt-12 bg-slate-700 bg-opacity-50 rounded-lg sm:rounded-xl p-4 sm:p-6 border border-slate-600">
          <h3 className="text-lg sm:text-xl font-bold text-white mb-3 sm:mb-4">
            About This System
          </h3>
          <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
            This Intrusion Detection System (IDS) demonstrates various security
            vulnerabilities and attack vectors in real-time communication
            systems. Each module simulates different types of security threats,
            allowing you to understand how attacks occur and how they can be
            detected and prevented.
          </p>
        </div>
      </div>
    </div>
  );
}

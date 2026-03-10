import { useNavigate } from "react-router-dom";
import { Shield } from "lucide-react";

const securechart = "IDS-chat";

function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col items-center justify-center">
      {/* Application Name and Logo */}
      <div className="text-center mb-12">
        <div className="flex items-center gap-3 justify-center mb-4">
          <Shield className="w-12 h-12 text-blue-400" />
          <h1 className="text-5xl font-bold text-white">
            Intrusion Detection System
          </h1>
        </div>
        <p className="text-blue-300 text-lg">{securechart}</p>
      </div>

      {/* Sign In and Sign Up Buttons */}
      <div className="flex gap-6 flex-wrap justify-center">
        <button
          onClick={() => navigate("/sign-in")}
          className="px-8 py-3 border-2 border-blue-400 text-blue-400 rounded-lg hover:bg-blue-400/10 transition-all text-lg font-semibold"
        >
          Sign In
        </button>
        <button
          onClick={() => navigate("/sign-up")}
          className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all text-lg font-semibold"
        >
          Sign Up
        </button>
      </div>
    </div>
  );
}

export default LandingPage;

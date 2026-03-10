import { useUser } from "@clerk/clerk-react";
import { useApp } from "./context/AppContext";
import RegistrationPage from "./components/auth/RegistrationPage";
import Dashboard from "./components/dashboard/Dashboard";
import LandingPage from "./components/LandingPage";

function App() {
  const { isLoaded, isSignedIn } = useUser();
  const { isRegistrationComplete } = useApp();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return <LandingPage />;
  }

  if (!isRegistrationComplete) {
    return <RegistrationPage />;
  }

  return <Dashboard />;
}

export default App;

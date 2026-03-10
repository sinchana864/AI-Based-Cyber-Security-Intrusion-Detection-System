import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/clerk-react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import App from "./App.tsx";
import SignUpPage from "./components/auth/SignUpPage.tsx";
import SignInPage from "./components/auth/SignInPage.tsx";
import { AppProvider } from "./context/AppContext.tsx";
import "./index.css";

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!clerkPubKey) {
  console.warn(
    "Missing Clerk Publishable Key — authentication may not work in dev"
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ClerkProvider publishableKey={clerkPubKey}>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/" element={<App />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ClerkProvider>
  </StrictMode>
);

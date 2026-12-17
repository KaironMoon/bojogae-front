import { useEffect } from "react";
import { installActionGuidance } from "@/components/action-guidance";
import "@/components/action-guidance.css";
import { RouterProvider } from "react-router-dom";
import { CssBaseline } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";

import router from "@/routers";
import { AuthProvider } from "@/auth/AuthContext";
import ImpersonationBanner from "@/auth/ImpersonationBanner";
import MaintenanceBanner from "@/components/MaintenanceBanner";
import AppErrorBoundary from "@/pages/error/AppErrorBoundary";
import { lightTheme } from "@/styles/theme";

function App() {
  useEffect(installActionGuidance, []);
  return (
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <AppErrorBoundary>
        <AuthProvider>
          <MaintenanceBanner />
          <ImpersonationBanner />
          <RouterProvider router={router} />
        </AuthProvider>
      </AppErrorBoundary>
    </ThemeProvider>
  );
}

export default App;

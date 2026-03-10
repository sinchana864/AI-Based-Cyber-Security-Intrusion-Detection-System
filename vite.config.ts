import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: "netlify-logger",
      apply: "serve",
      configResolved(config) {
        if (config.command === "serve") {
          setTimeout(() => {
            console.log(
              "\n🚀 App is live at: https://intrusion-detection-system-vh9.netlify.app/\n"
            );
          }, 100);
        }
      },
    },
  ],
  optimizeDeps: {
    exclude: ["lucide-react"],
  },
  server: {
    middlewareMode: false,
  },
});

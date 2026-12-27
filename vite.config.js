import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [
    tailwind(),
    {
      name: "local-registry",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (/^\/r\/[a-z0-9-]+\.json$/.test(req.url))
            req.url = "/dist" + req.url;
          next();
        });
      },
    },
  ],
  build: { manifest: "manifest.json", assetsDir: "okui-assets" },
});

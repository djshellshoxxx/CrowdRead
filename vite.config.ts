import { defineConfig } from "vite";
import { cleanBuildRevision } from "./tools/build-revision.mjs";
export default defineConfig(({command}) => ({
  base: "./",
  server: { host: "127.0.0.1", hmr: false },
  build: { target: "es2022" },
  worker: { format: "es" },
  define: { __CROWDREAD_BUILD_REVISION__: JSON.stringify(command==="build"?cleanBuildRevision():null) }
}));

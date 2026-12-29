import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // GitHub Pages 的项目站点挂在 /<仓库名>/ 下，manifest.json 里的路径与此保持一致
  base: "/owlbear-poker/",
  plugins: [react()],
  server: {
    // 本地调试时允许 Owlbear Rodeo 页面跨域读取 manifest.json
    cors: { origin: "https://www.owlbear.rodeo" },
  },
});

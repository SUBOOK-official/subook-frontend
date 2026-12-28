import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIlseongPage } from "./build/ilseongHtml.js";
import { buildSellGuidePages } from "./build/sellGuideHtml.js";

const appRoot = dirname(fileURLToPath(import.meta.url));
const frontendRepoRoot = resolve(appRoot, "../..");
const workspaceRoot = resolve(appRoot, "../../..");
const isStandaloneFrontendRepo = existsSync(resolve(frontendRepoRoot, "packages/shared-domain/src"));
const repoRoot = isStandaloneFrontendRepo ? frontendRepoRoot : workspaceRoot;
const sharedRoot = isStandaloneFrontendRepo
  ? resolve(frontendRepoRoot, "packages")
  : resolve(workspaceRoot, "frontend/packages");
const envDir = existsSync(resolve(frontendRepoRoot, ".env")) ? frontendRepoRoot : workspaceRoot;

// react-vendor는 react의 런타임 의존성(scheduler, @remix-run/router)까지 포함해
// 의존성 기준으로 닫혀 있어야 한다. 빠뜨리면 react-vendor -> vendor 역방향 엣지가 생기고,
// vendor 쪽 react 의존 라이브러리(@sentry/react 등)의 vendor -> react-vendor 엣지와 만나
// 순환 청크(circular chunk)가 된다. 순환 청크는 로드 순서에 따라 TDZ ReferenceError를
// 일으킬 수 있는 잠복 리스크. (admin-web은 같은 문제를 단일 vendor 통합으로 해결)
function getManualChunk(id) {
  const normalizedId = id.replaceAll("\\", "/");
  if (!normalizedId.includes("/node_modules/")) {
    return undefined;
  }

  if (
    normalizedId.includes("/node_modules/react/") ||
    normalizedId.includes("/node_modules/react-dom/") ||
    normalizedId.includes("/node_modules/react-router/") ||
    normalizedId.includes("/node_modules/react-router-dom/") ||
    normalizedId.includes("/node_modules/scheduler/") ||
    normalizedId.includes("/node_modules/@remix-run/router/")
  ) {
    return "react-vendor";
  }

  if (normalizedId.includes("/node_modules/@supabase/")) {
    return "supabase-vendor";
  }

  return "vendor";
}

// 일성월심 전용 페이지의 첫 화면 그림과 이 페이지 코드를 HTML에서 바로 받게 한다. 없으면 공통 코드를 다 받아
// 실행한 뒤에야 요청이 나가고, 그림이 다른 사진들과 회선을 나눠 써 저속 회선에서 20초 넘게 걸렸다.
// 그림의 media는 PackageHero.jsx의 <picture>와 같은 화면을 가리켜야 한다.
function ilseongPreloadTags(bundle, indexHtml) {
  const outputs = Object.values(bundle);
  const page = outputs.find(({ facadeModuleId }) => facadeModuleId?.endsWith("/pages/PublicIlseongWolsimPage.jsx"));
  if (!page) throw new Error("일성월심 선로딩 실패: 페이지 청크 없음");
  const images = [
    ["campus-wide.webp", "(min-width: 900px), (min-width: 500px) and (orientation: landscape)"],
    ["campus-tablet.webp", "(min-width: 600px) and (max-width: 899.98px) and (orientation: portrait)"],
    ["campus.avif", "(max-width: 599.98px) and (orientation: portrait), (max-width: 499.98px)"],
  ].map(([name, media]) => {
    const image = outputs.find(({ originalFileNames }) =>
      originalFileNames?.some((file) => file.replaceAll("\\", "/").endsWith(`/ilseong-wolsim/intro/${name}`)));
    if (!image) throw new Error(`일성월심 선로딩 실패: ${name} 없음`);
    return `<link rel="preload" as="image" type="image/${name.split(".")[1]}" href="/${image.fileName}" media="${media}" fetchpriority="high" />`;
  });
  const scripts = [page.fileName, ...page.imports].filter((file) => !indexHtml.includes(file))
    .map((file) => `<link rel="modulepreload" crossorigin href="/${file}" />`);
  const styles = [...page.viteMetadata.importedCss]
    .map((file) => `<link rel="preload" as="style" crossorigin href="/${file}" />`);
  return [...images, ...styles, ...scripts].map((tag) => `${tag}\n    `).join("");
}

export default defineConfig({
  root: appRoot,
  cacheDir: resolve(appRoot, ".vite"),
  envDir,
  plugins: [react(), {
    name: "sell-guide-html",
    apply: "build",
    async writeBundle(options, bundle) {
      const indexHtml = bundle["index.html"]?.source;
      if (typeof indexHtml !== "string") throw new Error("판매 안내 HTML 생성 실패: index.html 없음");
      const { clientHtml, crawlerHtml } = buildSellGuidePages(indexHtml);
      const outputDir = resolve(appRoot, options.dir ?? "dist");
      await writeFile(resolve(outputDir, "sell-page.html"), clientHtml);
      await writeFile(resolve(outputDir, "sell-crawler.html"), crawlerHtml);
      await writeFile(resolve(outputDir, "ilseong-page.html"), buildIlseongPage(indexHtml, ilseongPreloadTags(bundle, indexHtml)));
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks: getManualChunk,
      },
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss({ config: resolve(appRoot, "tailwind.config.js") }), autoprefixer()],
    },
  },
  resolve: {
    alias: {
      "@shared-domain": resolve(sharedRoot, "shared-domain/src"),
      "@shared-supabase": resolve(sharedRoot, "shared-supabase/src"),
    },
  },
  server: {
    // 브라우저 프리뷰가 세션마다 다른 포트를 배정할 수 있게 PORT env 우선 (기본 5183)
    port: Number(process.env.PORT) || 5183,
    // dev 전용: 서버리스(/api/*)를 로컬에서 시험할 때 scripts/dev-api-server.mjs(기본 3999)로
    // 프록시. 셔틀이 안 떠 있으면 /api 요청이 502로 떨어질 뿐 앱 동작엔 영향 없다.
    proxy: {
      "/api": {
        target: process.env.DEV_API_PROXY || "http://localhost:3999",
        changeOrigin: true,
      },
    },
    fs: {
      allow: [repoRoot],
    },
  },
});

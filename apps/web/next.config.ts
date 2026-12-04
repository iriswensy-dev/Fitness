import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 页面几乎全是登录用户的个人数据，按请求动态渲染即可，暂不启用 cacheComponents。
  transpilePackages: ["@fitness/core", "@fitness/ai"],
  experimental: {
    // 食物照片在浏览器端压缩到 1280px 以内，4MB 足够。
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

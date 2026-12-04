import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 页面几乎全是登录用户的个人数据，按请求动态渲染即可，暂不启用 cacheComponents。
  transpilePackages: ["@fitness/core"],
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

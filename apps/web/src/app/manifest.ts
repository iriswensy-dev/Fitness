import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fitness 健康管理",
    short_name: "Fitness",
    description: "记录饮食、训练、作息，自动评估训练量",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#0f766e",
    lang: "zh-CN",
  };
}

import type { Metadata } from "next";
import { siteUrl } from "./site-url";

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, siteUrl).href;
  const fullTitle = `${title} | BitCode`;
  const image = {
    url: new URL("/og.jpg", siteUrl).href,
    width: 1200,
    height: 630,
    alt: "BitCode — Understand. Practise. Build.",
  };
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "BitCode",
      title: fullTitle,
      description,
      url,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image],
    },
  };
}

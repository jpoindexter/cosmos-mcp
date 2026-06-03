import type { ElementTile, ClusterBasic } from "./types.js";

export function formatElement(el: ElementTile) {
  const type = el.__typename?.replace("ElementTile", "") ?? "Unknown";
  return {
    id: el.id,
    type,
    title: el.websiteTitle ?? el.text ?? el.generatedCaption?.text ?? null,
    shareUrl: el.shareUrl ?? null,
    imageUrl: el.media?.url ?? null,
    sourceUrl: el.source?.url ?? null,
    author: el.source?.author?.fullName ?? el.source?.author?.username ?? null,
    caption: el.generatedCaption?.text ?? null,
    owner: el.owner?.username ?? null,
    createdAt: el.createdAt ?? null,
    isVideo: el.media?.__typename === "Video",
    hasMultipleMedia: el.hasMoreMedia ?? false,
  };
}

export function formatCluster(c: ClusterBasic) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    coverUrl: c.cover?.url ?? null,
    parentCluster: c.parentCluster
      ? { id: c.parentCluster.id, name: c.parentCluster.name }
      : null,
  };
}

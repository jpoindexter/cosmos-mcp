export const ELEMENT_MEDIA_FRAGMENT = `
  fragment ElementMedia on Media {
    mediaId url width height notSafeForWorkStatus aiGenerated __typename
    ... on StaticImage { blurHash }
    ... on AnimatedImage { blurHash video { url thumbnailUrl __typename } }
    ... on Video {
      thumbnail { hash url __typename }
      duration isStored
      mux { playbackUrl mp4Url(quality: LOW) downloadableUrl: mp4Url(quality: HIGH) __typename }
    }
  }
`;

export const ELEMENT_TILE_FRAGMENT = `
  fragment ElementTile on ElementTile {
    __typename id shareUrl createdAt
    generatedCaption { text __typename }
    source { url author { username fullName profileUrl __typename } __typename }
    owner { username __typename }
    ... on MediaElementTile {
      hasMoreMedia
      media { ...ElementMedia }
      multipleMedia { ...ElementMedia }
    }
    ... on WebsiteElementTile {
      media { ...ElementMedia }
      websiteTitle: title
      websiteDescription: description
    }
    ... on TextElementTile { text }
  }
`;

export const ELEMENT_TILE_FULL = `
  ${ELEMENT_TILE_FRAGMENT}
  ${ELEMENT_MEDIA_FRAGMENT}
`;

export const CLUSTER_FIELDS = `id name slug cover { url blurHash } parentCluster { id name slug }`;

export const CLUSTER_DETAIL_FIELDS = `
  id name slug description isPrivate isPublicElementsCluster
  followersCount numberOfElements
  cover { url blurHash width height }
  parentCluster { id name slug }
  owner { id username fullName avatarUrl isPremium }
`;

export const LIST_META = `meta { nextPageCursor count __typename }`;

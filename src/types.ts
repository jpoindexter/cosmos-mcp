export type ElementId = number;
export type ClusterId = number;
export type UserId = number;

export interface ElementMedia {
  mediaId?: string;
  url: string;
  width?: number;
  height?: number;
  blurHash?: string;
  notSafeForWorkStatus?: string;
  aiGenerated?: boolean;
  __typename?: string;
  video?: { url: string; thumbnailUrl: string } | null;
  thumbnail?: { url: string; hash: string } | null;
  duration?: number;
  mux?: { playbackUrl: string; mp4Url: string; downloadableUrl: string } | null;
}

export interface ElementSource {
  url?: string;
  author?: { username?: string; fullName?: string | null; profileUrl?: string; avatarUrl?: string | null } | null;
}

export interface ElementTile {
  id: ElementId;
  __typename?: string;
  shareUrl?: string;
  createdAt?: string;
  generatedCaption?: { text: string } | null;
  source?: ElementSource | null;
  owner?: { username: string } | null;
  media?: ElementMedia | null;
  multipleMedia?: ElementMedia[];
  hasMoreMedia?: boolean;
  websiteTitle?: string | null;
  websiteDescription?: string | null;
  text?: string | null;
}

export interface ListMeta {
  nextPageCursor?: string | null;
  count?: number;
}

export interface Cover {
  url: string;
  blurHash?: string;
  width?: number;
  height?: number;
}

export interface ClusterBasic {
  id: ClusterId;
  name: string;
  slug: string;
  isPublicElementsCluster?: boolean;
  cover?: Cover | null;
  parentCluster?: { id: ClusterId; name: string; slug: string } | null;
}

export interface ClusterDetail extends ClusterBasic {
  description?: string | null;
  isPrivate?: boolean;
  followersCount?: number;
  numberOfElements?: number;
  owner?: UserBasic;
}

export interface UserBasic {
  id: UserId;
  username: string;
  fullName?: string;
  avatarUrl?: string;
  isPremium?: boolean;
}

export interface UserProfile extends UserBasic {
  email?: string;
  bio?: string | null;
  websiteUrl?: string | null;
}

export interface ConnectableClusterItem {
  cluster: {
    id: number;
    name: string;
    slug: string;
    coverImage?: { url: string } | null;
    isPrivate?: boolean;
    numberOfElements?: number;
  };
  hasConnections: boolean;
}

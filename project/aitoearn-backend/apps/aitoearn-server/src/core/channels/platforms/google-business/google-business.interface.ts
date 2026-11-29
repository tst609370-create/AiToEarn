export enum GoogleBusinessOAuthGrantType {
  AuthorizationCode = 'authorization_code',
  RefreshToken = 'refresh_token',
}

export interface GoogleBusinessLocation {
  name: string
  title: string
  websiteUri?: string
  metadata?: {
    canDelete?: boolean
    mapsUri?: string
    newReviewUri?: string
    placeId?: string
  }
  profile?: {
    description?: string
  }
  storefrontAddress?: {
    addressLines?: string[]
    locality?: string
    administrativeArea?: string
    postalCode?: string
    regionCode?: string
  }
  regularHours?: {
    periods?: GoogleBusinessTimePeriod[]
  }
  moreHours?: Array<{
    hoursTypeId?: string
    periods?: GoogleBusinessTimePeriod[]
  }>
  serviceItems?: GoogleBusinessServiceItem[]
}

export interface GoogleBusinessTimePeriod {
  openDay?: string
  openTime?: string
  closeDay?: string
  closeTime?: string
}

export interface GoogleBusinessServiceItem {
  structuredServiceItem?: {
    serviceTypeId?: string
    description?: string
  }
  freeFormServiceItem?: {
    categoryId?: string
    label?: {
      displayName?: string
      description?: string
    }
  }
}

export interface GoogleBusinessFollowersMetadata {
  count?: number | string
}

export interface GoogleBusinessAccount {
  name: string
  accountName: string
  type: string
  role: string
  verificationState?: string
}

export enum GoogleBusinessLocalPostTopicType {
  Standard = 'STANDARD',
  Event = 'EVENT',
  Offer = 'OFFER',
}

export enum GoogleBusinessCallToActionType {
  Book = 'BOOK',
  Order = 'ORDER',
  Shop = 'SHOP',
  LearnMore = 'LEARN_MORE',
  SignUp = 'SIGN_UP',
  Call = 'CALL',
}

export enum GoogleBusinessStarRating {
  One = 'ONE',
  Two = 'TWO',
  Three = 'THREE',
  Four = 'FOUR',
  Five = 'FIVE',
}

export interface GoogleBusinessDate {
  year: number
  month: number
  day: number
}

export interface GoogleBusinessLocalPostInput {
  languageCode?: string
  summary?: string
  topicType: GoogleBusinessLocalPostTopicType
  callToAction?: {
    actionType: GoogleBusinessCallToActionType
    url?: string
  }
  media?: Array<{
    mediaFormat: 'PHOTO'
    sourceUrl: string
  }>
  event?: {
    title: string
    schedule: {
      startDate: GoogleBusinessDate
      endDate: GoogleBusinessDate
    }
  }
  offer?: {
    couponCode?: string
    redeemOnlineUrl?: string
    termsConditions?: string
  }
}

export interface GoogleBusinessLocalPost extends Partial<Omit<GoogleBusinessLocalPostInput, 'media'>> {
  name: string
  state?: string
  searchUrl?: string
  createTime?: string
  updateTime?: string
  media?: Array<{
    mediaFormat: 'PHOTO'
    sourceUrl?: string
    googleUrl?: string
  }>
}

export interface GoogleBusinessLocalPostListResponse {
  localPosts?: GoogleBusinessLocalPost[]
  nextPageToken?: string
}

export interface GoogleBusinessReviewReply {
  comment: string
  updateTime?: string
}

export interface GoogleBusinessReview {
  name: string
  reviewId?: string
  reviewer?: {
    displayName?: string
    profilePhotoUrl?: string
    isAnonymous?: boolean
  }
  starRating?: GoogleBusinessStarRating
  comment?: string
  createTime?: string
  updateTime?: string
  reviewReply?: GoogleBusinessReviewReply
}

export interface GoogleBusinessReviewListResponse {
  reviews?: GoogleBusinessReview[]
  averageRating?: number
  totalReviewCount?: number
  nextPageToken?: string
}

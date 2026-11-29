import type { CredentialContext } from '../platforms.interface'
import { ResponseCode } from '@yikart/common'
import { PlatformErrorCategory } from '../platforms.exception'
import { GoogleBusinessPlatformException } from './google-business.exception'
import { GoogleBusinessStarRating } from './google-business.interface'

const LOCATION_RESOURCE_PATTERN = /^accounts\/[^/]+\/locations\/[^/]+$/
const REVIEW_REPLY_SUFFIX = '/reply'

export function resolveLocationName(credential: CredentialContext, endpoint: string, accountId?: string): string {
  const locationName = credential.platformUid
  if (!locationName || !LOCATION_RESOURCE_PATTERN.test(locationName)) {
    throw GoogleBusinessPlatformException.validation({
      code: ResponseCode.ChannelPlatformAccountMissing,
      category: PlatformErrorCategory.Auth,
      context: { endpoint, accountId },
    })
  }
  return locationName
}

export function isChildResourceOf(locationName: string, resourceName: string, collection: 'reviews' | 'localPosts'): boolean {
  const prefix = `${locationName}/${collection}/`
  if (!resourceName.startsWith(prefix)) {
    return false
  }
  const id = resourceName.slice(prefix.length)
  return id.length > 0 && !id.includes('/')
}

export function assertChildResourceOf(
  locationName: string,
  resourceName: string,
  collection: 'reviews' | 'localPosts',
  endpoint: string,
): void {
  if (!isChildResourceOf(locationName, resourceName, collection)) {
    throw GoogleBusinessPlatformException.validation({
      code: ResponseCode.ChannelPlatformWorkNotFound,
      category: PlatformErrorCategory.NotFound,
      context: { endpoint, metadata: { resourceName } },
    })
  }
}

export function toReviewReplyId(reviewName: string): string {
  return `${reviewName}${REVIEW_REPLY_SUFFIX}`
}

export function parseReviewReplyId(commentId: string): string | undefined {
  return commentId.endsWith(REVIEW_REPLY_SUFFIX)
    ? commentId.slice(0, -REVIEW_REPLY_SUFFIX.length)
    : undefined
}

const STAR_VALUES: Record<GoogleBusinessStarRating, number> = {
  [GoogleBusinessStarRating.One]: 1,
  [GoogleBusinessStarRating.Two]: 2,
  [GoogleBusinessStarRating.Three]: 3,
  [GoogleBusinessStarRating.Four]: 4,
  [GoogleBusinessStarRating.Five]: 5,
}

export function starRatingToNumber(rating?: GoogleBusinessStarRating): number | undefined {
  return rating ? STAR_VALUES[rating] : undefined
}

export function toGoogleDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return { year, month, day }
}

import type {
  ChannelComment,
  ChannelCommentListResult,
  ChannelEngagementActionResult,
  EngagementCommentInput,
  EngagementDeleteInput,
  EngagementListInput,
  EngagementProvider,
} from '../platforms.interface'
import type { GoogleBusinessReview } from './google-business.interface'
import { Injectable } from '@nestjs/common'
import { AppException, ResponseCode } from '@yikart/common'
import {
  ChannelEngagementActionType,
  ChannelEngagementTargetType,
  ChannelPaginationMode,
} from '../platforms.interface'
import { parsePlatformDate } from '../platforms.utils'
import { GoogleBusinessService } from './google-business.service'
import {
  assertChildResourceOf,
  parseReviewReplyId,
  resolveLocationName,
  starRatingToNumber,
  toReviewReplyId,
} from './google-business.utils'

/**
 * Google 商家的“评论”即顾客评价（Review），挂在地点上而不是动态上：
 * listComments 的 platformWorkId 传地点资源名（accounts/x/locations/y），
 * 回复评价时 parentCommentId 传评价资源名。
 */
@Injectable()
export class GoogleBusinessEngagementProvider implements EngagementProvider {
  readonly commentPagination = {
    mode: ChannelPaginationMode.Cursor,
    defaultLimit: 20,
    maxLimit: 50,
    supportsPrevious: false,
  } as const

  constructor(private readonly googleBusinessService: GoogleBusinessService) {}

  async listComments(input: EngagementListInput): Promise<ChannelCommentListResult> {
    const locationName = resolveLocationName(input.credential, 'listReviews', input.accountId)
    const limit = input.pagination.limit ?? this.commentPagination.defaultLimit
    const response = await this.googleBusinessService.listReviews(
      input.credential.accessToken,
      locationName,
      { pageSize: limit, pageToken: input.pagination.cursor },
    )

    return {
      items: (response.reviews ?? []).flatMap(review => this.mapReview(review, locationName)),
      pagination: {
        mode: ChannelPaginationMode.Cursor,
        nextCursor: response.nextPageToken,
        hasNext: Boolean(response.nextPageToken),
        hasPrevious: false,
        limit,
      },
    }
  }

  async createComment(input: EngagementCommentInput): Promise<ChannelEngagementActionResult> {
    if (!input.replyToId) {
      throw new AppException(ResponseCode.ChannelPlatformOperationNotSupported, {
        platform: input.platform,
        capability: 'engagement.createComment.withoutReview',
      })
    }
    const locationName = resolveLocationName(input.credential, 'replyReview', input.accountId)
    const reviewName = parseReviewReplyId(input.replyToId) ?? input.replyToId
    assertChildResourceOf(locationName, reviewName, 'reviews', 'replyReview')

    const reply = await this.googleBusinessService.updateReviewReply(
      input.credential.accessToken,
      reviewName,
      input.content,
    )

    return {
      actionType: ChannelEngagementActionType.Reply,
      targetType: ChannelEngagementTargetType.Comment,
      targetId: reviewName,
      platformActionId: toReviewReplyId(reviewName),
      success: true,
      createdAt: parsePlatformDate(reply.updateTime) ?? new Date(),
    }
  }

  async deleteComment(input: EngagementDeleteInput): Promise<ChannelEngagementActionResult> {
    const reviewName = parseReviewReplyId(input.commentId)
    if (!reviewName) {
      throw new AppException(ResponseCode.ChannelPlatformOperationNotSupported, {
        platform: input.platform,
        capability: 'engagement.deleteComment.customerReview',
      })
    }
    const locationName = resolveLocationName(input.credential, 'deleteReviewReply', input.accountId)
    assertChildResourceOf(locationName, reviewName, 'reviews', 'deleteReviewReply')

    await this.googleBusinessService.deleteReviewReply(input.credential.accessToken, reviewName)

    return {
      actionType: ChannelEngagementActionType.DeleteComment,
      targetType: ChannelEngagementTargetType.Comment,
      targetId: input.commentId,
      success: true,
      createdAt: new Date(),
    }
  }

  private mapReview(review: GoogleBusinessReview, locationName: string): ChannelComment[] {
    const rating = starRatingToNumber(review.starRating)
    const text = review.comment ?? ''
    const item: ChannelComment = {
      platformCommentId: review.name,
      platformWorkId: locationName,
      authorName: review.reviewer?.isAnonymous ? undefined : review.reviewer?.displayName,
      content: rating ? `[${rating}★] ${text}`.trim() : text,
      createdAt: parsePlatformDate(review.createTime),
      replyCount: review.reviewReply ? 1 : 0,
    }

    if (!review.reviewReply) {
      return [item]
    }

    return [item, {
      platformCommentId: toReviewReplyId(review.name),
      platformWorkId: locationName,
      parentCommentId: review.name,
      content: review.reviewReply.comment,
      createdAt: parsePlatformDate(review.reviewReply.updateTime),
    }]
  }
}

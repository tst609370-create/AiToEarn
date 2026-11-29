import { AccountType } from '@yikart/common'
import { describe, expect, it, vi } from 'vitest'
import { ChannelEngagementActionType, ChannelPaginationDirection } from '../platforms.interface'
import { GoogleBusinessEngagementProvider } from './google-business-engagement.provider'
import { GoogleBusinessStarRating } from './google-business.interface'

const LOCATION = 'accounts/111/locations/222'
const REVIEW = `${LOCATION}/reviews/r1`
const credential = { accessToken: 'token', platformUid: LOCATION }

function createProvider() {
  const service = {
    listReviews: vi.fn().mockResolvedValue({
      reviews: [
        {
          name: REVIEW,
          reviewer: { displayName: 'Alice' },
          starRating: GoogleBusinessStarRating.Four,
          comment: '服务很好',
          createTime: '2026-11-20T08:00:00Z',
          reviewReply: { comment: '谢谢光临', updateTime: '2026-11-21T08:00:00Z' },
        },
        {
          name: `${LOCATION}/reviews/r2`,
          reviewer: { displayName: 'Hidden', isAnonymous: true },
          starRating: GoogleBusinessStarRating.Two,
        },
      ],
      nextPageToken: 'next-1',
    }),
    updateReviewReply: vi.fn().mockResolvedValue({ comment: 'ok', updateTime: '2026-11-29T00:00:00Z' }),
    deleteReviewReply: vi.fn().mockResolvedValue(undefined),
  }
  return { service, provider: new GoogleBusinessEngagementProvider(service as never) }
}

describe('google business engagement provider', () => {
  it('lists reviews of the bound location with ratings and owner replies', async () => {
    const { service, provider } = createProvider()

    const result = await provider.listComments({
      accountId: 'acc-1',
      platform: AccountType.GoogleBusiness,
      platformWorkId: LOCATION,
      credential,
      pagination: { direction: ChannelPaginationDirection.Next, limit: 10, cursor: 'c0' },
    })

    expect(service.listReviews).toHaveBeenCalledWith('token', LOCATION, { pageSize: 10, pageToken: 'c0' })
    expect(result.items).toEqual([
      expect.objectContaining({ platformCommentId: REVIEW, authorName: 'Alice', content: '[4★] 服务很好', replyCount: 1 }),
      expect.objectContaining({ platformCommentId: `${REVIEW}/reply`, parentCommentId: REVIEW, content: '谢谢光临' }),
      expect.objectContaining({ platformCommentId: `${LOCATION}/reviews/r2`, authorName: undefined, content: '[2★]', replyCount: 0 }),
    ])
    expect(result.pagination).toMatchObject({ nextCursor: 'next-1', hasNext: true })
  })

  it('replies to a review of the bound location', async () => {
    const { service, provider } = createProvider()

    const result = await provider.createComment({
      accountId: 'acc-1',
      platform: AccountType.GoogleBusiness,
      platformWorkId: LOCATION,
      credential,
      content: '感谢您的评价',
      replyToId: REVIEW,
    })

    expect(service.updateReviewReply).toHaveBeenCalledWith('token', REVIEW, '感谢您的评价')
    expect(result).toMatchObject({ actionType: ChannelEngagementActionType.Reply, targetId: REVIEW, success: true })
  })

  it('refuses replies without a review or to another location', async () => {
    const { service, provider } = createProvider()
    const base = { accountId: 'acc-1', platform: AccountType.GoogleBusiness, platformWorkId: LOCATION, credential, content: 'x' }

    await expect(provider.createComment(base)).rejects.toThrow()
    await expect(provider.createComment({ ...base, replyToId: 'accounts/9/locations/9/reviews/r1' })).rejects.toThrow()
    expect(service.updateReviewReply).not.toHaveBeenCalled()
  })

  it('deletes only the owner reply, never the customer review', async () => {
    const { service, provider } = createProvider()
    const base = { accountId: 'acc-1', platform: AccountType.GoogleBusiness, credential }

    await expect(provider.deleteComment({ ...base, commentId: REVIEW })).rejects.toThrow()
    await provider.deleteComment({ ...base, commentId: `${REVIEW}/reply` })
    expect(service.deleteReviewReply).toHaveBeenCalledTimes(1)
    expect(service.deleteReviewReply).toHaveBeenCalledWith('token', REVIEW)
  })
})

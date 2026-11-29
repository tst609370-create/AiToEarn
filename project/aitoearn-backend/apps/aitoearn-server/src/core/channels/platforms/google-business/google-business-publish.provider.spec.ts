import { AccountType } from '@yikart/common'
import { describe, expect, it, vi } from 'vitest'
import { PublishMediaType } from '../platforms.interface'
import { PublishValidationIssueCode } from '../publish.schema'
import { GoogleBusinessPublishProvider } from './google-business-publish.provider'
import { GoogleBusinessCallToActionType, GoogleBusinessLocalPostTopicType } from './google-business.interface'

const LOCATION = 'accounts/111/locations/222'

function createProvider() {
  const service = {
    createLocalPost: vi.fn().mockResolvedValue({
      name: `${LOCATION}/localPosts/333`,
      searchUrl: 'https://local.google.com/place?id=1&use=posts&lpsid=333',
    }),
    deleteLocalPost: vi.fn().mockResolvedValue(undefined),
  }
  return { service, provider: new GoogleBusinessPublishProvider(service as never) }
}

const baseInput = {
  platform: AccountType.GoogleBusiness,
  accountId: 'acc-1',
}

describe('google business publish provider', () => {
  it('publishes a standard post with photo and call to action to the bound location', async () => {
    const { service, provider } = createProvider()

    const result = await provider.publish({
      ...baseInput,
      taskId: 'task-1',
      content: {
        body: ' 本周新品上架 ',
        media: [{ url: 'https://cdn.example.test/a.jpg', metadata: { type: PublishMediaType.Image } }],
      },
      option: {
        topicType: GoogleBusinessLocalPostTopicType.Standard,
        callToAction: { actionType: GoogleBusinessCallToActionType.LearnMore, url: 'https://shop.example.test' },
      },
      credential: { accessToken: 'token', platformUid: LOCATION },
    })

    expect(service.createLocalPost).toHaveBeenCalledWith('token', LOCATION, {
      topicType: 'STANDARD',
      summary: '本周新品上架',
      callToAction: { actionType: 'LEARN_MORE', url: 'https://shop.example.test' },
      media: [{ mediaFormat: 'PHOTO', sourceUrl: 'https://cdn.example.test/a.jpg' }],
    })
    expect(result).toMatchObject({
      status: 200,
      platformWorkId: `${LOCATION}/localPosts/333`,
      permalink: expect.stringContaining('lpsid=333'),
    })
  })

  it('builds an offer post with schedule and coupon, title falling back to content title', () => {
    const { provider } = createProvider()

    const post = provider.buildLocalPost(
      { title: '双十二满减', body: '全场 8 折', media: [] },
      {
        topicType: GoogleBusinessLocalPostTopicType.Offer,
        event: { startDate: '2026-12-01', endDate: '2026-12-12' },
        offer: { couponCode: 'SAVE20' },
        callToAction: { actionType: GoogleBusinessCallToActionType.Shop, url: 'https://x.test' },
      },
    )

    expect(post).toEqual({
      topicType: 'OFFER',
      summary: '全场 8 折',
      event: {
        title: '双十二满减',
        schedule: {
          startDate: { year: 2026, month: 12, day: 1 },
          endDate: { year: 2026, month: 12, day: 12 },
        },
      },
      offer: { couponCode: 'SAVE20' },
    })
  })

  it('rejects event posts without schedule, videos and CTA without url', async () => {
    const { provider } = createProvider()

    const result = await provider.validate({
      ...baseInput,
      content: {
        body: 'hello',
        media: [{ url: 'https://cdn.example.test/a.mp4', metadata: { type: PublishMediaType.Video } }],
      },
      option: {
        topicType: GoogleBusinessLocalPostTopicType.Event,
        callToAction: { actionType: GoogleBusinessCallToActionType.Book },
      },
    })

    expect(result.valid).toBe(false)
    expect(result.issues?.map(issue => issue.path.join('.'))).toEqual([
      'content.media.0',
      'option.event',
      'option.callToAction.url',
    ])
  })

  it('accepts a plain text post and rejects empty content', async () => {
    const { provider } = createProvider()

    await expect(provider.validate({ ...baseInput, content: { body: '营业时间调整', media: [] } }))
      .resolves
      .toEqual({ valid: true, issues: undefined })

    const empty = await provider.validate({ ...baseInput, content: { body: ' ', media: [] } })
    expect(empty.issues?.[0]?.code).toBe(PublishValidationIssueCode.Required)
  })

  it('refuses to publish when the account is not bound to a location', async () => {
    const { provider } = createProvider()

    await expect(provider.publish({
      ...baseInput,
      taskId: 'task-2',
      content: { body: 'x', media: [] },
      credential: { accessToken: 'token', platformUid: 'google-user-sub' },
    })).rejects.toThrow()
  })

  it('only deletes posts that belong to the bound location', async () => {
    const { service, provider } = createProvider()
    const credential = { accessToken: 'token', platformUid: LOCATION }

    await expect(provider.cancel({
      taskId: 't',
      platform: AccountType.GoogleBusiness,
      platformWorkId: 'accounts/999/locations/1/localPosts/2',
      credential,
    })).rejects.toThrow()
    expect(service.deleteLocalPost).not.toHaveBeenCalled()

    await expect(provider.cancel({
      taskId: 't',
      platform: AccountType.GoogleBusiness,
      platformWorkId: `${LOCATION}/localPosts/333`,
      credential,
    })).resolves.toEqual({ canceled: true })
  })
})

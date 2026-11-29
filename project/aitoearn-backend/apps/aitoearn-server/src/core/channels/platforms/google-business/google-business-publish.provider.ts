import type {
  NormalizedPublishTask,
  PublishCancelInput,
  PublishCancelResult,
  PublishContentInput,
  PublishMediaInput,
  PublishNormalizeInput,
  PublishProvider,
  PublishProviderResult,
  PublishPublishInput,
  PublishValidateInput,
  PublishValidationResult,
} from '../platforms.interface'
import type { GoogleBusinessLocalPostInput } from './google-business.interface'
import type { GoogleBusinessOption, GoogleBusinessPublishDataOption } from './google-business.schema'
import { Injectable, Logger } from '@nestjs/common'
import { AccountType } from '@yikart/common'
import { PublishMediaType } from '../platforms.interface'
import { hasUrlPathExtension } from '../platforms.utils'
import {
  PublishValidationField,
  PublishValidationIssueCode,
} from '../publish.schema'
import { GOOGLE_BUSINESS_IMAGE_FORMATS, GOOGLE_BUSINESS_MAX_SUMMARY_LENGTH } from './google-business.constants'
import {
  GoogleBusinessCallToActionType,
  GoogleBusinessLocalPostTopicType,
} from './google-business.interface'
import { GoogleBusinessOptionSchema } from './google-business.schema'
import { GoogleBusinessService } from './google-business.service'
import { assertChildResourceOf, resolveLocationName, toGoogleDate } from './google-business.utils'

type ValidationIssues = NonNullable<PublishValidationResult['issues']>

@Injectable()
export class GoogleBusinessPublishProvider implements PublishProvider<GoogleBusinessOption, GoogleBusinessPublishDataOption> {
  private readonly logger = new Logger(GoogleBusinessPublishProvider.name)

  readonly platform = AccountType.GoogleBusiness

  constructor(private readonly googleBusinessService: GoogleBusinessService) {}

  async validate(input: PublishValidateInput<GoogleBusinessOption>): Promise<PublishValidationResult> {
    const issues: ValidationIssues = []
    const parsed = GoogleBusinessOptionSchema.safeParse(input.option ?? {})

    if (!parsed.success) {
      issues.push({
        code: PublishValidationIssueCode.InvalidOption,
        path: ['option'],
        params: { field: PublishValidationField.Option },
      })
      return { valid: false, issues }
    }

    issues.push(...this.validateContent(input.content, parsed.data))
    issues.push(...this.validateOption(input.content, parsed.data))

    return { valid: issues.length === 0, issues: issues.length ? issues : undefined }
  }

  async normalize(input: PublishNormalizeInput<GoogleBusinessOption>): Promise<NormalizedPublishTask<GoogleBusinessOption>> {
    return {
      content: input.content,
      option: GoogleBusinessOptionSchema.parse(input.option ?? {}),
    }
  }

  async publish(input: PublishPublishInput<GoogleBusinessOption>): Promise<PublishProviderResult<GoogleBusinessPublishDataOption>> {
    const locationName = resolveLocationName(input.credential, 'publish', input.accountId)
    const option = GoogleBusinessOptionSchema.parse(input.option ?? {})
    const body = this.buildLocalPost(input.content, option)

    const post = await this.googleBusinessService.createLocalPost(
      input.credential.accessToken,
      locationName,
      body,
    )

    return {
      status: 200,
      platformWorkId: post.name,
      permalink: post.searchUrl,
      dataOption: { locationName, searchUrl: post.searchUrl },
    }
  }

  async cancel(input: PublishCancelInput): Promise<PublishCancelResult> {
    const locationName = resolveLocationName(input.credential, 'cancel')
    assertChildResourceOf(locationName, input.platformWorkId, 'localPosts', 'cancel')
    try {
      await this.googleBusinessService.deleteLocalPost(input.credential.accessToken, input.platformWorkId)
      return { canceled: true }
    }
    catch (err) {
      this.logger.error(err, `Failed to delete Google Business local post ${input.platformWorkId}`)
      return { canceled: false }
    }
  }

  buildLocalPost(content: PublishContentInput, option: GoogleBusinessOption): GoogleBusinessLocalPostInput {
    const summary = content.body?.trim()
    const image = content.media.find(media => this.isImage(media))
    const needsSchedule = option.topicType !== GoogleBusinessLocalPostTopicType.Standard

    return {
      topicType: option.topicType,
      ...(option.languageCode && { languageCode: option.languageCode }),
      ...(summary && { summary }),
      ...(option.callToAction && option.topicType !== GoogleBusinessLocalPostTopicType.Offer && {
        callToAction: {
          actionType: option.callToAction.actionType,
          ...(option.callToAction.actionType !== GoogleBusinessCallToActionType.Call && option.callToAction.url && {
            url: option.callToAction.url,
          }),
        },
      }),
      ...(image && { media: [{ mediaFormat: 'PHOTO' as const, sourceUrl: image.url }] }),
      ...(needsSchedule && option.event && {
        event: {
          title: option.event.title ?? content.title?.trim() ?? '',
          schedule: {
            startDate: toGoogleDate(option.event.startDate),
            endDate: toGoogleDate(option.event.endDate),
          },
        },
      }),
      ...(option.topicType === GoogleBusinessLocalPostTopicType.Offer && option.offer && {
        offer: option.offer,
      }),
    }
  }

  private validateContent(content: PublishContentInput, option: GoogleBusinessOption): ValidationIssues {
    const issues: ValidationIssues = []
    const summary = content.body?.trim() ?? ''

    if (option.topicType === GoogleBusinessLocalPostTopicType.Standard && !summary && content.media.length === 0) {
      issues.push({
        code: PublishValidationIssueCode.Required,
        path: ['content', 'body'],
        params: { field: PublishValidationField.Text },
      })
    }

    if (summary.length > GOOGLE_BUSINESS_MAX_SUMMARY_LENGTH) {
      issues.push({
        code: PublishValidationIssueCode.TooBig,
        path: ['content', 'body'],
        params: { field: PublishValidationField.Body, maximum: GOOGLE_BUSINESS_MAX_SUMMARY_LENGTH, unit: 'characters' },
      })
    }

    content.media.forEach((media, index) => {
      if (!this.isImage(media)) {
        issues.push({
          code: PublishValidationIssueCode.UnsupportedFormat,
          path: ['content', 'media', index],
          params: { field: PublishValidationField.Image },
        })
      }
    })

    if (content.media.length > 1) {
      issues.push({
        code: PublishValidationIssueCode.TooBig,
        path: ['content', 'media'],
        params: { field: PublishValidationField.Image, maximum: 1, unit: 'items' },
      })
    }

    return issues
  }

  private validateOption(content: PublishContentInput, option: GoogleBusinessOption): ValidationIssues {
    const issues: ValidationIssues = []

    if (option.topicType !== GoogleBusinessLocalPostTopicType.Standard) {
      const title = option.event?.title ?? content.title?.trim()
      if (!option.event || !title) {
        issues.push({
          code: PublishValidationIssueCode.Required,
          path: ['option', 'event'],
          params: { field: PublishValidationField.Option },
        })
      }
      else if (option.event.endDate < option.event.startDate) {
        issues.push({
          code: PublishValidationIssueCode.InvalidOption,
          path: ['option', 'event', 'endDate'],
          params: { field: PublishValidationField.Option },
        })
      }
    }

    const cta = option.callToAction
    if (cta && cta.actionType !== GoogleBusinessCallToActionType.Call && !cta.url) {
      issues.push({
        code: PublishValidationIssueCode.Required,
        path: ['option', 'callToAction', 'url'],
        params: { field: PublishValidationField.Url },
      })
    }

    return issues
  }

  private isImage(media: PublishMediaInput): boolean {
    if (media.metadata?.type) {
      return media.metadata.type === PublishMediaType.Image
    }
    return hasUrlPathExtension(media.url, GOOGLE_BUSINESS_IMAGE_FORMATS)
  }
}

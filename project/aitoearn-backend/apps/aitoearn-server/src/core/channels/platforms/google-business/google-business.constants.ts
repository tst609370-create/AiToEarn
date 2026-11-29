import type { PlatformStaticMetadata } from '../platforms.interface'
import { AccountType } from '@yikart/common'
import { AuthType, CompletionStrategy, EditorType, PublishContentMode } from '../platforms.interface'
import { GoogleBusinessOptionSchema } from './google-business.schema'

export const GOOGLE_BUSINESS_IMAGE_FORMATS = ['jpg', 'jpeg', 'png']
export const GOOGLE_BUSINESS_MAX_SUMMARY_LENGTH = 1500

export const GOOGLE_BUSINESS_METADATA = {
  platform: AccountType.GoogleBusiness,
  displayName: { 'en-US': 'Google Business', 'zh-CN': 'Google 商家' },
  authType: AuthType.OAuth2,
  authInstructions: {
    'en-US': 'Sign in with the Google account that manages your Business Profile. Each verified location becomes a separate account.',
    'zh-CN': '使用管理 Google 商家资料的 Google 账号登录，每个已验证的商家地点会作为一个独立账号绑定。',
  },
  emptyAccountHint: {
    title: { 'en-US': 'No business locations found', 'zh-CN': '没有找到商家地点' },
    description: {
      'en-US': 'This Google account does not manage any Business Profile location yet.',
      'zh-CN': '该 Google 账号下还没有可管理的商家地点，请先在 Google 商家资料中创建并验证。',
    },
    action: {
      label: { 'en-US': 'Open Business Profile', 'zh-CN': '打开 Google 商家资料' },
      url: 'https://business.google.com/',
    },
  },
  editor: EditorType.Text,
  contentLimits: {
    modes: [PublishContentMode.Text, PublishContentMode.ImageText],
    maxTitleLength: 58,
    maxBodyLength: GOOGLE_BUSINESS_MAX_SUMMARY_LENGTH,
    maxImages: 1,
    maxVideos: 0,
  },
  mediaRules: {
    imageFormats: GOOGLE_BUSINESS_IMAGE_FORMATS,
    maxImageSize: 5 * 1024 * 1024,
    minImageWidth: 250,
    minImageHeight: 250,
  },
  topic: { supported: false },
  publishPolicy: {
    completionStrategy: CompletionStrategy.Sync,
    scheduleByPlatform: false,
    updateSupported: false,
  },
  optionSchema: GoogleBusinessOptionSchema,
} satisfies PlatformStaticMetadata

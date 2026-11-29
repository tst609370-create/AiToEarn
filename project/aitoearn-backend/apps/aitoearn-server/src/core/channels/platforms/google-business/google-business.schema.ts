import { z } from 'zod'
import { GoogleBusinessCallToActionType, GoogleBusinessLocalPostTopicType } from './google-business.interface'

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const GoogleBusinessOptionSchema = z.object({
  topicType: z.enum(GoogleBusinessLocalPostTopicType).default(GoogleBusinessLocalPostTopicType.Standard).describe('动态类型：STANDARD 普通动态 / EVENT 活动 / OFFER 优惠'),
  languageCode: z.string().min(2).max(10).optional().describe('动态语言代码，如 zh-CN、en'),
  callToAction: z.object({
    actionType: z.enum(GoogleBusinessCallToActionType).describe('行动按钮类型'),
    url: z.httpUrl().optional().describe('行动按钮链接（CALL 类型无需链接）'),
  }).optional().describe('行动按钮'),
  event: z.object({
    title: z.string().min(1).max(58).optional().describe('活动/优惠标题，缺省使用内容标题'),
    startDate: isoDateSchema.describe('开始日期 YYYY-MM-DD'),
    endDate: isoDateSchema.describe('结束日期 YYYY-MM-DD'),
  }).optional().describe('活动或优惠时间（EVENT/OFFER 必填）'),
  offer: z.object({
    couponCode: z.string().max(58).optional().describe('优惠码'),
    redeemOnlineUrl: z.httpUrl().optional().describe('在线兑换链接'),
    termsConditions: z.string().max(5000).optional().describe('使用条款'),
  }).optional().describe('优惠信息（OFFER 类型）'),
})

export type GoogleBusinessOption = z.infer<typeof GoogleBusinessOptionSchema>

export const GoogleBusinessPublishDataOptionSchema = z.object({
  locationName: z.string().min(1).describe('发布所在的 Google 商家地点资源名'),
  searchUrl: z.string().optional().describe('Google 搜索中的动态链接'),
})

export type GoogleBusinessPublishDataOption = z.infer<typeof GoogleBusinessPublishDataOptionSchema>

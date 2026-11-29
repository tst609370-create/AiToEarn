import type { ChannelWorkListItem, ChannelWorkListResult, WorkListInput, WorkOwnershipInput, WorkProvider } from '../platforms.interface'
import type { GoogleBusinessLocalPost } from './google-business.interface'
import { Injectable } from '@nestjs/common'
import { ChannelPaginationMode, PublishContentMode } from '../platforms.interface'
import { parsePlatformDate } from '../platforms.utils'
import { GoogleBusinessService } from './google-business.service'
import { isChildResourceOf, resolveLocationName } from './google-business.utils'

@Injectable()
export class GoogleBusinessWorkProvider implements WorkProvider {
  readonly listWorksPagination = {
    mode: ChannelPaginationMode.Cursor,
    defaultLimit: 20,
    maxLimit: 100,
    supportsPrevious: false,
  } as const

  constructor(private readonly googleBusinessService: GoogleBusinessService) {}

  async listWorks(input: WorkListInput): Promise<ChannelWorkListResult> {
    const locationName = resolveLocationName(input.credential, 'listLocalPosts', input.accountId)
    const limit = input.pagination.limit ?? this.listWorksPagination.defaultLimit
    const response = await this.googleBusinessService.listLocalPosts(
      input.credential.accessToken,
      locationName,
      { pageSize: limit, pageToken: input.pagination.cursor },
    )

    return {
      items: (response.localPosts ?? []).map(post => this.mapPost(post)),
      pagination: {
        mode: ChannelPaginationMode.Cursor,
        nextCursor: response.nextPageToken,
        hasNext: Boolean(response.nextPageToken),
        hasPrevious: false,
        limit,
      },
    }
  }

  async verifyOwnership(input: WorkOwnershipInput): Promise<boolean> {
    const locationName = resolveLocationName(input.credential, 'verifyOwnership', input.accountId)
    return isChildResourceOf(locationName, input.platformWorkId, 'localPosts')
  }

  private mapPost(post: GoogleBusinessLocalPost): ChannelWorkListItem {
    const cover = post.media?.[0]
    return {
      platformWorkId: post.name,
      contentMode: cover ? PublishContentMode.ImageText : PublishContentMode.Text,
      title: post.event?.title,
      description: post.summary,
      url: post.searchUrl,
      coverUrl: cover?.googleUrl ?? cover?.sourceUrl,
      publishedAt: parsePlatformDate(post.createTime),
      status: post.state,
    }
  }
}

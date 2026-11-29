/**
 * GoogleBusinessParams - Google 商家（Google 地图）动态参数设置
 */
import type { ForwardedRef, ReactNode } from 'react'
import type {
  IPlatsParamsProps,
  IPlatsParamsRef,
} from '@/components/PublishDialog/compoents/PlatParamsSetting/plats/plats.type'
import type { IPlatOption } from '@/components/PublishDialog/publishDialog.type'
import { forwardRef, memo, useCallback } from 'react'
import { useTransClient } from '@/app/i18n/client'
import usePlatParamsCommon from '@/components/PublishDialog/compoents/PlatParamsSetting/hooks/usePlatParamsCoomon'
import PubParmasTextarea from '@/components/PublishDialog/compoents/PubParmasTextarea'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/utils/className'

type GoogleBusinessOption = NonNullable<IPlatOption['google_business']>

const POST_TYPES = ['STANDARD', 'EVENT', 'OFFER'] as const
const BUTTON_TYPES = ['BOOK', 'ORDER', 'SHOP', 'LEARN_MORE', 'SIGN_UP', 'CALL'] as const
const NO_BUTTON = 'NONE'

function Row({ label, isMobile, children }: { label: string, isMobile?: boolean, children: ReactNode }) {
  return (
    <div className={cn('flex mt-2.5', isMobile ? 'flex-col gap-1.5' : 'items-center h-8')}>
      <div className={cn('shrink-0', isMobile ? 'text-sm font-medium' : 'w-[90px] mr-2.5')}>
        {label}
      </div>
      <div className="flex flex-1 items-center gap-2">{children}</div>
    </div>
  )
}

const GoogleBusinessParams = memo(
  forwardRef(
    (
      { pubItem, isMobile }: IPlatsParamsProps,
      ref: ForwardedRef<IPlatsParamsRef>,
    ) => {
      const { t } = useTransClient('googleBusiness')
      const { pubParmasTextareaCommonParams, setOnePubParams } = usePlatParamsCommon(
        pubItem,
        isMobile,
      )
      const value: GoogleBusinessOption = pubItem.params.option.google_business ?? {}
      const topicType = value.topicType ?? 'STANDARD'
      const hasSchedule = topicType !== 'STANDARD'

      const update = useCallback((patch: Partial<GoogleBusinessOption>) => {
        setOnePubParams(
          {
            option: {
              ...pubItem.params.option,
              google_business: { ...pubItem.params.option.google_business, ...patch },
            },
          },
          pubItem.account.id,
        )
      }, [pubItem.account.id, pubItem.params.option, setOnePubParams])

      return (
        <PubParmasTextarea
          {...pubParmasTextareaCommonParams}
          extend={(
            <>
              <Row label={t('postType')} isMobile={isMobile}>
                <Select value={topicType} onValueChange={next => update({ topicType: next as GoogleBusinessOption['topicType'] })}>
                  <SelectTrigger className="w-full h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POST_TYPES.map(type => (
                      <SelectItem key={type} value={type}>{t(`postTypes.${type}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Row>

              {hasSchedule && (
                <>
                  <Row label={t('eventTitle')} isMobile={isMobile}>
                    <Input
                      className="h-8"
                      maxLength={58}
                      value={value.eventTitle ?? ''}
                      placeholder={t('eventTitlePlaceholder')}
                      onChange={e => update({ eventTitle: e.target.value })}
                    />
                  </Row>
                  <Row label={t('startDate')} isMobile={isMobile}>
                    <Input
                      type="date"
                      className="h-8"
                      value={value.startDate ?? ''}
                      onChange={e => update({ startDate: e.target.value })}
                    />
                    <span className="shrink-0 text-sm text-muted-foreground">{t('endDate')}</span>
                    <Input
                      type="date"
                      className="h-8"
                      value={value.endDate ?? ''}
                      min={value.startDate}
                      onChange={e => update({ endDate: e.target.value })}
                    />
                  </Row>
                </>
              )}

              {topicType === 'OFFER'
                ? (
                    <>
                      <Row label={t('couponCode')} isMobile={isMobile}>
                        <Input className="h-8" maxLength={58} value={value.couponCode ?? ''} onChange={e => update({ couponCode: e.target.value })} />
                      </Row>
                      <Row label={t('redeemUrl')} isMobile={isMobile}>
                        <Input className="h-8" type="url" value={value.redeemOnlineUrl ?? ''} onChange={e => update({ redeemOnlineUrl: e.target.value })} />
                      </Row>
                      <Row label={t('terms')} isMobile={isMobile}>
                        <Input className="h-8" value={value.termsConditions ?? ''} onChange={e => update({ termsConditions: e.target.value })} />
                      </Row>
                    </>
                  )
                : (
                    <Row label={t('button')} isMobile={isMobile}>
                      <Select
                        value={value.actionType ?? NO_BUTTON}
                        onValueChange={next => update({ actionType: next === NO_BUTTON ? undefined : next as GoogleBusinessOption['actionType'] })}
                      >
                        <SelectTrigger className="w-40 h-8 shrink-0">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_BUTTON}>{t('buttonNone')}</SelectItem>
                          {BUTTON_TYPES.map(type => (
                            <SelectItem key={type} value={type}>{t(`buttons.${type}`)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {value.actionType && value.actionType !== 'CALL' && (
                        <Input
                          className="h-8"
                          type="url"
                          placeholder={t('buttonUrl')}
                          value={value.actionUrl ?? ''}
                          onChange={e => update({ actionUrl: e.target.value })}
                        />
                      )}
                    </Row>
                  )}

              <div className="mt-2 text-xs text-muted-foreground">{t('tips')}</div>
            </>
          )}
        />
      )
    },
  ),
)

export default GoogleBusinessParams

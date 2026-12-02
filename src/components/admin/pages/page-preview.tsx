import Cookies from 'js-cookie';
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Container } from 'react-bootstrap';
import {
	AnalyticsNativeEventTypeId,
	BACKGROUND_COLOR_ID,
	Content,
	PageDetailModel,
	PageRowMailingListModel,
	ROW_PADDING_ID,
	ROW_TYPE_ID,
	Tag,
} from '@/lib/models';
import PageHeader from '@/components/page-header';
import { HEADER_HEIGHT } from '@/components/header-v2';
import { getRendererForPageRow, MailingListModal } from '@/components/admin/pages';
import { analyticsService, resourceLibraryService } from '@/lib/services';
import AsyncWrapper from '@/components/async-page';
import { useLocation, useSearchParams } from 'react-router-dom';
import { getPageRowAnchorDomId, getPageRowAnchorDomIdFromHash } from '@/lib/utils';

const cookieNameForPage = (pageId: string) => `ALREADY_SHOWED_SUB_MODAL_${pageId}`;

interface PagePreviewProps {
	page: PageDetailModel;
	enableAnalytics: boolean;
	previewViewport?: 'desktop' | 'mobile';
}

const ROW_PADDING_TOP_CLASS_BY_ID: Record<ROW_PADDING_ID, string> = {
	[ROW_PADDING_ID.NONE]: '',
	[ROW_PADDING_ID.SMALL]: 'pt-12',
	[ROW_PADDING_ID.MEDIUM]: 'pt-16',
	[ROW_PADDING_ID.LARGE]: 'pt-20',
};

const ROW_PADDING_BOTTOM_CLASS_BY_ID: Record<ROW_PADDING_ID, string> = {
	[ROW_PADDING_ID.NONE]: '',
	[ROW_PADDING_ID.SMALL]: 'pb-12',
	[ROW_PADDING_ID.MEDIUM]: 'pb-16',
	[ROW_PADDING_ID.LARGE]: 'pb-20',
};

const getRowPaddingClassName = (paddingTopId?: ROW_PADDING_ID, paddingBottomId?: ROW_PADDING_ID) =>
	[
		ROW_PADDING_TOP_CLASS_BY_ID[paddingTopId ?? ROW_PADDING_ID.MEDIUM],
		ROW_PADDING_BOTTOM_CLASS_BY_ID[paddingBottomId ?? ROW_PADDING_ID.MEDIUM],
	]
		.filter(Boolean)
		.join(' ');

const PAGE_ROW_ANCHOR_STYLE: React.CSSProperties = {
	scrollMarginTop: HEADER_HEIGHT + 16,
};

const getPageRowAnchorProps = (pageRowAnchorId?: string) =>
	pageRowAnchorId
		? {
				id: getPageRowAnchorDomId(pageRowAnchorId),
				style: PAGE_ROW_ANCHOR_STYLE,
		  }
		: {};

const PageRowAnchorScroller = ({ pageRowAnchorIds }: { pageRowAnchorIds: string[] }) => {
	const { hash } = useLocation();

	useLayoutEffect(() => {
		const pageRowAnchorDomId = getPageRowAnchorDomIdFromHash(hash, pageRowAnchorIds);

		if (!pageRowAnchorDomId) {
			return;
		}

		document.getElementById(pageRowAnchorDomId)?.scrollIntoView({ block: 'start' });
	}, [hash, pageRowAnchorIds]);

	return null;
};

export const PagePreview = ({ page, enableAnalytics, previewViewport = 'desktop' }: PagePreviewProps) => {
	const pageTitle = page.headline ?? 'No hero headline';
	const [searchParams] = useSearchParams();
	const pageLocationData = useMemo(
		() => ({
			pageLocationId: page.pageLocationId,
			siteLocationIds: page.livePageSiteLocations.map((location) => location.siteLocationId),
		}),
		[page.pageLocationId, page.livePageSiteLocations]
	);
	const pageLocationDataRef = useRef(pageLocationData);
	const pageAnalyticsData = { pageId: page.pageId, ...pageLocationData };

	// Use cookieName that includes the page ID
	const cookieName = useMemo(() => cookieNameForPage(page.pageId), [page.pageId]);

	// Whether the modal has already been shown on THIS page
	const alreadyShowedSubscribe = useMemo(() => Cookies.get(cookieName) === 'true', [cookieName]);

	const subscribeParam = useMemo(() => searchParams.get('subscribe'), [searchParams]);
	const showSubscribeOnLoad = useMemo(
		() => subscribeParam === 'true' && !alreadyShowedSubscribe,
		[alreadyShowedSubscribe, subscribeParam]
	);
	const [showMailingListModal, setShowMailingListModal] = useState(showSubscribeOnLoad ? true : false);

	const [contentsByTagGroupId, setContentsByTagGroupId] = useState<Record<string, Content[]>>();
	const [tagsByTagId, setTagsByTagId] = useState<Record<string, Tag>>();
	const pageRows = useMemo(
		() => page.pageSections.flatMap((pageSection) => pageSection.pageRows),
		[page.pageSections]
	);
	const pageRowAnchorIds = useMemo(
		() =>
			pageRows
				.map((pageRow) => pageRow.pageRowAnchorId)
				.filter((pageRowAnchorId): pageRowAnchorId is string => Boolean(pageRowAnchorId)),
		[pageRows]
	);

	useLayoutEffect(() => {
		pageLocationDataRef.current = pageLocationData;
	}, [pageLocationData]);

	const fetchData = useCallback(async () => {
		const pageViewData = { pageId: page.pageId, ...pageLocationDataRef.current };
		const [libraryResponse, filtersResponse] = await Promise.all([
			resourceLibraryService.getResourceLibrary().fetch(),
			resourceLibraryService.getResourceLibraryFilters().fetch(),
		]);

		setContentsByTagGroupId(libraryResponse.contentsByTagGroupId);
		setTagsByTagId(
			filtersResponse.tagGroups
				.map((tg) => tg.tags ?? [])
				.flat()
				.reduce(
					(accumulator, value) => ({
						...accumulator,
						[value.tagId]: value,
					}),
					{}
				)
		);

		if (enableAnalytics) {
			analyticsService.persistEvent(AnalyticsNativeEventTypeId.PAGE_VIEW_PAGE, pageViewData);
		}
	}, [enableAnalytics, page.pageId]);

	const mailingListRowData = pageRows.find((pageRow) => pageRow.rowTypeId === ROW_TYPE_ID.MAILING_LIST) as
		| PageRowMailingListModel
		| undefined;

	return (
		<AsyncWrapper fetchData={fetchData}>
			{mailingListRowData && (
				<MailingListModal
					pageRowMailingList={mailingListRowData}
					enableAnalytics={enableAnalytics}
					show={showMailingListModal}
					onHide={() => {
						setShowMailingListModal(false);
					}}
					onEnter={() => {
						// Session cookie (expires when browser tab closes)
						Cookies.set(cookieName, 'true');
					}}
				/>
			)}

			<PageHeader
				className="bg-p700 text-white"
				forceMobileLayout={previewViewport === 'mobile'}
				title={<h1>{pageTitle}</h1>}
				descriptionHtml={page.description ?? 'No hero description'}
				imageAlt={page.imageAltText ?? ''}
				imageUrl={page.imageUrl ?? ''}
				ctaButton={
					mailingListRowData
						? {
								title: mailingListRowData.title ?? '',
								onClick: () => {
									setShowMailingListModal(true);
								},
						  }
						: undefined
				}
			/>
			{pageRows.map((pageRow) =>
				pageRow.rowTypeId === ROW_TYPE_ID.CALL_TO_ACTION_FULL_WIDTH ? (
					<div key={pageRow.pageRowId} {...getPageRowAnchorProps(pageRow.pageRowAnchorId)}>
						{getRendererForPageRow({
							pageAnalyticsData,
							pageTitle,
							pageRow,
							contentsByTagGroupId: contentsByTagGroupId ?? {},
							tagsByTagId: tagsByTagId ?? {},
							enableAnalytics,
							previewViewport,
							className: getRowPaddingClassName(pageRow.paddingTopId, pageRow.paddingBottomId),
						})}
					</div>
				) : (
					<Container
						key={pageRow.pageRowId}
						fluid
						{...getPageRowAnchorProps(pageRow.pageRowAnchorId)}
						className={pageRow.backgroundColorId === BACKGROUND_COLOR_ID.WHITE ? 'bg-white' : 'bg-n50'}
					>
						<Container className={getRowPaddingClassName(pageRow.paddingTopId, pageRow.paddingBottomId)}>
							{getRendererForPageRow({
								pageAnalyticsData,
								pageTitle,
								pageRow,
								contentsByTagGroupId: contentsByTagGroupId ?? {},
								tagsByTagId: tagsByTagId ?? {},
								enableAnalytics,
								previewViewport,
							})}
						</Container>
					</Container>
				)
			)}
			<PageRowAnchorScroller pageRowAnchorIds={pageRowAnchorIds} />
		</AsyncWrapper>
	);
};

import { config } from '@/config';

import Cookies from 'js-cookie';
import React, { useCallback, useMemo, useState } from 'react';
import {
	LoaderFunctionArgs,
	Navigate,
	Outlet,
	RouteObject,
	redirect,
	useParams,
	useSearchParams,
} from 'react-router-dom';

import { lazyLoadWithRefresh } from './lib/utils/error-utils';

import { FeatureId, ROLE_ID, SITE_LOCATION_ID } from './lib/models';
import { pagesService, topicCenterService } from './lib/services';
import useAccount from './hooks/use-account';

import { AppDefaultLayout, AppErrorDefaultLayout } from './app-default-layout';

import { routeRedirects } from './route-redirects';
import { LoginDestinationIdRouteMap } from './contexts/account-context';
import CareEncounterLinkRedirect from './pages/care-encounter-link-redirect';

import AsyncWrapper from './components/async-page';
import {
	BOOKING_V1_FALLBACK_URL_SEARCH_PARAM,
	buildQueryParamUrl,
	canAccessProviderScheduling,
	getBookingV2DisabledFallbackUrl,
	getFeatureIdForLegacyCareUrlName,
} from './lib/utils';

export interface RouteHandle {
	hideHeader?: boolean;
	hideFooter?: boolean;
	hideFooterContactUs?: boolean;
	fullscreenScreening?: boolean;
}

export const Onboarding = lazyLoadWithRefresh(() => import('@/pages/onboarding'));
export const SignUp = lazyLoadWithRefresh(() => import('@/pages/sign-up'));
export const SignUpVerify = lazyLoadWithRefresh(() => import('@/pages/sign-up-verify'));
export const SignIn = lazyLoadWithRefresh(() => import('@/pages/sign-in'));
export const SignInEmail = lazyLoadWithRefresh(() => import('@/pages/sign-in-email'));
export const Index = lazyLoadWithRefresh(() => import('@/pages'));
export const InTheStudioGroupSessionByRequest = lazyLoadWithRefresh(
	() => import('@/pages/in-the-studio-group-session-by-request')
);
export const SessionRequestThankYou = lazyLoadWithRefresh(() => import('@/pages/session-request-thank-you'));

export const Covid19Resources = lazyLoadWithRefresh(() => import('@/pages/covid-19-resources'));
export const WellBeingResources = lazyLoadWithRefresh(() => import('@/pages/well-being-resources'));
export const Privacy = lazyLoadWithRefresh(() => import('@/pages/privacy'));
export const IntakeAssessment = lazyLoadWithRefresh(() => import('@/pages/intake-assessment'));

export const ConnectWithSupportV2 = lazyLoadWithRefresh(() => import('@/pages/connect-with-support-v2'));
export const ConnectWithSupportMedicationPrescriber = lazyLoadWithRefresh(
	() => import('@/pages/connect-with-support-medication-prescriber')
);
export const ConnectWithSupportMentalHealthProviders = lazyLoadWithRefresh(
	() => import('@/pages/connect-with-support-mental-health-providers')
);
export const ConnectWithSupportMentalHealthRecommendations = lazyLoadWithRefresh(
	() => import('@/pages/connect-with-support-mental-health-recommendations')
);

export const AppointmentDetails = lazyLoadWithRefresh(() => import('@/pages/appointment-details'));
export const Feedback = lazyLoadWithRefresh(() => import('@/pages/feedback'));
export const AccountSessionDetails = lazyLoadWithRefresh(() => import('@/pages/account-session-details'));
export const GroupSessions = lazyLoadWithRefresh(() => import('@/pages/group-sessions'));
export const GroupSessionsOg = lazyLoadWithRefresh(() => import('@/pages/group-sessions-og'));
export const GroupSessionsRequest = lazyLoadWithRefresh(() => import('@/pages/group-sessions-request'));
// export const GroupSessionsByRequest = lazyLoadWithRefresh(() => import('@/pages/group-sessions-by-request'));
// export const GroupSessionsByRequestCreate = lazyLoadWithRefresh(
// 	() => import('@/pages/group-sessions-by-request-create')
// );
export const RedirectToBackend = lazyLoadWithRefresh(() => import('@/pages/redirect-to-backend'));
export const OnYourTimeThanks = lazyLoadWithRefresh(() => import('@/pages/on-your-time-thanks'));
// export const InTheStudioThanks = lazyLoadWithRefresh(() => import('@/pages/in-the-studio-thanks'));
export const NoMatch = lazyLoadWithRefresh(() => import('@/pages/no-match'));
export const SignUpClaim = lazyLoadWithRefresh(() => import('@/pages/sign-up-claim'));
export const PasswordForgot = lazyLoadWithRefresh(() => import('@/pages/password-forgot'));
export const PasswordReset = lazyLoadWithRefresh(() => import('@/pages/password-reset'));
export const Reports = lazyLoadWithRefresh(() => import('@/pages/admin-cms/reports'));
export const MySchedule = lazyLoadWithRefresh(() => import('@/pages/scheduling/my-schedule'));

const loadEditAppointmentPanel = async () => ({
	Component: (await import('@/pages/scheduling/routed-edit-appointment-panel')).RoutedEditAppointmentPanel,
});
const loadEditAvailabilityPanel = async () => ({
	Component: (await import('@/pages/scheduling/routed-edit-availability-panel')).RoutedEditAvailabilityPanel,
});

const MhicOrderAssessment = lazyLoadWithRefresh(() => import('@/routes/ic/mhic/order-assessment'));
const PatientDemographicsIntroduction = lazyLoadWithRefresh(
	() => import('@/routes/ic/patient/demographics-introduction')
);
const PatientDemographics = lazyLoadWithRefresh(() => import('@/routes/ic/patient/patient-demographics'));
const PatientDemographicsThanks = lazyLoadWithRefresh(() => import('@/routes/ic/patient/demographics-thanks'));
const PatientAssessmentComplete = lazyLoadWithRefresh(() => import('@/routes/ic/patient/assessment-complete'));
const PatientEligibilityExit = lazyLoadWithRefresh(() => import('@/routes/ic/patient/eligibility-exit'));
const PatientAssessmentResults = lazyLoadWithRefresh(() => import('@/routes/ic/patient/assessment-results'));
const PatientCheckIn = lazyLoadWithRefresh(() => import('@/routes/ic/patient/patient-check-in'));

export const ScreeningQuestionsPage = lazyLoadWithRefresh(() => import('@/pages/screening/screening-questions'));
export const Interaction = lazyLoadWithRefresh(() => import('@/pages/interaction'));
export const InteractionInstances = lazyLoadWithRefresh(() => import('@/pages/interaction-instances'));
export const InCrisis = lazyLoadWithRefresh(() => import('@/pages/in-crisis'));
export const ConfirmAppointment = lazyLoadWithRefresh(() => import('@/pages/confirm-appointment'));
export const CommunityPage = lazyLoadWithRefresh(() => import('@/pages/community-page'));
export const FeaturedTopic = lazyLoadWithRefresh(() => import('@/pages/featured-topic'));
export const ResourceLibrary = lazyLoadWithRefresh(() => import('@/pages/resource-library'));
export const ResourceLibraryTopic = lazyLoadWithRefresh(() => import('@/pages/resource-library-topic'));
export const ResourceLibraryTags = lazyLoadWithRefresh(() => import('@/pages/resource-library-tags'));
export const ResourceLibraryDetail = lazyLoadWithRefresh(() => import('@/pages/resource-library-detail'));

function requireAuthLoader({ request }: LoaderFunctionArgs) {
	const url = new URL(request.url);
	const accessToken = Cookies.get('accessToken');

	if (!accessToken) {
		Cookies.set('authRedirectUrl', url.pathname + url.search);
		return redirect('/sign-in');
	}

	return null;
}

const AuthAwareAppDefaultLayout = () => {
	const hasAccessToken = !!Cookies.get('accessToken');
	return <AppDefaultLayout unauthenticated={!hasAccessToken} />;
};

function requireUnauthLoader({ request }: LoaderFunctionArgs) {
	const allowedPartialPaths = ['reset-password'];
	const { pathname } = new URL(request.url);

	if (allowedPartialPaths.some((s) => pathname.includes(s))) {
		return null;
	}

	const accessToken = Cookies.get('accessToken');

	if (accessToken) {
		return redirect('/');
	}

	return null;
}

function redirectCheckLoader({ request }: LoaderFunctionArgs) {
	const url = new URL(request.url);

	const redirectConfig = routeRedirects.find((c) => {
		if (c.caseSensitive) {
			return c.fromPath === url.pathname;
		}

		return c.fromPath.toLowerCase() === url.pathname.toLowerCase();
	});

	if (redirectConfig) {
		const redirctParams = new URLSearchParams({
			...redirectConfig.searchParams,
		});

		if (Cookies.get('track') === 'true') {
			redirctParams.set('track', 'true');
		}

		return redirect(`${redirectConfig.toPath}?${redirctParams.toString()}`);
	}

	return null;
}

export const RedirectToLoginDestination = () => {
	const { account } = useAccount();

	return <Navigate to={account ? LoginDestinationIdRouteMap[account.loginDestinationId] : '/'} replace />;
};

const RedirectToAdminPathOrRender = ({ pathname, element }: { pathname: string; element: JSX.Element }) => {
	const { account } = useAccount();

	return account?.roleId === ROLE_ID.ADMINISTRATOR ? <Navigate to={`/admin/${pathname}`} replace /> : element;
};

const RedirectToAdminHome = () => {
	const { account } = useAccount();

	// Care Navigators who are not administrators can only reach the Encounters surface,
	// so never route them at an administrator-only destination.
	if (account?.roleId !== ROLE_ID.ADMINISTRATOR) {
		return account?.accountCapabilityFlags.canManageCareEncounters ? <Navigate to="encounters" /> : <NoMatch />;
	}

	if (account?.accountCapabilityFlags.canAdministerContent) {
		return <Navigate to="my-content" />;
	} else if (account?.accountCapabilityFlags.canAdministerGroupSessions) {
		return <Navigate to="group-sessions" />;
	} else if (account?.accountCapabilityFlags.canViewProviderReports) {
		return <Navigate to="reports" />;
	} else if (account?.accountCapabilityFlags.canViewAnalytics) {
		return <Navigate to="analytics" />;
	} else if (account?.accountCapabilityFlags.canManageCareEncounters) {
		return <Navigate to="encounters" />;
	} else {
		return <NoMatch />;
	}
};

const RedirectToResourceLibrary = () => {
	const { contentId } = useParams<{ contentId: string }>();

	if (contentId) {
		return <Navigate to={`/resource-library/${contentId}`} replace />;
	}

	return <Navigate to="/resource-library" replace />;
};

const RedirectToGroupSessionDetail = () => {
	const { groupSessionId } = useParams<{
		groupSessionId: string;
	}>();

	if (groupSessionId) {
		return <Navigate to={`/group-sessions/${groupSessionId}`} replace />;
	}

	return <Navigate to="/group-sessions" replace />;
};

const RedirectToCommunityPage = () => {
	const { topicCenterId } = useParams<{ topicCenterId: string }>();

	if (topicCenterId) {
		return <Navigate to={`/community/${topicCenterId}`} replace />;
	}

	return <Navigate to="/" replace />;
};

const RedirectToCurrentFeaturedTopic = () => {
	const { institution } = useAccount();
	const [url, setUrl] = useState<string>();

	const fetchTopicCenter = useCallback(async () => {
		if (institution.preferLegacyTopicCenters) {
			if (!institution.featuredTopicCenterId) {
				return;
			}

			const { topicCenter } = await topicCenterService
				.getTopicCenterById(institution.featuredTopicCenterId)
				.fetch();

			setUrl(`/featured-topics/${topicCenter.urlName}`);
			return;
		}

		const { pageSiteLocations } = await pagesService
			.getPageSiteLocationsBySiteLocationId(SITE_LOCATION_ID.FEATURED_TOPIC)
			.fetch();

		const firstFeaturedTopicCenter = pageSiteLocations[0];

		if (firstFeaturedTopicCenter) {
			setUrl(firstFeaturedTopicCenter.relativeUrl);
		}
	}, [institution.featuredTopicCenterId, institution.preferLegacyTopicCenters]);

	return (
		<AsyncWrapper fetchData={fetchTopicCenter}>
			{url ? <Navigate to={url} replace /> : <Navigate to="/" replace />}
		</AsyncWrapper>
	);
};

const RedirectLegacyFeaturedTopicCenterToPage = () => {
	const { institution } = useAccount();
	const { topicCenterId } = useParams<{ topicCenterId: string }>();

	if (institution.preferLegacyTopicCenters) {
		return <FeaturedTopic />;
	}

	if (topicCenterId) {
		return <Navigate to={`/pages/${topicCenterId}`} replace />;
	}

	return <Navigate to="/" replace />;
};

const RedirectLegacyCommunityToPage = () => {
	const { institution } = useAccount();
	const { topicCenterId } = useParams<{ topicCenterId: string }>();

	if (institution.preferLegacyTopicCenters) {
		return <CommunityPage />;
	}

	if (topicCenterId) {
		return <Navigate to={`/pages/${topicCenterId}`} replace />;
	}

	return <Navigate to="/" replace />;
};

const ToggledOutlet = ({ isEnabled }: { isEnabled: (accountContext: ReturnType<typeof useAccount>) => boolean }) => {
	const accountContext = useAccount();

	const canPassthrough = useMemo(() => {
		return isEnabled(accountContext);
	}, [accountContext, isEnabled]);

	return canPassthrough ? <Outlet /> : <NoMatch />;
};

const ProviderBookingV2Outlet = () => {
	const { account, institution } = useAccount();
	const [searchParams] = useSearchParams();

	if (institution.bookingV2Enabled) {
		return <Outlet />;
	}

	return (
		<Navigate
			to={getBookingV2DisabledFallbackUrl({
				features: institution.features,
				featureId: searchParams.get('featureId') ?? undefined,
				institutionLocationId:
					searchParams.get('institutionLocationId') ?? account?.institutionLocationId ?? undefined,
				bookingV1FallbackUrl: searchParams.get(BOOKING_V1_FALLBACK_URL_SEARCH_PARAM) ?? undefined,
			})}
			replace
		/>
	);
};

const LegacyConfirmAppointmentRoute = () => {
	const { account, institution } = useAccount();

	if (institution.bookingV2Enabled) {
		return (
			<Navigate
				to={buildQueryParamUrl('/providers', {
					institutionLocationId: account?.institutionLocationId,
				})}
				replace
			/>
		);
	}

	return <ConfirmAppointment />;
};

interface LegacyCareExperienceRouteProps {
	element: JSX.Element;
	featureId?: FeatureId;
	isLegacyEnabled?: (accountContext: ReturnType<typeof useAccount>) => boolean;
}

const LegacyCareExperienceRoute = ({ element, featureId, isLegacyEnabled }: LegacyCareExperienceRouteProps) => {
	const accountContext = useAccount();
	const { account, institution } = accountContext;
	const { urlName } = useParams<{ urlName: string }>();
	const [searchParams] = useSearchParams();

	if (!institution.bookingV2Enabled) {
		return !isLegacyEnabled || isLegacyEnabled(accountContext) ? element : <NoMatch />;
	}

	const effectiveFeatureId =
		featureId ??
		getFeatureIdForLegacyCareUrlName(searchParams.get('featureId') ?? undefined) ??
		getFeatureIdForLegacyCareUrlName(urlName);
	const feature = institution.features.find(
		(institutionFeature) => institutionFeature.featureId === effectiveFeatureId
	);

	if (!feature) {
		return <Navigate to="/" replace />;
	}

	if (feature.supportRoleIds.length === 0) {
		return element;
	}

	return (
		<Navigate
			to={buildQueryParamUrl('/providers', {
				featureId: feature.featureId,
				institutionLocationId:
					searchParams.get('institutionLocationId') ?? account?.institutionLocationId ?? undefined,
			})}
			replace
		/>
	);
};

const mhicShelfRouteObject: RouteObject = {
	path: ':patientOrderId',
	lazy: () => import('@/routes/ic/mhic/patient-order-shelf'),
	handle: {
		isMhicPatientOrderShelf: true,
	},
};

export const routes: RouteObject[] = [
	{
		path: '/care-encounter-links/:linkId/redirect',
		element: <CareEncounterLinkRedirect />,
	},
	{
		id: 'root',
		path: '/',
		lazy: () => import('@/routes/root'),
		children: [
			{
				path: 'auth',
				lazy: () => import('@/routes/auth'),
			},

			{
				id: 'study-onboarding',
				path: 'studies/:studyIdOrUrlName/onboarding',
				lazy: () => import('@/routes/study-onboarding'),
			},

			{
				path: 'mychart/authenticate',
				lazy: () => import('@/routes/auth'),
			},
			{
				element: <AuthAwareAppDefaultLayout />,
				children: [
					{
						path: 'mailing-list-entries/:mailingListEntryId/unsubscribe',
						lazy: () => import('@/routes/unsubscribe'),
					},
				],
			},

			{
				// legacy/backwards compatibility
				path: 'immediate-support/:supportRoleId',
				element: <Navigate to="/" replace />,
			},

			{
				element: <AppDefaultLayout unauthenticated />,
				loader: requireUnauthLoader,
				children: [
					{
						path: 'sign-up',
						element: <SignUp />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						path: 'sign-in',
						element: <SignIn />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						path: 'sign-in/email',
						element: <SignInEmail />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						path: 'onboarding',
						element: <Onboarding />,
					},
					{
						path: 'sign-up-verify',
						element: <SignUpVerify />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						path: 'accounts/claim-invite/:accountInviteId',
						element: <SignUpClaim />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						// legacy/backwards compatibility
						path: 'sign-in-sso',
						element: <Navigate to="/sign-in" replace />,
					},
					{
						// legacy/backwards compatibility
						path: 'sign-in-email',
						element: <Navigate to="/sign-in/email" replace />,
					},
					{
						path: 'forgot-password',
						element: <PasswordForgot />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						path: 'accounts/reset-password/:passwordResetToken',
						element: <PasswordReset />,
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
				],
			},

			{
				element: <AppDefaultLayout />,
				errorElement: <AppErrorDefaultLayout />,
				loader: requireAuthLoader,
				children: [
					{
						index: true,
						element: <Index />,
					},
					{
						path: 'account-settings',
						lazy: () => import('@/routes/account-settings/account-settings'),
						children: [
							{
								index: true,
								element: <Navigate to="account" />,
							},
							{
								id: 'account-settings-account',
								path: 'account',
								lazy: () => import('@/routes/account-settings/account'),
							},
							{
								id: 'account-settings-communication-preferences',
								path: 'communication-preferences',
								lazy: () => import('@/routes/account-settings/communication-preferences'),
							},
						],
					},
					{
						// legacy/backwards compatibility
						path: 'in-the-studio',
						element: <Navigate to="/group-sessions" replace />,
					},
					// {
					// 	path: 'in-the-studio-thanks',
					// 	element: <InTheStudioThanks />,
					// },
					{
						// legacy/backwards compatibility
						path: 'in-the-studio/group-session-scheduled/:groupSessionId',
						element: <RedirectToGroupSessionDetail />,
					},
					{
						// legacy/backwards compatibility
						path: 'in-the-studio/group-session-by-request/:groupSessionRequestId',
						element: <InTheStudioGroupSessionByRequest />,
					},
					{
						// legacy/backwards compatibility
						path: 'on-your-time',
						element: <RedirectToResourceLibrary />,
					},
					{
						path: 'on-your-time-thanks',
						element: <OnYourTimeThanks />,
					},
					{
						path: 'thank-you',
						element: <SessionRequestThankYou />,
					},
					{
						// legacy/backwards compatibility
						path: 'on-your-time/:contentId',
						element: <RedirectToResourceLibrary />,
					},
					{
						path: 'covid-19-resources',
						element: <Covid19Resources />,
					},
					{
						path: 'well-being-resources',
						element: <WellBeingResources />,
					},
					{
						path: 'privacy',
						element: <Privacy />,
					},
					{
						id: 'my-calendar',
						path: 'my-calendar',
						lazy: () => import('@/routes/my-calendar'),
					},
					{
						element: (
							<ToggledOutlet
								isEnabled={({ institution }) => {
									return institution.supportEnabled;
								}}
							/>
						),
						children: [
							{
								path: 'intake-assessment',
								element: <IntakeAssessment />,
							},
							{
								// legacy/backwards compatibility
								path: 'one-on-one-resources',
								element: <Navigate to="/" replace />,
							},
							{
								// legacy/backwards compatibility
								path: 'connect-with-support',
								element: <Navigate to="/" replace />,
							},
							{
								path: 'counseling-services',
								lazy: () => import('@/routes/counseling-services'),
							},
							{
								path: 'connect-with-support/medication-prescriber',
								element: (
									<LegacyCareExperienceRoute
										featureId={FeatureId.MEDICATION_PRESCRIBER}
										element={<ConnectWithSupportMedicationPrescriber />}
									/>
								),
							},
							{
								path: 'connect-with-support/mental-health-providers',
								element: (
									<LegacyCareExperienceRoute
										featureId={FeatureId.MENTAL_HEALTH_PROVIDERS}
										element={<ConnectWithSupportMentalHealthProviders />}
										isLegacyEnabled={({ institution }) => institution.epicFhirEnabled}
									/>
								),
							},
							{
								element: (
									<ToggledOutlet
										isEnabled={({ institution }) => {
											return institution?.epicFhirEnabled;
										}}
									/>
								),
								children: [
									{
										path: '/connect-with-support/recommendations',
										element: <ConnectWithSupportMentalHealthRecommendations />,
									},
								],
							},
							{
								path: 'connect-with-support/:urlName',
								element: <LegacyCareExperienceRoute element={<ConnectWithSupportV2 />} />,
							},
						],
					},
					{
						path: 'referrals/:urlName/results/:resultKey',
						lazy: () => import('@/routes/institution-referrer-results'),
						handle: {
							hideHeader: true,
							hideFooter: true,
							fullscreenScreening: true,
						} as RouteHandle,
					},
					{
						path: 'referrals/:urlName',
						lazy: () => import('@/routes/institution-referrer'),
					},
					{
						path: 'confirm-appointment',
						element: <LegacyConfirmAppointmentRoute />,
					},
					{
						element: (
							<ToggledOutlet
								isEnabled={({ account }) => {
									return canAccessProviderScheduling(account);
								}}
							/>
						),
						handle: {
							hideFooter: true,
						} as RouteHandle,
						children: [
							{
								path: 'scheduling',
								element: <MySchedule />,
								children: [
									{
										path: 'appointments/new-appointment',
										lazy: loadEditAppointmentPanel,
									},
									{
										path: 'appointments/:appointmentId/edit',
										lazy: loadEditAppointmentPanel,
									},
									{
										path: 'appointments/:appointmentId',
										lazy: async () => ({
											Component: (
												await import('@/pages/scheduling/routed-appointment-detail-panel')
											).RoutedAppointmentDetailPanel,
										}),
									},
									{
										path: 'availabilities',
										lazy: async () => ({
											Component: (
												await import('@/pages/scheduling/routed-managed-availabilities-panel')
											).RoutedManageAvailailityPanel,
										}),
									},
									{
										path: 'availabilities/new-availability',
										lazy: loadEditAvailabilityPanel,
									},
									{
										path: 'availabilities/new-blocked-time',
										lazy: loadEditAvailabilityPanel,
									},
									{
										path: 'availabilities/:logicalAvailabilityId/edit',
										lazy: loadEditAvailabilityPanel,
									},
									{
										path: 'availabilities/:logicalAvailabilityId',
										lazy: async () => ({
											Component: (
												await import('@/pages/scheduling/routed-selected-availability-panel')
											).RoutedSelectedAvailabilityPanel,
										}),
									},
								],
							},
						],
					},
					{
						element: (
							<ToggledOutlet
								isEnabled={({ institution }) => {
									return institution.contactUsEnabled;
								}}
							/>
						),
						children: [
							{
								path: 'feedback',
								element: <Feedback />,
							},
						],
					},

					{
						path: 'screening-questions/:screeningQuestionContextId',
						element: <ScreeningQuestionsPage />,
						handle: {
							hideFooterContactUs: true,
						} as RouteHandle,
					},
					{
						path: 'screening-questions-fullscreen/:screeningQuestionContextId',
						element: <ScreeningQuestionsPage />,
						handle: {
							hideHeader: true,
							hideFooter: true,
							fullscreenScreening: true,
						} as RouteHandle,
					},
					{
						path: 'appointments/:appointmentId',
						element: <AppointmentDetails />,
					},
					{
						path: 'account-sessions/:accountSessionId/text',
						element: <AccountSessionDetails />,
					},
					{
						path: 'account-sessions/:accountSessionId/text',
						element: <AccountSessionDetails />,
					},
					{
						path: 'group-sessions',
						element: <Outlet />,
						children: [
							{
								index: true,
								element: <GroupSessionsOg />,
							},
							{
								path: 'create/:action?/:groupSessionId?',
								element: (
									<ToggledOutlet
										isEnabled={({ institution }) => {
											return institution?.userSubmittedGroupSessionEnabled;
										}}
									/>
								),
								children: [
									{
										id: 'group-session-form',
										index: true,
										lazy: () => import('@/routes/admin/group-sessions/group-session-form'),
										handle: {
											hideFooter: true,
										} as RouteHandle,
									},
								],
							},
							{
								path: 'request',
								element: <GroupSessionsRequest />,
							},
							{
								// legacy/backwards compatibility
								path: 'by-request',
								element: (
									<RedirectToAdminPathOrRender pathname="group-sessions" element={<NoMatch />} />
								),
							},
							{
								// legacy/backwards compatibility
								path: 'by-request/create',
								element: (
									<RedirectToAdminPathOrRender pathname="group-sessions" element={<NoMatch />} />
								),
							},
							{
								// legacy/backwards compatibility
								path: 'by-request/:groupSessionId/edit',
								element: (
									<RedirectToAdminPathOrRender pathname="group-sessions" element={<NoMatch />} />
								),
							},
							{
								path: 'collection/:groupSessionCollectionUrlName',
								lazy: () => import('@/routes/group-session-collection-detail'),
							},
							{
								path: ':groupSessionIdOrUrlName',
								lazy: () => import('@/routes/group-session-detail'),
							},
						],
					},
					{
						path: 'group-session-reservations/:groupSessionReservationId/ical',
						element: <RedirectToBackend />,
					},
					{
						path: 'group-session-reservations/:groupSessionReservationId/google-calendar',
						element: <RedirectToBackend />,
					},
					{
						path: 'appointments/:appointmentId/ical',
						element: <RedirectToBackend />,
					},
					{
						path: 'appointments/:appointmentId/google-calendar',
						element: <RedirectToBackend />,
					},
					{
						// legacy/backwards compatibility
						path: 'cms/on-your-time',
						element: <RedirectToAdminPathOrRender pathname="resources" element={<NoMatch />} />,
					},
					{
						// legacy/backwards compatibility
						path: 'cms/on-your-time/create',
						element: <RedirectToAdminPathOrRender pathname="resources/add" element={<NoMatch />} />,
					},
					{
						// legacy/backwards compatibility
						path: 'cms/available-content',
						element: <RedirectToAdminPathOrRender pathname="resources" element={<NoMatch />} />,
					},
					{
						path: 'stats-dashboard',
						element: <RedirectToAdminPathOrRender pathname="analytics" element={<NoMatch />} />,
					},
					{
						element: <ProviderBookingV2Outlet />,
						handle: {
							fullscreenScreening: true,
						} as RouteHandle,
						children: [
							{
								id: 'providers',
								path: 'providers',
								lazy: () => import('@/routes/providers'),
							},
							{
								id: 'provider-info',
								path: 'provider-info/:providerId',
								lazy: () => import('@/routes/provider-info'),
							},
							{
								id: 'clinic-info',
								path: 'clinic-info/:clinicId',
								lazy: () => import('@/routes/provider-info'),
							},
							{
								id: 'provider-confirm-appointment-time',
								path: 'provider-confirm-appointment-time',
								lazy: () => import('@/routes/provider-confirm-appointment-time'),
								handle: {
									hideHeader: true,
									hideFooter: true,
								} as RouteHandle,
							},
							{
								id: 'provider-book-appointment',
								path: 'provider-book-appointment',
								lazy: () => import('@/routes/provider-book-appointment'),
								handle: {
									hideHeader: true,
									hideFooter: true,
								} as RouteHandle,
							},
						],
					},
					{
						id: 'provider-booking-complete',
						path: 'provider-booking-complete',
						lazy: () => import('@/routes/provider-booking-complete'),
						handle: {
							hideHeader: true,
							hideFooter: true,
						} as RouteHandle,
					},
					{
						id: 'provider-detail',
						path: 'providers/:urlName',
						lazy: () => import('@/routes/provider-detail'),
					},
					...(config.providerManagementFeature
						? [
								{
									path: 'providers/:providerId/profile',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/profile'))
											.ProviderManagementProfile,
									}),
								},
								{
									path: 'providers/:providerId/basics',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/basics'))
											.ProviderManagementBasics,
									}),
								},
								{
									path: 'providers/:providerId/clinical-background',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/clinical-background'))
											.ProviderManagementClinicalBackground,
									}),
								},
								{
									path: 'providers/:providerId/communication',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/communication'))
											.ProviderManagementCommunication,
									}),
								},
								{
									path: 'providers/:providerId/bluejeans-connection',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/bluejeans-connection'))
											.ProviderManagementBluejeansConnection,
									}),
								},
								{
									path: 'providers/:providerId/payment-types-accepted',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/payment-types-accepted'))
											.ProviderManagementPaymentTypesAccepted,
									}),
								},
								{
									path: 'providers/:providerId/personal-details',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/personal-details'))
											.ProviderManagementPersonalDetails,
									}),
								},
								{
									path: 'providers/:providerId/cobalt-bio',
									lazy: async () => ({
										Component: (await import('@/pages/provider-management/cobalt-bio'))
											.ProviderManagementCobaltBio,
									}),
								},
						  ]
						: []),
					{
						path: 'interaction/:interactionInstanceId/option/:interactionOptionId',
						element: <Interaction />,
					},
					{
						path: 'interaction-instances/:interactionId',
						element: <InteractionInstances />,
					},
					{
						path: 'in-crisis',
						element: <InCrisis />,
					},
					{
						path: 'faqs',
						lazy: () => import('@/routes/faqs'),
					},
					{
						path: 'faqs/:faqUrlName',
						lazy: () => import('@/routes/faqs-detail'),
					},
					{
						path: 'topic-centers/:topicCenterId',
						element: <RedirectToCommunityPage />,
					},
					{
						id: 'featured-topics-directory',
						path: 'featured-topics',
						lazy: () => import('@/routes/page-directory'),
					},
					{
						id: 'communities-directory',
						path: 'communities',
						lazy: () => import('@/routes/page-directory'),
					},
					{
						path: 'featured-topics/:topicCenterId',
						element: <RedirectLegacyFeaturedTopicCenterToPage />,
					},
					{
						path: 'community/:topicCenterId',
						element: <RedirectLegacyCommunityToPage />,
					},
					{
						path: 'resource-library',
						element: <ResourceLibrary />,
					},
					{
						path: 'resource-library/tag-groups/:tagGroupId',
						element: <ResourceLibraryTopic />,
					},
					{
						path: 'resource-library/tags/:urlName',
						element: <ResourceLibraryTags />,
					},
					{
						path: 'resource-library/:contentId',
						element: <ResourceLibraryDetail />,
					},
					{
						path: 'institution-resources',
						element: (
							<ToggledOutlet
								isEnabled={({ institution }) => {
									return (
										institution.features.findIndex(
											(feature) => feature.featureId === FeatureId.INSTITUTION_RESOURCES
										) > -1
									);
								}}
							/>
						),
						children: [
							{
								id: 'institution-resource-groups',
								index: true,
								lazy: () => import('@/routes/institution-resource-groups'),
							},
							{
								id: 'institution-resource-group-detail',
								path: ':institutionResourceGroupUrlNameOrId',
								lazy: () => import('@/routes/institution-resource-group-detail'),
							},
						],
					},
					{
						id: 'resource-navigator',
						path: 'resource-navigator',
						lazy: () => import('@/routes/resource-navigator'),
						handle: {
							hideFooterContactUs: true,
						} as RouteHandle,
					},
					{
						path: 'featured-topics/current',
						element: <RedirectToCurrentFeaturedTopic />,
					},
					{
						id: 'page-detail-about',
						path: 'about',
						lazy: () => import('@/routes/about'),
					},
					{
						id: 'page-detail',
						path: 'pages/:urlName',
						lazy: () => import('@/routes/page-detail'),
					},
					{
						id: 'courses',
						path: 'courses',
						element: <Outlet />,
						children: [
							{
								id: 'courses-detail',
								path: ':courseIdentifier',
								lazy: () => import('@/routes/courses/course-detail'),
							},
							{
								id: 'courses-session',
								path: ':courseIdentifier/course-units/:unitId',
								lazy: () => import('@/routes/courses/course-units'),
								handle: {
									hideHeader: true,
									hideFooter: true,
								} as RouteHandle,
							},
						],
					},
					{
						path: '*',
						loader: redirectCheckLoader,
						element: <NoMatch />,
					},
				],
			},
			{
				element: (
					<ToggledOutlet
						isEnabled={({ account }) => {
							return (
								account?.roleId === ROLE_ID.ADMINISTRATOR ||
								!!account?.accountCapabilityFlags.canManageCareEncounters
							);
						}}
					/>
				),
				errorElement: <AppErrorDefaultLayout />,
				loader: requireAuthLoader,
				children: [
					{
						id: 'admin',
						path: 'admin',
						lazy: () => import('@/routes/admin/layout'),
						children: [
							{
								index: true,
								element: <RedirectToAdminHome />,
							},
							{
								element: (
									<ToggledOutlet
										isEnabled={({ account }) =>
											!!account?.accountCapabilityFlags.canManageCareEncounters
										}
									/>
								),
								children: [
									{
										id: 'admin-encounters',
										path: 'encounters',
										lazy: () => import('@/routes/admin/encounters/encounters'),
										children: [
											{
												id: 'admin-encounter-shelf',
												path: ':encounterId',
												lazy: () => import('@/routes/admin/encounters/encounter-shelf'),
											},
										],
									},
								],
							},
							{
								element: (
									<ToggledOutlet
										isEnabled={({ account }) => account?.roleId === ROLE_ID.ADMINISTRATOR}
									/>
								),
								children: [
									{
										path: 'my-content',
										element: (
											<RedirectToAdminPathOrRender pathname="resources" element={<NoMatch />} />
										),
									},
									{
										path: 'my-content/create',
										element: (
											<RedirectToAdminPathOrRender
												pathname="resources/add"
												element={<NoMatch />}
											/>
										),
									},
									{
										path: 'available-content',
										element: (
											<RedirectToAdminPathOrRender pathname="resources" element={<NoMatch />} />
										),
									},
									{
										path: 'resources',
										children: [
											{
												id: 'admin-resources',
												index: true,
												lazy: () => import('@/routes/admin/resources/resources'),
											},
											{
												id: 'admin-resource-form',
												path: ':action?/:contentId?',
												lazy: () => import('@/routes/admin/resources/resource-form'),
											},
										],
									},
									{
										path: 'pages',
										children: [
											{
												id: 'admin-pages',
												index: true,
												lazy: () => import('@/routes/admin/pages/pages'),
											},
											{
												id: 'admin-page-builder',
												path: ':pageId?',
												lazy: () => import('@/routes/admin/pages/page-builder'),
											},
										],
									},
									{
										path: 'group-sessions',
										children: [
											{
												id: 'admin-group-sessions',
												index: true,
												lazy: () => import('@/routes/admin/group-sessions/group-sessions'),
											},
											{
												id: 'admin-group-session-form',
												path: ':action?/:groupSessionId?',
												lazy: () => import('@/routes/admin/group-sessions/group-session-form'),
											},
										],
									},
									{
										id: 'admin-reports',
										path: 'reports',
										element: <Reports />,
									},
									{
										id: 'admin-scheduling',
										path: 'scheduling',
										element: <>TODO: Scheduling</>,
									},
									{
										id: 'admin-analytics-layout',
										path: 'analytics',
										lazy: () => import('@/routes/admin/analytics/layout'),
										children: [
											{
												index: true,
												element: <Navigate to="overview" />,
											},
											{
												id: 'admin-analytics-dashboard-tab',
												path: ':dashboardTab',
												lazy: () => import('@/routes/admin/analytics/dashboard-tab'),
											},
										],
									},
									{
										id: 'admin-analytics-xray',
										path: 'x-ray',
										lazy: () => import('@/routes/admin/analytics/x-ray'),
									},
									{
										id: 'admin-debug',
										path: 'debug',
										element: <ToggledOutlet isEnabled={() => config.showDebug} />,
										children: [
											{
												index: true,
												element: <Navigate to="ui" />,
											},
											{
												id: 'admin-debug-ui',
												path: 'ui',
												lazy: () => import('@/routes/admin/debug/ui'),
											},
										],
									},
									{
										id: 'admin-study-insights',
										path: 'study-insights',
										lazy: () => import('@/routes/admin/study-insights'),
									},
								],
							},
						],
					},
				],
			},
			{
				element: (
					<ToggledOutlet
						isEnabled={({ institution }) => {
							return institution.integratedCareEnabled;
						}}
					/>
				),
				errorElement: <AppErrorDefaultLayout />,
				loader: requireAuthLoader,
				children: [
					{
						id: 'ic',
						path: 'ic',
						lazy: () => import('@/routes/ic/landing'),
						children: [
							{
								index: true,
								element: <RedirectToLoginDestination />,
							},
							{
								id: 'mhic',
								path: 'mhic',
								lazy: () => import('@/routes/ic/mhic/mhic-layout'),
								children: [
									{
										id: 'mhic-my-panel',
										lazy: () => import('@/routes/ic/mhic/my-panel'),
										children: [
											{
												index: true,
												element: <Navigate to="overview" />,
											},
											{
												path: 'overview',
												id: 'mhic-overview',
												lazy: () => import('@/routes/ic/mhic/overview'),
												children: [mhicShelfRouteObject],
											},
											{
												path: 'my-patients',
												children: [
													{
														index: true,
														element: <Navigate to="all" />,
													},
													{
														id: 'mhic-my-patients',
														path: ':mhicView',
														lazy: () => import('@/routes/ic/mhic/my-patients'),
														children: [mhicShelfRouteObject],
													},
												],
											},
										],
									},
									{
										id: 'mhic-search-results',
										path: 'orders/search',
										lazy: () => import('@/routes/ic/mhic/search-results'),
										children: [mhicShelfRouteObject],
									},
									{
										id: 'mhic-patient-orders',
										path: 'patient-orders',
										lazy: () => import('@/routes/ic/mhic/patient-orders'),
										children: [mhicShelfRouteObject],
									},
									{
										id: 'mhic-order-assessment',
										path: 'order-assessment/:patientOrderId',
										lazy: () => import('@/routes/ic/mhic/order-layout'),
										children: [
											{
												index: true,
												element: <MhicOrderAssessment />,
											},
											{
												path: ':screeningQuestionContextId',
												element: <ScreeningQuestionsPage />,
												handle: {
													hideFooterContactUs: true,
												} as RouteHandle,
											},
										],
									},
									{
										id: 'mhic-admin',
										path: 'admin',
										children: [
											{
												id: 'mhic-admin-care-resources',
												path: 'resources',
												lazy: () => import('@/routes/ic/mhic/care-resources'),
											},
											{
												id: 'mhic-admin-care-resources-detail',
												path: 'resources/:careResourceId',
												lazy: () => import('@/routes/ic/mhic/care-resources-detail'),
											},
											{
												id: 'mhic-admin-care-resources-location-add',
												path: 'resources/:careResourceId/location/add',
												lazy: () => import('@/routes/ic/mhic/care-resource-locations-form'),
											},
											{
												id: 'mhic-admin-care-resources-location-edit',
												path: 'resources/:careResourceId/location/:careResourceLocationId/edit',
												lazy: () => import('@/routes/ic/mhic/care-resource-locations-form'),
											},
											{
												id: 'department-availability',
												path: 'department-availability',
												lazy: () => import('@/routes/ic/mhic/department-availability'),
											},
											{
												id: 'reports',
												path: 'reports',
												lazy: () => import('@/routes/ic/mhic/reports'),
											},
										],
									},

									{
										path: 'connect-with-support/mhp',
										element: <ConnectWithSupportV2 />,
									},
									{
										path: '*',
										element: <NoMatch />,
									},
								],
							},
							{
								path: 'patient',
								lazy: () => import('@/routes/ic/patient/patient-layout'),
								children: [
									{
										id: 'patient-landing',
										index: true,
										lazy: () => import('@/routes/ic/patient/patient-landing'),
									},
									// {
									// 	path: 'consent',
									// 	element: <PatientConsent />,
									// },
									{
										path: 'demographics-introduction',
										element: <PatientDemographicsIntroduction />,
									},
									{
										path: 'demographics',
										element: <PatientDemographics />,
									},
									{
										path: 'demographics-thanks',
										element: <PatientDemographicsThanks />,
									},
									{
										path: 'assessment-complete',
										element: <PatientAssessmentComplete />,
									},
									{
										path: 'eligibility-exit/:screeningSessionId',
										element: <PatientEligibilityExit />,
									},
									{
										path: 'assessment-results',
										element: <PatientAssessmentResults />,
									},
									{
										path: 'connect-with-support/mhp',
										element: <ConnectWithSupportV2 />,
									},
									{
										path: 'assessment/:screeningQuestionContextId',
										element: <ScreeningQuestionsPage />,
										handle: {
											hideFooterContactUs: true,
										} as RouteHandle,
									},
									{
										path: 'check-in',
										element: <PatientCheckIn />,
									},
									{
										path: 'confirm-appointment',
										element: <ConfirmAppointment />,
									},
									{
										path: '*',
										element: <NoMatch />,
									},
								],
							},
							{
								path: '*',
								element: <NoMatch />,
							},
						],
					},
				],
			},
		],
	},
];

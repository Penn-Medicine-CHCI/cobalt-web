import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Col, Container, Row } from 'react-bootstrap';
import { Helmet } from 'react-helmet';
import { getNextUnit, getOptionalCourseModules, getRequiredCourseModules } from '@/lib/utils';
import {
	AnalyticsNativeEventTypeId,
	CourseModel,
	CourseModuleModel,
	CourseSessionUnitStatusId,
	CourseUnitDependencyTypeId,
	CourseUnitLockStatus,
	CourseUnitLockTypeId,
	CourseUnitModel,
	CourseUnitTypeId,
	UnitCompletionTypeId,
} from '@/lib/models';
import { analyticsService, coursesService } from '@/lib/services';
import useHandleError from '@/hooks/use-handle-error';
import AsyncWrapper from '@/components/async-page';
import {
	CourseModule,
	CourseUnitAvailable,
	CourseUnitComplete,
	CourseUnitLayout,
	CourseUnitLocked,
} from '@/components/courses';
import SvgIcon from '@/components/svg-icon';
import useAccount from '@/hooks/use-account';

export async function loader() {
	return null;
}

const behaviorBridgeCourseUrlNames = new Set([
	'managing-challenging-behaviors',
	'building-better-sleep',
	'parenting-teens',
	'understanding-trauma',
]);

const wrapUpModuleTitles = new Set(['course wrap up', 'wrap up']);
const wrapUpResourceTitles = new Set([
	'additional resources',
	'additional resources for managing challenging behaviors',
	'course handouts',
]);

const normalizeTitle = (title: string) =>
	title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();

const isKeepLearningUnit = (courseUnit: CourseUnitModel) => {
	const normalizedTitle = normalizeTitle(courseUnit.title);
	return normalizedTitle === 'klwbb' || normalizedTitle.includes('keep learning with behavior bridge');
};

const isWrapUpUnit = (courseUnit: CourseUnitModel) => normalizeTitle(courseUnit.title).includes('wrap up');

export const Component = () => {
	const handleError = useHandleError();
	const { courseIdentifier, unitId } = useParams<{ courseIdentifier: string; unitId: string }>();
	const navigate = useNavigate();
	const { institution } = useAccount();

	const [showMenu, setShowMenu] = useState(false);
	const [course, setCourse] = useState<CourseModel>();
	const [requiredModules, setRequiredModules] = useState<CourseModuleModel[]>([]);
	const [optionalModules, setOptionalModules] = useState<CourseModuleModel[]>([]);
	const [courseUnit, setCourseUnit] = useState<CourseUnitModel>();
	const [courseUnitLockStatus, setCourseUnitLockStatus] = useState<CourseUnitLockStatus>();
	const [courseUnitCompleted, setCourseUnitCompleted] = useState(false);
	const [screeningModalCanReopen, setScreeningModalCanReopen] = useState(false);
	const [screeningModalOpenRequestId, setScreeningModalOpenRequestId] = useState(0);
	const [courseUnitByCourseUnitId, setCourseUnitByCourseUnitId] = useState<Record<string, CourseUnitModel>>({});

	const fetchData = useCallback(async () => {
		if (!courseIdentifier) {
			throw new Error('courseIdentifier is undefined.');
		}

		const { course: currentCourse } = await coursesService.getCourseDetail(courseIdentifier).fetch();
		const { currentCourseSession, courseModules, defaultCourseUnitLockStatusesByCourseUnitId } = currentCourse;

		if (!currentCourseSession) {
			navigate(`/courses/${currentCourse.urlName}`, { replace: true });
			return;
		}

		const optionalCourseModuleIds = currentCourseSession?.optionalCourseModuleIds ?? [];
		const courseUnitLockStatusesByCourseUnitId = currentCourseSession
			? currentCourseSession.courseUnitLockStatusesByCourseUnitId
			: defaultCourseUnitLockStatusesByCourseUnitId;
		const courseUnitsFlat = courseModules.flatMap(({ courseUnits }) => courseUnits);
		const courseUnitMap: Record<string, CourseUnitModel> = courseUnitsFlat.reduce(
			(accumulator, courseUnit) => ({ ...accumulator, [courseUnit.courseUnitId]: courseUnit }),
			{}
		);
		const desiredCourseUnit = unitId ? courseUnitMap[unitId] : undefined;

		if (!desiredCourseUnit) {
			return;
		}

		const { courseUnitId } = desiredCourseUnit;
		const completionStatus = currentCourseSession?.courseSessionUnitStatusIdsByCourseUnitId?.[courseUnitId];
		const isCompleted =
			completionStatus === CourseSessionUnitStatusId.COMPLETED ||
			completionStatus === CourseSessionUnitStatusId.SKIPPED;

		setCourse(currentCourse);
		setRequiredModules(getRequiredCourseModules(courseModules, optionalCourseModuleIds));
		setOptionalModules(getOptionalCourseModules(courseModules, optionalCourseModuleIds));
		setCourseUnit(desiredCourseUnit);
		setCourseUnitLockStatus(courseUnitLockStatusesByCourseUnitId[courseUnitId]);
		setCourseUnitCompleted(isCompleted);
		setScreeningModalCanReopen(!isCompleted);
		setCourseUnitByCourseUnitId(courseUnitMap);

		analyticsService.persistEvent(AnalyticsNativeEventTypeId.PAGE_VIEW_COURSE_UNIT, {
			courseUnitId: desiredCourseUnit.courseUnitId,
			...(currentCourseSession?.courseSessionId && {
				courseSessionId: currentCourseSession.courseSessionId,
			}),
		});
	}, [courseIdentifier, navigate, unitId]);

	const returnsToCourseHome = useMemo(() => {
		const isFinalUnit = courseUnit?.courseUnitTypeId === CourseUnitTypeId.FINAL;
		if (!course || !courseUnit || !behaviorBridgeCourseUrlNames.has(course.urlName)) {
			return isFinalUnit;
		}

		const courseModule = course.courseModules.find((module) => module.courseModuleId === courseUnit.courseModuleId);
		if (!courseModule || !wrapUpModuleTitles.has(normalizeTitle(courseModule.title))) {
			return isFinalUnit;
		}

		// Use the new navigation once the updated unit order is present.
		const [firstUnit] = courseModule.courseUnits;
		const lastUnit = courseModule.courseUnits[courseModule.courseUnits.length - 1];
		if (firstUnit && isKeepLearningUnit(firstUnit) && wrapUpResourceTitles.has(normalizeTitle(lastUnit.title))) {
			return courseUnit.courseUnitId === lastUnit.courseUnitId;
		}

		return isFinalUnit;
	}, [course, courseUnit]);

	const navigateToNextUnit = useCallback(
		(currentCourse: CourseModel) => {
			if (returnsToCourseHome || !currentCourse.currentCourseSession) {
				navigate(`/courses/${currentCourse.urlName}`);
				return;
			}

			if (!courseUnit) {
				throw new Error('courseUnit is undefined.');
			}

			const desiredUnitId = getNextUnit(
				courseUnit,
				currentCourse.courseModules,
				currentCourse.currentCourseSession
			);

			if (desiredUnitId) {
				navigate(`/courses/${currentCourse.urlName}/course-units/${desiredUnitId}`);
			} else {
				navigate(`/courses/${currentCourse.urlName}`);
			}
		},
		[courseUnit, navigate, returnsToCourseHome]
	);

	const handleActivityComplete = useCallback(async () => {
		// Do not automatically refresh the view when a user completes a card sort
		// Refreshing the data causes the "activity complete" state to appear
		// Users need time to review their feedback
		if (courseUnit?.courseUnitTypeId === CourseUnitTypeId.CARD_SORT) {
			return;
		}

		fetchData();
	}, [courseUnit?.courseUnitTypeId, fetchData]);

	const handleSkipActivityButtonClick = useCallback(() => {
		try {
			if (!course) {
				throw new Error('course is undefined.');
			}

			if (!courseUnit) {
				throw new Error('courseUnit is undefined.');
			}

			if (!course.currentCourseSession) {
				throw new Error('course.currentCourseSession is undefined.');
			}

			const { currentCourseSession, courseId } = course;
			navigateToNextUnit(course);

			analyticsService.persistEvent(AnalyticsNativeEventTypeId.CLICKTHROUGH_COURSE_UNIT_SKIP, {
				courseId,
				...(currentCourseSession && {
					courseSessionId: currentCourseSession.courseSessionId,
				}),
				courseUnitId: courseUnit.courseUnitId,
			});
		} catch (error) {
			handleError(error);
		}
	}, [course, courseUnit, handleError, navigateToNextUnit]);

	const handleCompletedUnitNextButtonClick = useCallback(() => {
		if (!course) {
			throw new Error('course is undefined.');
		}

		navigateToNextUnit(course);
	}, [course, navigateToNextUnit]);

	const handleCourseUnitView = useCallback(
		async (viewedCourseUnit: CourseUnitModel) => {
			if (viewedCourseUnit.unitCompletionTypeId !== UnitCompletionTypeId.IMMEDIATELY) {
				return;
			}

			try {
				await coursesService.completeCourseUnit(viewedCourseUnit.courseUnitId).fetch();
				if (isKeepLearningUnit(viewedCourseUnit)) {
					setScreeningModalCanReopen(false);
				}
			} catch (error) {
				handleError(error);
			}
		},
		[handleError]
	);

	const handleCompletionThresholdPassed = useCallback(
		async (viewedCourseUnit: CourseUnitModel) => {
			if (viewedCourseUnit.unitCompletionTypeId !== UnitCompletionTypeId.COMPLETION_THRESHOLD_IN_SECONDS) {
				return;
			}

			try {
				await coursesService.completeCourseUnit(viewedCourseUnit.courseUnitId).fetch();
			} catch (error) {
				handleError(error);
			}
		},
		[handleError]
	);

	const courseUnitIsStronglyLocked = useMemo(
		() => courseUnitLockStatus?.courseUnitLockTypeId === CourseUnitLockTypeId.STRONGLY_LOCKED,
		[courseUnitLockStatus?.courseUnitLockTypeId]
	);

	const strongCourseUnitDependencies = useMemo(
		() =>
			(
				courseUnitLockStatus?.determinantCourseUnitIdsByDependencyTypeIds[CourseUnitDependencyTypeId.STRONG] ??
				[]
			).map((dependencyUnitId) => courseUnitByCourseUnitId[dependencyUnitId]),
		[courseUnitByCourseUnitId, courseUnitLockStatus?.determinantCourseUnitIdsByDependencyTypeIds]
	);

	const weakCourseUnitDependencies = useMemo(
		() =>
			(
				courseUnitLockStatus?.determinantCourseUnitIdsByDependencyTypeIds[CourseUnitDependencyTypeId.WEAK] ?? []
			).map((dependencyUnitId) => courseUnitByCourseUnitId[dependencyUnitId]),
		[courseUnitByCourseUnitId, courseUnitLockStatus?.determinantCourseUnitIdsByDependencyTypeIds]
	);

	const courseUnitContent = useMemo(() => {
		if (!courseUnit) {
			return [];
		}

		return course?.contentsByCourseUnitId?.[courseUnit?.courseUnitId] ?? [];
	}, [course?.contentsByCourseUnitId, courseUnit]);

	const courseFeedbackScreeningFlowId = useMemo(() => {
		if (!courseUnit || !isKeepLearningUnit(courseUnit)) {
			return undefined;
		}

		if (courseUnit.screeningFlowId) {
			return courseUnit.screeningFlowId;
		}

		if (!course) {
			return undefined;
		}

		return course.courseModules
			.flatMap(({ courseUnits }) => courseUnits)
			.find((unit) => isWrapUpUnit(unit) && unit.screeningFlowId)?.screeningFlowId;
	}, [course, courseUnit]);

	const requestScreeningModalOpen = useCallback(
		(selectedCourseUnit: CourseUnitModel) => {
			if (
				selectedCourseUnit.courseUnitId === unitId &&
				screeningModalCanReopen &&
				!courseUnitCompleted &&
				isKeepLearningUnit(selectedCourseUnit)
			) {
				setScreeningModalOpenRequestId((currentId) => currentId + 1);
			}
		},
		[courseUnitCompleted, screeningModalCanReopen, unitId]
	);

	return (
		<>
			<Helmet>
				<title>{institution.platformName ?? 'Cobalt'} | Courses - Session</title>
			</Helmet>

			<CourseUnitLayout
				title={course?.title}
				showMenu={showMenu}
				onShowMenuToggle={setShowMenu}
				onExitButtonClick={() => {
					navigate(`/courses/${course?.urlName}`);
				}}
				onNeedHelpButtonClick={() => {
					navigate('/feedback');
				}}
				menuElement={(isMobile) => (
					<>
						{course &&
							requiredModules.map((courseModule, courseModuleIndex) => (
								<CourseModule
									subTitle={`Module ${courseModuleIndex + 1}`}
									className="border-bottom"
									compact
									activeCourseUnitId={unitId}
									key={courseModule.courseModuleId}
									courseModule={courseModule}
									courseSessionUnitStatusIdsByCourseUnitId={
										course.currentCourseSession
											? course.currentCourseSession.courseSessionUnitStatusIdsByCourseUnitId
											: {}
									}
									courseUnitLockStatusesByCourseUnitId={
										course.currentCourseSession
											? course.currentCourseSession.courseUnitLockStatusesByCourseUnitId
											: course.defaultCourseUnitLockStatusesByCourseUnitId
									}
									onCourseUnitClick={(desiredCourseUnit) => {
										if (isMobile) {
											setShowMenu(false);
										}

										requestScreeningModalOpen(desiredCourseUnit);
										navigate(
											`/courses/${course.urlName}/course-units/${desiredCourseUnit.courseUnitId}`
										);

										if (!courseUnit) {
											return;
										}

										analyticsService.persistEvent(
											AnalyticsNativeEventTypeId.CLICKTHROUGH_COURSE_UNIT,
											{
												courseId: course.courseId,
												...(course.currentCourseSession && {
													courseSessionId: course.currentCourseSession.courseSessionId,
												}),
												courseUnitId: desiredCourseUnit.courseUnitId,
												source: 'COURSE_UNIT',
												sourceCourseUnitId: courseUnit.courseUnitId,
											}
										);
									}}
								/>
							))}
						{optionalModules.length > 0 && (
							<>
								<hr className="my-4" />
								<h6 className="px-4 pt-4 pb-1 small fw-bold text-uppercase text-n500">
									Optional Modules
								</h6>
								{course &&
									optionalModules.map((courseModule) => (
										<CourseModule
											compact
											activeCourseUnitId={unitId}
											key={courseModule.courseModuleId}
											courseModule={courseModule}
											courseSessionUnitStatusIdsByCourseUnitId={
												course.currentCourseSession
													? course.currentCourseSession
															.courseSessionUnitStatusIdsByCourseUnitId
													: {}
											}
											courseUnitLockStatusesByCourseUnitId={
												course.currentCourseSession
													? course.currentCourseSession.courseUnitLockStatusesByCourseUnitId
													: course.defaultCourseUnitLockStatusesByCourseUnitId
											}
											onCourseUnitClick={(desiredCourseUnit) => {
												requestScreeningModalOpen(desiredCourseUnit);
												navigate(
													`/courses/${course.urlName}/course-units/${desiredCourseUnit.courseUnitId}`
												);

												if (!courseUnit) {
													return;
												}

												analyticsService.persistEvent(
													AnalyticsNativeEventTypeId.CLICKTHROUGH_COURSE_UNIT,
													{
														courseId: course.courseId,
														...(course.currentCourseSession && {
															courseSessionId:
																course.currentCourseSession.courseSessionId,
														}),
														courseUnitId: desiredCourseUnit.courseUnitId,
														source: 'COURSE_UNIT',
														sourceCourseUnitId: courseUnit.courseUnitId,
													}
												);
											}}
										/>
									))}
							</>
						)}
					</>
				)}
			>
				<AsyncWrapper fetchData={fetchData}>
					<Container>
						<Row className="d-block d-lg-none mb-6">
							<Col lg={12} xl={{ offset: 1, span: 10 }} xxl={{ offset: 2, span: 8 }}>
								<Button
									variant="link"
									className="px-0 d-flex align-items-center text-decoration-none"
									onClick={() => {
										setShowMenu(true);
									}}
								>
									<SvgIcon kit="fas" icon="bars" size={20} className="me-1 flex-shrink-0" />
									Course Content
								</Button>
							</Col>
						</Row>
						{course && courseUnit && (
							<Row>
								<Col lg={12} xl={{ offset: 1, span: 10 }} xxl={{ offset: 2, span: 8 }}>
									{courseUnitCompleted && courseUnit.showRestartActivityWhenComplete ? (
										<CourseUnitComplete
											courseUnit={courseUnit}
											returnsToCourseHome={returnsToCourseHome}
											completionMessages={
												course.currentCourseSession
													?.courseSessionUnitCompletionMessagesByCourseUnitId ?? {}
											}
											onRestartActivityButtonClick={() => {
												setCourseUnitCompleted(false);
											}}
											onNextButtonClick={handleCompletedUnitNextButtonClick}
										/>
									) : (
										<>
											{courseUnitIsStronglyLocked ? (
												<CourseUnitLocked
													courseUrlName={course.urlName}
													courseUnit={courseUnit}
													dependencyCourseUnits={strongCourseUnitDependencies}
												/>
											) : (
												<>
													{course.currentCourseSession && (
														<CourseUnitAvailable
															courseUrlName={course.urlName}
															returnsToCourseHome={returnsToCourseHome}
															courseSessionId={
																course.currentCourseSession?.courseSessionId
															}
															courseVideos={course.videos}
															courseUnit={courseUnit}
															screeningModalFlowId={courseFeedbackScreeningFlowId}
															screeningModalOpenRequestId={screeningModalOpenRequestId}
															hideSkipWhenMultiSelectAnswered={isKeepLearningUnit(
																courseUnit
															)}
															autoOpenScreeningModal={
																!courseUnitCompleted &&
																isKeepLearningUnit(courseUnit) &&
																Boolean(courseFeedbackScreeningFlowId)
															}
															hideInlineScreening={isWrapUpUnit(courseUnit)}
															dependencyCourseUnits={weakCourseUnitDependencies}
															onActivityComplete={handleActivityComplete}
															onSkipActivityButtonClick={handleSkipActivityButtonClick}
															onNextButtonClick={handleCompletedUnitNextButtonClick}
															onView={handleCourseUnitView}
															onCompletionThresholdPassed={
																handleCompletionThresholdPassed
															}
															courseUnitContent={courseUnitContent}
														/>
													)}
												</>
											)}
										</>
									)}
								</Col>
							</Row>
						)}
					</Container>
				</AsyncWrapper>
			</CourseUnitLayout>
		</>
	);
};

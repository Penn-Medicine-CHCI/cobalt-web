import { httpSingleton } from '@/lib/singletons/http-singleton';
import { OrchestratedRequest } from '@/lib/http-client';
import { buildQueryParamUrl } from '@/lib/utils';
import { Chart } from '@/lib/models';

interface GetChartsResponse {
	charts: Chart[];
}

interface GetCsvResponse {
	csv: any;
}

export enum REPORTING_WINDOW_ID {
	MONTHLY_ALL_TIME = 'MONTHLY_ALL_TIME',
	MONTHLY_3_MONTHS = 'MONTHLY_3_MONTHS',
	MONTHLY_12_MONTHS = 'MONTHLY_12_MONTHS',
	WEEKLY_4_WEEKS = 'WEEKLY_4_WEEKS',
	WEEKLY_8_WEEKS = 'WEEKLY_8_WEEKS',
	WEEKLY_12_WEEKS = 'WEEKLY_12_WEEKS',
}

export enum ReportTypeId {
	ACCOUNT_ONBOARDING_COMPLETE_V2 = 'ACCOUNT_ONBOARDING_COMPLETE_V2',
	ACCOUNT_GEOLOCATION = 'ACCOUNT_GEOLOCATION',
	COURSE_FEEDBACK = 'COURSE_FEEDBACK',
	COURSE_BUILDING_HEALTHY_SLEEP_DOWNLOAD = 'COURSE_BUILDING_HEALTHY_SLEEP_DOWNLOAD',
	COURSE_PARENTING_TEENS_WRAP_UP = 'COURSE_PARENTING_TEENS_WRAP_UP',
	COURSE_UNDERSTANDING_TRAUMA_WRAP_UP = 'COURSE_UNDERSTANDING_TRAUMA_WRAP_UP',
	COURSE_BUILDING_HEALTHY_SLEEP_WRAP_UP = 'COURSE_BUILDING_HEALTHY_SLEEP_WRAP_UP',
	GROUP_SESSION_RESERVATION_EMAILS = 'GROUP_SESSION_RESERVATION_EMAILS',
	ACCOUNT_TIMELINE = 'ACCOUNT_TIMELINE',
}

export interface ReportType {
	reportTypeId: string;
	description: string;
}

interface RunReportQuery {
	reportTypeId: ReportTypeId;
	reportFormatId: 'CSV';
	startDateTime: string;
	endDateTime: string;
}

export const reportingSerive = {
	getCharts(query?: { reportingWindowId?: REPORTING_WINDOW_ID }): OrchestratedRequest<GetChartsResponse> {
		return httpSingleton.orchestrateRequest({
			method: 'GET',
			url: buildQueryParamUrl('/reporting/charts', {
				...(query?.reportingWindowId ? { reportingWindowId: query.reportingWindowId } : {}),
			}),
		});
	},
	getCsv(query?: { reportingWindowId?: REPORTING_WINDOW_ID }): OrchestratedRequest<GetCsvResponse> {
		return httpSingleton.orchestrateRequest({
			method: 'GET',
			url: buildQueryParamUrl('/reporting/csv', {
				...(query?.reportingWindowId ? { reportingWindowId: query.reportingWindowId } : {}),
			}),
		});
	},
	getReportTypes() {
		return httpSingleton.orchestrateRequest<{ reportTypes: ReportType[] }>({
			method: 'GET',
			url: '/reporting/report-types',
		});
	},
	runReport(query: RunReportQuery): OrchestratedRequest<Blob> {
		return httpSingleton.orchestrateRequest<Blob>({
			method: 'GET',
			responseType: 'blob',
			url: buildQueryParamUrl('/reporting/run-report', query),
		});
	},
};

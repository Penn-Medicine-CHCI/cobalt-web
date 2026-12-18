// Initialize services before the route tree to avoid the HTTP client import cycle.
import '@/lib/services';

import React, { Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { matchRoutes, RouteObject } from 'react-router-dom';

jest.mock('@/components/svg-icon', () => ({ __esModule: true, default: () => null }));
jest.mock('react-bootstrap-typeahead/types/components/MenuItem', () => ({ __esModule: true, default: () => null }));

const mockLoadShelf = jest.fn();
const mockLoadAssessment = jest.fn();
const mockLoadDemographicsThanks = jest.fn();

jest.mock('@/routes/ic/mhic/patient-order-shelf', () => {
	mockLoadShelf();
	return jest.requireActual('@/routes/ic/mhic/patient-order-shelf');
});

jest.mock('@/routes/ic/mhic/order-assessment', () => {
	mockLoadAssessment();
	return { __esModule: true, default: () => <div>Order assessment</div> };
});

jest.mock('@/routes/ic/patient/demographics-thanks', () => {
	mockLoadDemographicsThanks();
	return { __esModule: true, default: () => <div>Demographics complete</div> };
});

const matchLeaf = (routes: RouteObject[], path: string) => {
	const matches = matchRoutes(routes, path);
	if (!matches) throw new Error(`No route matched ${path}`);
	return matches[matches.length - 1];
};

it('defers MHIC screens until the shelf route loads or the assessment renders', async () => {
	const { routes } = await import('@/routes');
	expect(matchLeaf(routes, '/sign-in').route.path).toBe('sign-in');
	expect(matchLeaf(routes, '/ic/patient').route.id).toBe('patient-landing');
	expect(mockLoadShelf).not.toHaveBeenCalled();
	expect(mockLoadAssessment).not.toHaveBeenCalled();

	const shelf = matchLeaf(routes, '/ic/mhic/overview/order-1');
	expect(await shelf.route.lazy?.()).toMatchObject({ loader: expect.any(Function), Component: expect.any(Function) });
	expect(mockLoadShelf).toHaveBeenCalled();

	const assessment = matchLeaf(routes, '/ic/mhic/order-assessment/order-1');
	expect(assessment.route.index).toBe(true);
	expect(assessment.params.patientOrderId).toBe('order-1');
	render(<Suspense fallback={null}>{assessment.route.element}</Suspense>);
	expect(await screen.findByText('Order assessment')).toBeInTheDocument();
	expect(mockLoadAssessment).toHaveBeenCalled();
});

it('defers the patient thank-you screen until the route renders', async () => {
	const { routes } = await import('@/routes');
	const thanks = matchLeaf(routes, '/ic/patient/demographics-thanks');
	expect(mockLoadDemographicsThanks).not.toHaveBeenCalled();

	render(<Suspense fallback={null}>{thanks.route.element}</Suspense>);
	expect(await screen.findByText('Demographics complete')).toBeInTheDocument();
	expect(mockLoadDemographicsThanks).toHaveBeenCalled();
});

it('keeps assessment questions on the nested screening route', async () => {
	const { routes } = await import('@/routes');
	const question = matchLeaf(routes, '/ic/mhic/order-assessment/order-1/question-1');
	expect(question.params).toMatchObject({ patientOrderId: 'order-1', screeningQuestionContextId: 'question-1' });
	expect(question.route.handle).toMatchObject({ hideFooterContactUs: true });
});

it.each(['overview', 'my-patients/all', 'orders/search', 'patient-orders'])(
	'keeps the order shelf accessible from %s',
	async (parent) => {
		const { routes } = await import('@/routes');
		const { params, route } = matchLeaf(routes, `/ic/mhic/${parent}/order-1`);
		expect(params.patientOrderId).toBe('order-1');
		expect(route.handle).toMatchObject({ isMhicPatientOrderShelf: true });
		expect(route.lazy).toEqual(expect.any(Function));
	}
);

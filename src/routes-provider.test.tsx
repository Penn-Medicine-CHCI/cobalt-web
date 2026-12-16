// Initialize services before the route tree to avoid the HTTP client import cycle.
import '@/lib/services';

import React, { Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { matchRoutes, MemoryRouter, RouteObject, useRoutes } from 'react-router-dom';

jest.mock('@/components/svg-icon', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-account', () => () => ({ account: {}, institution: {} }));

const mockLoadDatePicker = jest.fn();
jest.mock('@/components/date-picker', () => {
	mockLoadDatePicker();
	return { __esModule: true, default: () => null };
});

const mockLoadTypeahead = jest.fn();
jest.mock('@/components/typeahead-helper', () => {
	mockLoadTypeahead();
	return jest.requireActual('@/components/typeahead-helper');
});

function matchRoute(routes: RouteObject[], path: string) {
	const matches = matchRoutes(routes, path);
	if (!matches) throw new Error(`No route matched ${path}`);
	return matches[matches.length - 1];
}

it('defers the date picker until an appointment form loads', async () => {
	const { routes } = await import('@/routes');
	expect(matchRoute(routes, '/sign-in').route.path).toBe('sign-in');
	expect(matchRoute(routes, '/scheduling').route.path).toBe('scheduling');
	expect(mockLoadDatePicker).not.toHaveBeenCalled();

	await matchRoute(routes, '/scheduling/appointments/test/edit').route.lazy?.();
	expect(mockLoadDatePicker).toHaveBeenCalled();
});

it.each([
	['appointments/new-appointment', 'RoutedEditAppointmentPanel', {}],
	['appointments/123/edit', 'RoutedEditAppointmentPanel', { appointmentId: '123' }],
	['appointments/123', 'RoutedAppointmentDetailPanel', { appointmentId: '123' }],
	['availabilities', 'RoutedManageAvailailityPanel', {}],
	['availabilities/new-availability', 'RoutedEditAvailabilityPanel', {}],
	['availabilities/new-blocked-time', 'RoutedEditAvailabilityPanel', {}],
	['availabilities/456/edit', 'RoutedEditAvailabilityPanel', { logicalAvailabilityId: '456' }],
	['availabilities/456', 'RoutedSelectedAvailabilityPanel', { logicalAvailabilityId: '456' }],
])('loads the correct panel for /scheduling/%s', async (path, component, params) => {
	const { routes } = await import('@/routes');
	const match = matchRoute(routes, `/scheduling/${path}`);
	expect(match.params).toEqual(params);
	expect(await match.route.lazy?.()).toHaveProperty('Component.name', component);
});

it('keeps the calendar unavailable without a linked provider', async () => {
	const { routes } = await import('@/routes');
	const matches = matchRoutes(routes, '/scheduling')!;
	const guard = matches[matches.length - 2].route;
	const CalendarRoutes = () => useRoutes([guard]);

	render(
		<MemoryRouter initialEntries={['/scheduling']}>
			<Suspense fallback={null}>
				<CalendarRoutes />
			</Suspense>
		</MemoryRouter>
	);
	expect(await screen.findByText('Sorry, the resource you requested was not found.')).toBeInTheDocument();
});

const managementScreens = [
	['profile', 'ProviderManagementProfile'],
	['basics', 'ProviderManagementBasics'],
	['clinical-background', 'ProviderManagementClinicalBackground'],
	['communication', 'ProviderManagementCommunication'],
	['bluejeans-connection', 'ProviderManagementBluejeansConnection'],
	['payment-types-accepted', 'ProviderManagementPaymentTypesAccepted'],
	['personal-details', 'ProviderManagementPersonalDetails'],
	['cobalt-bio', 'ProviderManagementCobaltBio'],
];

function routesWithProviderManagement(enabled: boolean) {
	let routes: RouteObject[] = [];
	// The route tree reads the feature flag once at module initialization.
	jest.isolateModules(() => {
		const { config } = jest.requireActual<typeof import('@/config')>('@/config');
		config.providerManagementFeature = enabled;
		jest.requireActual('@/lib/services');
		routes = jest.requireActual<typeof import('@/routes')>('@/routes').routes;
	});
	return routes;
}

it('omits management screens when disabled and keeps provider details available', () => {
	const routes = routesWithProviderManagement(false);
	expect(matchRoute(routes, '/providers/test-provider').route.id).toBe('provider-detail');
	for (const [path] of managementScreens) {
		expect(matchRoute(routes, `/providers/123/${path}`).route.path).toBe('*');
	}
	expect(mockLoadTypeahead).not.toHaveBeenCalled();
});

it('defers typeahead until a provider opens an editor that needs it', async () => {
	const routes = routesWithProviderManagement(true);
	await matchRoute(routes, '/providers/123/profile').route.lazy?.();
	expect(mockLoadTypeahead).not.toHaveBeenCalled();

	await matchRoute(routes, '/providers/123/basics').route.lazy?.();
	expect(mockLoadTypeahead).toHaveBeenCalled();
});

it('loads the matching management screen for each enabled provider route', async () => {
	const routes = routesWithProviderManagement(true);
	expect(matchRoute(routes, '/providers/test-provider').route.id).toBe('provider-detail');
	for (const [path, component] of managementScreens) {
		const { route, params } = matchRoute(routes, `/providers/123/${path}`);
		expect(params.providerId).toBe('123');
		expect(await route.lazy?.()).toHaveProperty('Component.name', component);
	}
});

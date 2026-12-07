import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { CobaltThemeProvider } from '@/jss/theme';
import { SignInPatient } from './sign-in-patient';

const mockUseAccount = jest.fn();

jest.mock('@/hooks/use-account', () => ({
	__esModule: true,
	default: () => mockUseAccount(),
}));

jest.mock('@/components/inline-alert', () => ({ InlineAlert: () => null }));

function renderSignIn(landingPageTaglineOverride?: string) {
	mockUseAccount.mockReturnValue({
		institution: {
			name: 'Sample Clinic',
			myChartName: 'MyChart',
			integratedCareProgramName: 'Sample Care',
			landingPageTaglineOverride,
		},
		accountSources: [],
	});
	return render(
		<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
			<CobaltThemeProvider>
				<SignInPatient onAccountSourceClick={jest.fn()} />
			</CobaltThemeProvider>
		</MemoryRouter>
	);
}

it('renders a formatted tagline as a heading followed by a smaller, spaced paragraph', () => {
	renderSignIn(
		'<h4>Use MyChart to self-schedule.</h4><p>Need an account? Choose <strong>Activate an account</strong>.</p>'
	);

	const tagline = screen.getByRole('heading', { name: 'Use MyChart to self-schedule.' });
	const guidance = tagline.nextElementSibling;
	expect(guidance).toHaveTextContent('Need an account? Choose Activate an account.');
	expect(guidance).toHaveStyle({ marginTop: '16px', fontSize: '1.2rem' });
	expect(guidance?.querySelector('strong')).toHaveTextContent('Activate an account');
});

it.each([
	['Care for employees & families', 'Care for employees & families'],
	[undefined, 'The Sample Care program connects you to the correct level of mental healthcare'],
])('preserves the plain or default heading for the override %p', (override, expected) => {
	renderSignIn(override);

	expect(screen.getByRole('heading', { name: expected })).toBeInTheDocument();
});

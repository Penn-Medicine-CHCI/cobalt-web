# Cobalt web first-load performance plan

**Goal** — Shrink the shared JavaScript bundle that blocks the first screen. Check total JavaScript requested on a cold visit to catch code that moves out of the main bundle but still loads immediately.

**Current focus** — [Scheduling and provider management](#4-defer-scheduling-and-provider-management) now load on demand. Browser verification is pending for scheduling, provider management and the [patient route split](#patient-route-split). Illustration work stays on hold.

## First-load results for Cobalt

As of December 16, 2026, loading MHIC, patient, scheduling and provider management screens on demand cut the uncompressed JavaScript for a fresh sign-in from **2.90 MB to 1.49 MB** (**48.6% less**). At gzip level 9, the same four scripts went from **848 KB to 480 KB** (**43.4% less**).

| JavaScript                     | Original | Current |   Saved | Reduction |
| ------------------------------ | -------: | ------: | ------: | --------: |
| Main bundle, uncompressed      |  2.78 MB | 1.36 MB | 1.41 MB |     50.9% |
| Main bundle, gzip              |   777 KB |  408 KB |  369 KB |     47.5% |
| Total sign-in JS, uncompressed |  2.90 MB | 1.49 MB | 1.41 MB |     48.6% |
| Total sign-in JS, gzip         |   848 KB |  480 KB |  368 KB |     43.4% |

The sign-in total includes the main bundle, analytics and two route scripts. These are local production-build sizes for a simulated cold visit. Live transfer sizes and page-load times still need browser measurements.

For each update, calculate the cumulative reduction from the [original byte counts](#reporting-baseline) before rounding. Keep the same Cobalt build configuration and sign-in scenario.

## Starting estimates and proposed targets

The December 16, 2026 review used an existing local build with `main.a5d1f49f.js`. Some sources in that build differ from the checkout. Confirm the estimates against a fresh build and the deployed site before adopting budgets.

| JavaScript                     | Minified | Gzip estimate | Proposed gzip target |
| ------------------------------ | -------: | ------------: | -------------------: |
| Main bundle                    | 2,759 KB |        775 KB |         Under 500 KB |
| Cold sign-in at `/sign-in`     | 2,886 KB |        846 KB |         Under 550 KB |
| Cold signed-in homepage at `/` | 4,084 KB |      1,186 KB |         Under 700 KB |

The route totals include the main bundle, the local analytics script and the route's initial chunks. They exclude runtime third-party requests. Sizes use decimal KB. The proposed targets aim for roughly **35–45% less initial JavaScript**. Track actual browser transfer sizes separately because production compression may differ.

## 1. Establish the baseline

-   [x] Build revision `204d20ec0` for Cobalt and Penn. See the [MHIC build comparison](#mhic-build-comparison). Check [build.js](../build.js) before running the build because it clears the existing build directory.
-   [ ] Record the browser and throttling settings. Capture three cold loads per route with the browser cache disabled. Keep a signed-in session for protected routes. Test `/sign-in`, `/`, `/ic/patient` and `/ic/mhic` with the appropriate accounts and record the final destination after redirects.
-   [ ] In DevTools, record the median JS transferred, JS execution time, Largest Contentful Paint (LCP) and time until the first useful action is available. Use the same action for each repeat, such as selecting a sign-in option or opening a patient order.
-   [ ] Check the deployed JS response headers for Brotli or gzip. [server.js](../server.js) serves static assets directly, so verify whether a CDN or proxy already handles compression. Prioritize enabling compression if it is missing.

Use test accounts and keep patient details, tokens and raw network captures out of this document.

## 2. Remove unnecessary downloads

The figures below describe code present in the reviewed build. Some items overlap, and a feature may still need the code later. Measure each change independently.

### A. Load only the screening art that appears

**On hold · Low effort · 367 KB gzip on the homepage**

[ScreeningPromptImage](../src/components/screening-prompt-image.tsx) imports 14 SVGs as React components. The [homepage](../src/pages/index.tsx) requests their shared chunk even when onboarding stays closed.

-   [ ] Map screening image IDs to asset URLs and render the selected image with `<img>` where inline SVG behavior is unnecessary. Preserve dimensions, responsive styles and accessible text.
-   [ ] Load `ScreeningFlow` when onboarding is needed. Check the [course exports](../src/components/courses/index.ts) for another path that pulls screening code into the homepage.
-   [ ] Verify that a homepage visit with onboarding closed downloads no screening artwork. Test modal and full-page onboarding, next and previous questions, and course screenings.

### B. Route-loading plan

**First milestone** — A fresh sign-in or patient landing page should load no MHIC screens. Staff should still be able to open an order from a saved link and start an assessment.

The earlier build contained about **99 KB gzipped** of MHIC components and drag-and-drop dependencies in the main bundle. That figure describes the old build. Measure the actual reduction on the current branch, including any new chunks requested before the page is usable.

#### 1. Defer both MHIC imports together

**Why both?** At revision `204d20ec0`, [routes.tsx](../src/routes.tsx) imports the [shelf module](../src/routes/ic/mhic/patient-order-shelf.tsx) to read its route definition. It also imports [order assessment](../src/routes/ic/mhic/order-assessment.tsx), which reaches the shelf through the [MHIC exports](../src/components/integrated-care/mhic/index.ts) and [shelf outlet](../src/components/integrated-care/mhic/mhic-shelf-outlet.tsx). A static import check found 60 reachable MHIC files even after excluding the first import. Excluding both left zero. Confirm this prediction in the optimized build.

-   [x] Move `mhicShelfRouteObject` into `routes.tsx` and remove its export from `patient-order-shelf.tsx`. Keep `path: ':patientOrderId'`, `handle.isMhicPatientOrderShelf`, the existing dynamic import and all four parent routes. Leave the shelf's `loader`, `Component` and polling logic in place.
-   [x] Replace the static `MhicOrderAssessment` import with [lazyLoadWithRefresh](../src/lib/utils/error-utils.ts) using its existing default export. Keep the [order layout](../src/routes/ic/mhic/order-layout.tsx) loader, index route, question route and loading fallback intact.
-   [x] Preserve `requireAuthLoader`, the institution gate, [login destinations](../src/contexts/account-context.tsx) and route IDs.
-   [x] Add [router tests](../src/routes-ic.test.tsx) for deferred imports, the four shelf URLs, the loader and component, the assessment index and the question route.
-   [x] Check source maps for MHIC modules and both drag-and-drop packages. Compare cold JS for sign-in, patient landing and staff routes in both compiled builds.
-   [x] Verify patient and MHIC sign-in, shelves, assessments and patient pages manually.
-   [ ] Confirm in the browser that `/sign-in` and `/ic/patient` skip staff-only chunks. Record total cold JS and first-action timing on both routes and `/ic/mhic`.

**First review checkpoint** — Compare results before proceeding. A smaller main file counts as a win only if the relevant page downloads less JS overall. If MHIC code still loads on sign-in, trace the remaining static import or early chunk request before expanding the change.

#### 2. Defer shelf details within the staff panel if measurements justify it

**On hold** — The shelf is already outside the shared main bundle. Revisit only if staff panel startup becomes a separate priority.

The [staff layout](../src/routes/ic/mhic/mhic-layout.tsx), four list views and shelf outlet import `useMhicPatientOrdereShelfLoaderData` from the shelf implementation. Step 1 can therefore improve sign-in while an empty staff panel still loads the shelf.

-   [ ] Compare opening the overview with no selected order against opening the first order. If shelf code is material on overview, extract the hook and its data type into a small shared module. Update all six consumers and use type-only imports for the data contract.
-   [ ] Recheck the MHIC exports. Use direct imports where an observed dependency still brings in shelf details. Keep the existing match handle and recent-order updates.
-   [ ] Measure both the initial panel and first shelf open. Keep this follow-up separate if it adds noticeable delay to opening an order.

#### 3. Defer seven patient screens

-   [x] Use `lazyLoadWithRefresh` for the default exports in [the patient routes](../src/routes/ic/patient). Cover demographics introduction, demographics, thank-you, assessment completion, eligibility exit, assessment results and check-in.
-   [x] Keep the already lazy landing page, [patient layout](../src/routes/ic/patient/patient-layout.tsx), error handling and `eligibility-exit/:screeningSessionId` parameter intact. Check that unrelated sign-ins skip patient screen code.
-   [x] Run the [eligibility-exit test](../src/routes/ic/patient/eligibility-exit.test.tsx) and check all seven direct links in both compiled builds with synthetic data.
-   [ ] Manually verify patient intake, assessment completion and results, eligibility exit or check-in where available. Refresh a patient deep link and check transitions under throttling.

#### 4. Defer scheduling and provider management

**Implemented** — Before this change both Cobalt and Penn included 18 scheduling files and eight provider management screens in the main script. The two steps removed [336 KB uncompressed and 81 KB gzipped](#scheduling-and-provider-management-results) from both the Cobalt main script and cold sign-in.

Only [routes.tsx](../src/routes.tsx) changed in production code. Each route's `lazy` callback imports a single file and returns its named export as React Router's `Component`. The edit panels reuse callbacks across URLs. Authentication, error handling, widget implementations, [date picker CSS](../src/app-providers.tsx) and SVGs stayed intact.

##### 4a. Scheduling panels and date picker

The [calendar](../src/pages/scheduling/my-schedule.tsx) was already lazy. Its child panels now load separately, including the [appointment](../src/pages/scheduling/appointment-form.tsx) and [availability](../src/pages/scheduling/availability-form.tsx) forms that import [DatePicker](../src/components/date-picker.tsx).

-   [x] Remove the five static panel imports. Connect the eight children of `/scheduling` to their existing named exports.

| Child paths under `/scheduling/`                                                                                   | Named export                                                                                      |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `appointments/new-appointment`, `appointments/:appointmentId/edit`                                                 | [RoutedEditAppointmentPanel](../src/pages/scheduling/routed-edit-appointment-panel.tsx)           |
| `appointments/:appointmentId`                                                                                      | [RoutedAppointmentDetailPanel](../src/pages/scheduling/routed-appointment-detail-panel.tsx)       |
| `availabilities`                                                                                                   | [RoutedManageAvailailityPanel](../src/pages/scheduling/routed-managed-availabilities-panel.tsx)   |
| `availabilities/new-availability`, `availabilities/new-blocked-time`, `availabilities/:logicalAvailabilityId/edit` | [RoutedEditAvailabilityPanel](../src/pages/scheduling/routed-edit-availability-panel.tsx)         |
| `availabilities/:logicalAvailabilityId`                                                                            | [RoutedSelectedAvailabilityPanel](../src/pages/scheduling/routed-selected-availability-panel.tsx) |

-   [x] Preserve `ToggledOutlet`, [canAccessProviderScheduling](../src/lib/utils/account-utils.ts), `hideFooter`, the `MySchedule` parent and its outlet context. The edit panels use the URL suffix to distinguish creating an appointment, availability or blocked time.
-   [x] Add [provider route tests](../src/routes-provider.test.tsx) following [routes-ic.test.tsx](../src/routes-ic.test.tsx). Check that importing the router and matching sign-in or the calendar loads no panel. Match all eight paths, check `appointmentId` and `logicalAvailabilityId` where present and resolve each callback to the expected component. Check that an account without a provider ID still sees `NoMatch`.
-   [x] Run the [appointment detail test](../src/pages/scheduling/appointment-detail-panel.test.tsx) and the checks below. Confirm that the scheduling panels and date picker JavaScript leave the main and sign-in scripts.

-   [ ] **Manual browser check** — With a linked provider test account, open `/scheduling` and switch calendar dates. Open an appointment, edit its date and cancel. Test availability and blocked time, refresh a detail link and check that closing returns to the expected date or panel. Save a test change and confirm both calendars refresh. Canceling a new availability returns to the calendar, as it did before this change.

##### 4b. Provider management and typeahead

The [local flag](../src/config/config.local.ts) defaults to `false`. The old [grouped import](../src/pages/provider-management/index.tsx) pulled in every screen even with the flag off.

-   [x] Remove the grouped import. Keep the eight routes inside `config.providerManagementFeature` and import each file directly by its literal path. For example, `providers/:providerId/basics` should load `@/pages/provider-management/basics` and return `ProviderManagementBasics` as `Component`. Importing the shared index dynamically would still group the screens together.
-   [x] Apply the same mapping to `profile`, `clinical-background`, `communication`, `bluejeans-connection`, `payment-types-accepted`, `personal-details` and `cobalt-bio`. Preserve the separate `providers/:urlName` route and its `provider-detail` ID.
-   [x] Set the flag before importing the route tree in isolated tests. With the flag off, confirm no management route is registered. With it on, match all eight paths, check `providerId` and resolve each expected component. Test `providers/:urlName` in both cases. Leave the local default unchanged.
-   [x] Repeat the size checks. Confirm that management screens, [TypeaheadHelper](../src/components/typeahead-helper.tsx) and `react-bootstrap-typeahead` leave the main and sign-in scripts. Check that the scheduling code stays deferred.

-   [ ] **Manual browser check** — In a flag-enabled test session, use a linked provider account to open its profile, follow edit links and reload a deep link. Select and remove typeahead options in Basics, Clinical Background and Personal Details. Verify that Back returns to the profile when entered from there. Some forms currently prevent submission without saving, so compare with existing behavior.

##### Checks after each step

-   [x] Run the frontend suite and build Cobalt and Penn in separate output directories using the same production compiler and local settings as the baseline.
-   [x] Check source maps for the main bundle and every initial sign-in script. Record byte counts and percentage changes in the [measurement log](#reporting-baseline).
-   [x] Simulate delayed chunks and missing scripts with test data. Check the first panel or editor, Retry and the refresh flag.
-   [ ] Verify real browser timings, navigation on a slow network and recovery after a reload.

#### Integrated care verification checklist

| Scenario                                                                                             | Expected behavior                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signed out, IC disabled, patient and staff logins                                                    | Existing guards and redirects still select the correct destination. Sign-in and patient landing skip MHIC screens.                                                                             |
| Shelf opened from `/ic/mhic/overview`, `my-patients/:mhicView`, `orders/search` and `patient-orders` | Append `/:patientOrderId` under each parent. Direct links, refresh, tabs, back and close work. Filters and query strings survive closing.                                                      |
| Shelf open in a focused tab                                                                          | Updates appear after the [45-second polling interval](../src/hooks/use-polled-loader-data.ts). Switching orders or closing stops the previous shelf's polling. Recent orders update correctly. |
| `/ic/mhic/order-assessment/:patientOrderId`                                                          | Begin, resume and review an assessment. Refresh a question URL and confirm the same order and question appear.                                                                                 |
| `/ic/patient`                                                                                        | Complete demographics, enter an assessment, exercise results or eligibility exit and open check-in. Test a deep link with a signed-in patient.                                                 |
| Slow network or unavailable chunk                                                                    | Existing loaders and error recovery work without a blank screen or repeated refreshes.                                                                                                         |

Run the frontend suite with `CI=true npm test -- --watchAll=false --runInBand` from the web repo. Compare the same institution builds and browser conditions as in section 1. Keep each stage independently reversible by committing it separately.

### C. Move two shared illustrations out of JavaScript

**On hold · Low effort · About 82 KB gzip in main**

-   [ ] Use image URLs for `woman-at-desk.svg` in [ScreeningIntro](../src/components/integrated-care/common/screening-intro.tsx) and `woman-with-cat.svg` in [DemographicsThanks](../src/routes/ic/patient/demographics-thanks.tsx). Optimize the SVG files if further savings are useful.
-   [ ] Confirm unrelated routes fetch neither illustration. Check image sizing and layout stability on mobile and desktop. Include image bytes in the comparison on screens that display the art.

### D. Separate read-only content from Quill

**On hold** — The original estimate was 48 KB gzipped. The patient route split already removed Quill from the main bundle.

-   [ ] Extract `WysiwygDisplay` and its display styles from [wysiwyg-basic.tsx](../src/components/wysiwyg-basic.tsx). Update read-only callers to import it directly. Keep Quill registration and editor dependencies in the editing module.
-   [ ] Check the import of `GroupSessionDetailNavigationSource` in [screening.hooks.tsx](../src/pages/screening/screening.hooks.tsx). Move the enum to a shared model if importing it still pulls in the [group session route](../src/routes/group-session-detail.tsx).
-   [ ] Confirm read-only pages skip Quill. Verify formatted lists, alignment, links and editing in the CMS and encounter notes.

## 3. Trim remaining dependencies

Recheck these estimates after the route work. Pick the largest remaining contributor to the route being improved.

| Work item          | Approximate gzip size in main | Effort       |
| ------------------ | ----------------------------: | ------------ |
| Font Awesome kit   |                         69 KB | Medium       |
| Compatibility code |                         49 KB | Low to audit |
| Lodash             |                         29 KB | Low          |

-   [ ] **Icons** — Audit dynamic icon names in [svg-icon.tsx](../src/components/svg-icon.tsx). Try explicit imports or a smaller registry. Verify icons selected from data, CSS masks and institution overrides.
-   [ ] **Browser support** — Compare [polyfills.ts](../src/polyfills.ts) and the abort controller import in [app.tsx](../src/app.tsx) with supported browsers. Remove redundant polyfills only after testing the oldest supported clients.
-   [ ] **Lodash** — Follow the individual import pattern in [intro-assessment.tsx](../src/pages/intro-assessment.tsx), such as `lodash/cloneDeep`. Check whether another dependency still includes the full library.
-   [ ] **Drag and drop** — Evaluate migrating [the table customization modal](../src/components/integrated-care/mhic/mhic-customize-table-modal.tsx) to the existing `@hello-pangea/dnd` library. Test keyboard and pointer reordering before removing `react-beautiful-dnd`. Its size is included in section B.
-   [ ] **Analytics** — Review [analytics-context.tsx](../src/contexts/analytics-context.tsx) and [index.html](../public/index.html). Load optional SDKs only when enabled. Verify that initial page views and sign-in events are recorded once.

## 4. Keep the gains

-   [ ] Check long-lived immutable caching for content-hashed assets. Keep HTML and unversioned scripts revalidatable. Measure repeat visits separately from cold loads.
-   [ ] Add a build report for gzip sizes of the main bundle and initial route chunks. Flag regressions against the verified baseline, then set budgets once the team agrees on targets.
-   [ ] Repeat the cold-load tests after each change. Check that opening the first deferred feature still feels responsive and that a deployment with new chunk names recovers cleanly.

## Measurement log

### Reporting baseline

Use revision `204d20ec0` as the fixed baseline for the final report. The first checkpoint covers both the MHIC and patient route changes in `d0f871d95`. Each value is in bytes. Calculate each reduction as `100 × (original − current) / original`.

| Cobalt build                   |      Main | Main gzip | Sign-in total | Sign-in total gzip |
| ------------------------------ | --------: | --------: | ------------: | -----------------: |
| Original (`204d20ec0`)         | 2,778,544 |   777,017 |     2,904,987 |            847,941 |
| MHIC and patient (`d0f871d95`) | 1,699,989 |   489,170 |     1,830,212 |            561,161 |
| After scheduling               | 1,452,610 |   432,113 |     1,582,833 |            504,104 |
| After provider management      | 1,364,366 |   408,151 |     1,494,589 |            480,142 |

### MHIC build comparison

December 16, 2026 · Baseline `204d20ec0` and the first MHIC split. Both builds used the production compiler with local settings. Values are decimal KB, calculated with the build tool's gzip level 9. Each route total includes the main script, analytics and the chunks requested in an isolated jsdom run with mock API responses. Live browser timings remain open.

| Script or cold route        | Cobalt before | Cobalt after | Penn before | Penn after |
| --------------------------- | ------------: | -----------: | ----------: | ---------: |
| Main script                 |         777.0 |        653.9 |       777.1 |      653.9 |
| `/sign-in`                  |         847.9 |        724.8 |       846.8 |      723.6 |
| `/ic/patient`               |         790.2 |        667.7 |       790.2 |      667.7 |
| `/ic/mhic` through overview |         791.5 |        793.2 |       791.5 |      793.2 |
| Direct order assessment     |         785.1 |        788.1 |       785.1 |      788.1 |

The main source maps went from 59 MHIC files to zero. Sign-in and patient landing skipped both drag-and-drop packages and the staff screens. The overview still loads the shelf, and its JS request count rose from four to eight.

All 365 frontend tests passed. With synthetic data, the compiled builds rendered the assessment introduction and supported switching shelf tabs, closing with the query string intact, and stopping order polling after close. The polling check used an accelerated timer.

Manual verification on December 16, 2026 covered signing in as MHIC and patient, opening shelves, assessments and patient pages. The tester reported that all worked as expected.

### Patient route split

December 16, 2026 · Compared with the MHIC split above using the same build settings and isolated jsdom runs. Sizes are decimal KB gzipped. Patient landing used a test account with no open order.

| Script or cold route        | Cobalt before | Cobalt after | Penn before | Penn after |
| --------------------------- | ------------: | -----------: | ----------: | ---------: |
| Main script                 |         653.9 |        489.2 |       653.9 |      489.2 |
| `/sign-in`                  |         724.8 |        561.2 |       723.6 |      560.0 |
| `/ic/patient`               |         667.7 |        583.9 |       667.7 |      583.9 |
| `/ic/mhic` through overview |         793.2 |        708.9 |       793.2 |      709.0 |
| Direct order assessment     |         788.1 |        734.9 |       788.1 |      734.9 |

Across both changes, Cobalt's main script shrank by **37%** and total sign-in JS fell by **34%**. Sign-in still requested four scripts and skipped all seven patient screens. Patient landing went from four JS requests to nine and the MHIC overview from eight to thirteen in this step. Both downloaded fewer bytes. Real network delays and time to first interaction are still unmeasured.

Both main source maps now exclude the seven patient routes, Quill and the two shared illustrations. The SVG components and styling stayed intact. All 366 frontend tests passed. Simulated visits covered each patient screen, the redirect from assessment completion to results, the MHIC overview, order assessment and shelf interactions.

### Scheduling and provider management results

December 16, 2026 · Each percentage below compares with the immediately preceding build. The cumulative results at the top use the original baseline. Sign-in still requested four scripts, so each step saved the same number of bytes in main and total sign-in JS.

| Cobalt change       | Uncompressed saved | Gzip saved | Main reduction, raw / gzip | Sign-in reduction, raw / gzip |
| ------------------- | -----------------: | ---------: | -------------------------: | ----------------------------: |
| Scheduling panels   |          247,379 B |   57,057 B |              14.6% / 11.7% |                 13.5% / 10.2% |
| Provider management |           88,244 B |   23,962 B |                6.1% / 5.5% |                   5.6% / 4.8% |

The original estimates covered the panels, screens and two widgets. The scheduling split also removed dependencies including Formik and React Input Mask from startup. In both institutions, the main and sign-in source maps now exclude the scheduling panels, provider management screens, `react-datepicker` and `react-bootstrap-typeahead`. Penn's final main script measured 1,364,337 B uncompressed and 408,169 B gzipped. Its sign-in total measured 1,490,703 B and 478,928 B respectively.

All 379 frontend tests passed. Separate Cobalt and Penn builds with the provider flag enabled also kept both widgets out of sign-in. Simulated visits with synthetic responses covered all 16 routes, changing dates, canceling edits, opening blocked time and selecting and removing typeahead options. Simulated appointment and availability saves refreshed both calendars. Opening the calendar without a panel requested five scripts, up from three. When a panel or editor script failed to load, jsdom showed Retry and the app set its existing refresh flag. Real browser reload behavior and timings remain open.

### Browser measurements

Copy the relevant row for each change. Record median results under the same conditions. Use the notes column for the PR, build, institution, compression and any trade-offs.

| Date / change | Entry route   | JS transferred (KB) | JS execution (ms) | LCP (ms) | First useful action (ms) | Notes |
| ------------- | ------------- | ------------------: | ----------------: | -------: | -----------------------: | ----- |
| Baseline      | `/sign-in`    |                     |                   |          |                          |       |
| Baseline      | `/` signed in |                     |                   |          |                          |       |
| Baseline      | `/ic/patient` |                     |                   |          |                          |       |
| Baseline      | `/ic/mhic`    |                     |                   |          |                          |       |

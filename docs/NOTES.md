# Network Devices notes

These notes explain what each file does and why, in plain words. The app builds on what hello-hosts proved: a backend function, a DRUIDS table, and an upload.

## What the app does

The app lists Network Device Monitoring (NDM) devices with their vendor, type, IP address, status, and how many interfaces are up, down, or in warning. Clicking a device opens a side panel with that device's interfaces and their status.

Above the table is one line with the device count and how many interfaces are down, then three pie charts: Vendor, Device type, and Location. Each pie shows the four largest groups plus Other, with a legend that lists every slice and its percentage. Hovering a slice or a legend row highlights it and shows its exact count. The pies always count exactly the devices the table shows, after every filter and the search.

A dashboard can control the vendor and device type. When the dashboard has a template variable for one of them, the matching filter shows the dashboard's value, is locked, and says "Set by the dashboard". When the dashboard has no such variable, or the app runs on its own, the filter stays usable. The Location filter and the search box are always local.

The table shows "Showing 1 to 25 of N", has a search box that matches name, IP, vendor, type, location, and model, a gear menu for showing and hiding columns, sortable headers, and a page size selector.

## Dashboard setup

Add two template variables to the dashboard that embeds the app:

| Template variable | Tag | Example value |
| --- | --- | --- |
| `vendor` | `device_vendor` | `cisco` |
| `device_type` | `device_type` | `router` |

The app finds each variable by its tag first, then by its name, so either is enough. The value `*` means all. A variable with several values selected filters to any of them.

## Files

### `src/networkDevices.backend.ts`

This is the backend. It runs on Datadog's servers, never in the browser. It has three functions.

- `getNetworkDevices(filters)` calls `listDevices` from `@datadog/action-catalog/dd/networkdevicemonitoring`. It asks for at most 500 devices. When there is one vendor and one type, it passes them to the API as a tag filter such as `device_vendor:cisco,device_type:router`, so the API does the filtering. The API combines tag filters with AND, so it cannot match "cisco or juniper". When a filter has several values, the function filters the results itself. It returns only the fields the table needs.
- `getFilterOptions()` lists every vendor and device type in the org, for the local filters. It always runs without a filter, so the lists never shrink when a filter is set.
- `getDeviceInterfaces(deviceId)` calls `getInterfaces` for one device and returns at most 500 interfaces, sorted by index.

Every value from the page or the dashboard is checked against a strict pattern before it reaches the API. Anything with unexpected characters is dropped or rejected.

### `src/useDeviceFilters.ts`

This hook decides where the vendor and type filters come from. It calls `useDatadogAppInput(datadogDashboard)`. That input has four states: `pending` while it connects, `ready` when the app is embedded in a dashboard, and `unavailable` or `failed` when there is no dashboard. Each filter is decided on its own: if the dashboard has a matching variable, its value wins and the filter is locked. Otherwise the local choice is used.

### `src/App.tsx`

This is the page. Vendor and type go to the backend. Location and search filter the loaded devices in the browser, in one place, and that one list feeds both the pies and the table. The table's search box runs in manual mode: it reports what was typed and the app does the filtering, so the pies stay in sync. The large title is hidden when embedded, because the dashboard widget already has a title. The device name is a button that opens the side panel. React Query caches each vendor and type combination, so switching back to an earlier one is instant.

### `src/PieChart.tsx` and `src/pieSlices.ts`

DRUIDS has no chart component, so the pies are drawn as plain SVG. `pieSlices.ts` groups values into the four largest plus Other and picks colors. `PieChart.tsx` draws the slices with a small gap between them, the legend, and the hover highlight.

The slice order and colors come from everything the backend returned, before search and location are applied. So searching shrinks a slice but never repaints a vendor in a different color.

The colors are a fixed set checked with a color blindness and contrast validator, separately for light and dark mode. Four colors plus a gray Other is the most that passes in both modes. The app reads the Datadog theme through the `datadogTheme` input to pick the light or dark set.

`@datadog/apps-frontend/visualizations` can render native Datadog widgets, but those get their numbers from Datadog queries. They could not count the exact filtered list the table shows, so they are not used here.

### `src/InterfacesPanel.tsx`

This is the side panel that opens when a device name is clicked. It loads interfaces only for that device. Loading every interface for every device would take one call per device, and Cisco alone has about 1,400 interfaces in the Demo org.

The panel shows a pie of interface status above the interface list, with the count and percentage of each status. Status is a state, not an identity, so this pie uses the reserved status colors instead of the vendor and type palette: up is green, warning is yellow, down is red, and off is gray. The slices always go in the order up, warning, down, off. That keeps green and red apart around the circle, which is the order that passes the color blindness check.

### `src/VendorPanel.tsx`

This is the side panel that opens when a vendor is clicked in a row. It loads that vendor's devices with its own backend call, without the page's type filter or search, so it always shows every device type the vendor has. It shows a pie of device types with counts, then a table listing every type, including the small ones the pie folds into Other.

### `src/status.ts`

This maps statuses to DRUIDS colors. Interfaces that are up are green, warning is orange, and down is red. Devices that are ok are green and unreachable devices are red.

### `src/getGreeting.backend.ts`

This is the scaffold sample. Nothing calls it, so the upload leaves it out. It can be deleted.

## Things to know

- **Credentials.** The dev server uses the API and application keys in the shell, so load the keys for the org you want before running `npm run dev`. The application key needs **Actions API Access** for the backend and **Apps** to upload.
- **Dashboard control can only be tested once the app is embedded.** In local dev there is no dashboard, so all filters are local.
- **The device table pages through results,** 25 rows per page by default, with a selector to change it.
- **React warnings in the browser console** about `element.ref` and `UNSAFE_componentWillMount` come from inside DRUIDS components, not from this app's code.

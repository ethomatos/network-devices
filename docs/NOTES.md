# Network Devices notes

These notes explain what each file does and why, in plain words. The app builds on what hello-hosts proved: a backend function, a DRUIDS table, and an upload.

## What the app does

The app lists Network Device Monitoring (NDM) devices with their vendor, type, IP address, status, and how many interfaces are up, down, or in warning. Clicking a device opens a side panel with that device's interfaces and their status.

A dashboard controls which devices appear. When the app is embedded in a dashboard, it reads the dashboard's template variables for vendor and device type. When it runs on its own, for example in local dev, it shows its own Vendor and Device type filters.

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

This hook decides where the filters come from. It calls `useDatadogAppInput(datadogDashboard)`. That input has four states: `pending` while it connects, `ready` when a dashboard provides template variables, and `unavailable` or `failed` when there is no dashboard. When it is `ready`, the hook uses the dashboard's values. Otherwise it uses the local filters.

### `src/App.tsx`

This is the page. It shows a summary line with the device count and interface totals, the local filters when there is no dashboard, and the device table. The device name is a button that opens the side panel. React Query caches each filter combination, so switching back to an earlier filter is instant.

### `src/InterfacesPanel.tsx`

This is the side panel. It loads interfaces only for the device that was clicked. Loading every interface for every device would take one call per device, and Cisco alone has about 1,400 interfaces in the Demo org.

### `src/status.ts`

This maps statuses to DRUIDS colors. Interfaces that are up are green, warning is orange, and down is red. Devices that are ok are green and unreachable devices are red.

### `src/getGreeting.backend.ts`

This is the scaffold sample. Nothing calls it, so the upload leaves it out. It can be deleted.

## Things to know

- **Credentials.** The dev server uses the keys in the shell. For the Demo org, run `dduse se-demo` before `npm run dev`. The application key needs **Actions API Access** for the backend and **Apps** to upload.
- **Dashboard control can only be tested once the app is embedded.** In local dev there is no dashboard, so the app always shows its own filters.
- **The device table pages through results.** DRUIDS `Table` shows 10 rows per page by default.
- **React warnings in the browser console** about `element.ref` and `UNSAFE_componentWillMount` come from inside DRUIDS components, not from this app's code.

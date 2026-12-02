import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@datadog/druids/form/Button';
import { Select } from '@datadog/druids/form/Select';
import { Grid } from '@datadog/druids/layout/Grid';
import { GridItem } from '@datadog/druids/layout/GridItem';
import { Spacing } from '@datadog/druids/layout/Spacing';
import { StatusPill } from '@datadog/druids/pills/StatusPill';
import { Table, type CellProps, type TableColumn } from '@datadog/druids/table/Table';
import { Text } from '@datadog/druids/typography/Text';

import { InterfacesPanel } from './InterfacesPanel';
import { VendorPanel } from './VendorPanel';
import { getFilterOptions, getNetworkDevices, type DeviceSummary } from './networkDevices.backend';
import { PieChart } from './PieChart';
import { buildSlices, useChartTheme } from './pieSlices';
import { deviceStatusLevel } from './status';
import { useDeviceFilters } from './useDeviceFilters';

type Option = { label: string; value: string };

const ALL_OPTION: Option = { label: 'All', value: '' };


function toOptions(values: string[]): Option[] {
    return [ALL_OPTION, ...values.map((value) => ({ label: value, value }))];
}

function describeValues(values: string[]): string {
    return values.length === 0 ? 'all' : values.join(', ');
}

type FilterSelectProps = {
    label: string;
    options: Option[];
    value: string;
    onChange: (value: string | null) => void;
    lockedNote?: string;
};

function FilterSelect({ label, options, value, onChange, lockedNote }: FilterSelectProps) {
    return (
        <>
            <Text as="p" size="sm" weight="bold" marginBottom="xs">
                {label}
            </Text>
            <Select
                label={label}
                isFullWidth
                disabled={lockedNote !== undefined}
                options={options}
                value={value}
                onChange={(option: Option) => onChange(option.value || null)}
            />
            {lockedNote && (
                <Text as="p" size="xs" variant="secondary" marginTop="xxs">
                    {lockedNote}
                </Text>
            )}
        </>
    );
}

function App() {
    const {
        isEmbedded,
        isPending,
        filters,
        vendorFromDashboard,
        deviceTypeFromDashboard,
        setVendor,
        setDeviceType,
    } = useDeviceFilters();
    const chartTheme = useChartTheme();
    const [location, setLocation] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [selectedDevice, setSelectedDevice] = useState<DeviceSummary | null>(null);
    const [selectedVendor, setSelectedVendor] = useState<string | null>(null);

    const devicesQuery = useQuery({
        queryKey: ['devices', filters.vendors, filters.deviceTypes],
        queryFn: () => getNetworkDevices(filters),
        enabled: !isPending,
    });

    const optionsQuery = useQuery({
        queryKey: ['filterOptions'],
        queryFn: () => getFilterOptions(),
        enabled: !isPending && !(vendorFromDashboard && deviceTypeFromDashboard),
        staleTime: 5 * 60 * 1000,
    });

    const loadedDevices = useMemo(() => devicesQuery.data?.devices ?? [], [devicesQuery.data]);

    // Location and search filter the loaded devices in the browser, so the
    // pie charts and the table always show the same devices. Vendor and type
    // are applied by the backend.
    const devices = useMemo(() => {
        const term = search.trim().toLowerCase();
        return loadedDevices.filter(
            (device) =>
                (location === null || device.location === location) &&
                (term === '' ||
                    [device.name, device.ipAddress, device.vendor, device.deviceType, device.location, device.model]
                        .some((field) => field.toLowerCase().includes(term))),
        );
    }, [loadedDevices, location, search]);

    // Slices are ranked on everything the backend returned, so a search or
    // location filter shrinks slices without repainting them.
    const pies = useMemo(
        () => [
            {
                title: 'Vendor',
                slices: buildSlices(
                    devices.map((device) => device.vendor),
                    loadedDevices.map((device) => device.vendor),
                    chartTheme,
                    'Unknown',
                ),
            },
            {
                title: 'Device type',
                slices: buildSlices(
                    devices.map((device) => device.deviceType),
                    loadedDevices.map((device) => device.deviceType),
                    chartTheme,
                    'Unknown',
                ),
            },
            {
                title: 'Location',
                slices: buildSlices(
                    devices.map((device) => device.location),
                    loadedDevices.map((device) => device.location),
                    chartTheme,
                    'No location',
                ),
            },
        ],
        [devices, loadedDevices, chartTheme],
    );

    const interfacesDown = devices.reduce((sum, device) => sum + device.interfaces.down, 0);
    const interfacesTotal = devices.reduce(
        (sum, device) =>
            sum + device.interfaces.up + device.interfaces.down + device.interfaces.warning + device.interfaces.off,
        0,
    );

    const locations = useMemo(
        () => [...new Set(loadedDevices.map((device) => device.location).filter(Boolean))].sort(),
        [loadedDevices],
    );

    const columns = useMemo<TableColumn<DeviceSummary>[]>(
        () => [
            {
                Header: 'Device',
                id: 'name',
                accessor: (device) => device.name,
                Cell: ({ row }: CellProps<DeviceSummary, unknown>) => (
                    <Button
                        isBorderless
                        isTitleCased={false}
                        label={row.original.name}
                        onClick={() => {
                            setSelectedVendor(null);
                            setSelectedDevice(row.original);
                        }}
                    />
                ),
            },
            {
                Header: 'Status',
                id: 'status',
                accessor: (device) => device.status,
                Cell: ({ row }: CellProps<DeviceSummary, unknown>) => (
                    <StatusPill level={deviceStatusLevel(row.original.status)}>
                        {row.original.status}
                    </StatusPill>
                ),
            },
            {
                Header: 'Vendor',
                id: 'vendor',
                accessor: (device) => device.vendor,
                Cell: ({ row }: CellProps<DeviceSummary, unknown>) =>
                    row.original.vendor ? (
                        <Button
                            isBorderless
                            isTitleCased={false}
                            label={row.original.vendor}
                            onClick={() => {
                                setSelectedDevice(null);
                                setSelectedVendor(row.original.vendor);
                            }}
                        />
                    ) : null,
            },
            { Header: 'Type', accessor: 'deviceType' },
            { Header: 'IP address', accessor: 'ipAddress' },
            { Header: 'Location', accessor: 'location' },
            { Header: 'Model', accessor: 'model' },
            {
                Header: 'Up',
                id: 'up',
                accessor: (device) => device.interfaces.up,
            },
            {
                Header: 'Down',
                id: 'down',
                accessor: (device) => device.interfaces.down,
                Cell: ({ row }: CellProps<DeviceSummary, unknown>) =>
                    row.original.interfaces.down > 0 ? (
                        <StatusPill level="danger" count={row.original.interfaces.down} />
                    ) : (
                        0
                    ),
            },
            {
                Header: 'Warning',
                id: 'warning',
                accessor: (device) => device.interfaces.warning,
                Cell: ({ row }: CellProps<DeviceSummary, unknown>) =>
                    row.original.interfaces.warning > 0 ? (
                        <StatusPill level="warning" count={row.original.interfaces.warning} />
                    ) : (
                        0
                    ),
            },
        ],
        [],
    );

    const isLoading = isPending || devicesQuery.isLoading;
    const total = devicesQuery.data?.totalMatching ?? 0;
    const isTruncated = !isLoading && total > loadedDevices.length;

    return (
        <Spacing as="main" padding={isEmbedded ? 'md' : 'lg'}>
            <Grid columns={1} gap="lg" isFullWidth>
                {!isEmbedded && (
                    <GridItem>
                        <Text as="h1" size="xl" weight="bold">
                            Network Devices
                        </Text>
                    </GridItem>
                )}
                <GridItem>
                    <Text as="p" size="md" weight="bold" marginBottom="md">
                        {isLoading
                            ? 'Loading network devices…'
                            : `${devices.length} ${devices.length === 1 ? 'device' : 'devices'}. ${interfacesDown} of ${interfacesTotal} interfaces down.`}
                    </Text>
                    {!isLoading && (
                        <Grid columns={3} gap="lg">
                            {pies.map((pie) => (
                                <GridItem key={pie.title}>
                                    <PieChart title={pie.title} slices={pie.slices} />
                                </GridItem>
                            ))}
                        </Grid>
                    )}
                    {isTruncated && (
                        <Text as="p" size="sm" variant="secondary" marginTop="xs">
                            {`${total} devices match. Showing the first ${loadedDevices.length}.`}
                        </Text>
                    )}
                </GridItem>
                <GridItem>
                    <Grid columns={3} gap="md">
                        <GridItem>
                            <FilterSelect
                                label="Vendor"
                                options={
                                    vendorFromDashboard
                                        ? [{ label: describeValues(filters.vendors), value: '' }]
                                        : toOptions(optionsQuery.data?.vendors ?? [])
                                }
                                value={vendorFromDashboard ? '' : (filters.vendors[0] ?? '')}
                                onChange={setVendor}
                                lockedNote={vendorFromDashboard ? 'Set by the dashboard' : undefined}
                            />
                        </GridItem>
                        <GridItem>
                            <FilterSelect
                                label="Device type"
                                options={
                                    deviceTypeFromDashboard
                                        ? [{ label: describeValues(filters.deviceTypes), value: '' }]
                                        : toOptions(optionsQuery.data?.deviceTypes ?? [])
                                }
                                value={deviceTypeFromDashboard ? '' : (filters.deviceTypes[0] ?? '')}
                                onChange={setDeviceType}
                                lockedNote={deviceTypeFromDashboard ? 'Set by the dashboard' : undefined}
                            />
                        </GridItem>
                        <GridItem>
                            <FilterSelect
                                label="Location"
                                options={toOptions(locations)}
                                value={location ?? ''}
                                onChange={setLocation}
                            />
                        </GridItem>
                    </Grid>
                </GridItem>
                <GridItem>
                    <Table
                        data={devices}
                        columns={columns}
                        isLoading={isLoading}
                        globalFilter={{
                            isEnabled: true,
                            isManual: true,
                            value: search,
                            onChange: setSearch,
                            placeholder: 'Search devices, IPs, models',
                        }}
                        summary
                        menu
                        hiddenColumns={{ isEnabled: true, initialValue: [] }}
                        pagination={{ pageSize: 25, hasPageSizeSelector: true }}
                        emptyState={{
                            title: 'No devices found',
                            subtitle: 'No network devices match these filters.',
                        }}
                        errorState={{
                            isShown: devicesQuery.isError,
                            title: 'Unable to load devices',
                            subtitle:
                                'Check the dev server terminal. A 401 or 403 usually means the application key lacks Actions API Access.',
                        }}
                    />
                </GridItem>
            </Grid>
            <InterfacesPanel device={selectedDevice} onClose={() => setSelectedDevice(null)} />
            <VendorPanel vendor={selectedVendor} onClose={() => setSelectedVendor(null)} />
        </Spacing>
    );
}

export default App;

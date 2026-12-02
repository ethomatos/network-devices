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
import { getFilterOptions, getNetworkDevices, type DeviceSummary } from './networkDevices.backend';
import { deviceStatusLevel } from './status';
import { useDeviceFilters } from './useDeviceFilters';

type Option = { label: string; value: string };

const ALL_OPTION: Option = { label: 'All', value: '' };

function toOptions(values: string[]): Option[] {
    return [ALL_OPTION, ...values.map((value) => ({ label: value, value }))];
}

function describeFilter(values: string[]): string {
    return values.length === 0 ? 'all' : values.join(', ');
}

function App() {
    const { source, filters, setVendor, setDeviceType } = useDeviceFilters();
    const [selectedDevice, setSelectedDevice] = useState<DeviceSummary | null>(null);

    const devicesQuery = useQuery({
        queryKey: ['devices', filters.vendors, filters.deviceTypes],
        queryFn: () => getNetworkDevices(filters),
        enabled: source !== 'pending',
    });

    const optionsQuery = useQuery({
        queryKey: ['filterOptions'],
        queryFn: () => getFilterOptions(),
        enabled: source === 'local',
        staleTime: 5 * 60 * 1000,
    });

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
                        onClick={() => setSelectedDevice(row.original)}
                    />
                ),
            },
            { Header: 'Vendor', accessor: 'vendor' },
            { Header: 'Type', accessor: 'deviceType' },
            { Header: 'IP address', accessor: 'ipAddress' },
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

    const devices = useMemo(() => devicesQuery.data?.devices ?? [], [devicesQuery.data]);

    const totals = useMemo(
        () =>
            devices.reduce(
                (sum, device) => ({
                    up: sum.up + device.interfaces.up,
                    down: sum.down + device.interfaces.down,
                    warning: sum.warning + device.interfaces.warning,
                }),
                { up: 0, down: 0, warning: 0 },
            ),
        [devices],
    );

    let summaryText: string;
    if (source === 'pending' || devicesQuery.isLoading) {
        summaryText = 'Loading network devices…';
    } else if (devicesQuery.isError) {
        summaryText = 'Device count unavailable.';
    } else {
        const total = devicesQuery.data?.totalMatching ?? devices.length;
        const shown = total > devices.length ? `, showing the first ${devices.length}` : '';
        summaryText = `${total} ${total === 1 ? 'device' : 'devices'}${shown}. Interfaces: ${totals.up} up, ${totals.down} down, ${totals.warning} warning.`;
    }

    const vendorValue = filters.vendors[0] ?? '';
    const deviceTypeValue = filters.deviceTypes[0] ?? '';

    return (
        <Spacing as="main" padding="lg">
            <Grid columns={1} gap="lg" isFullWidth>
                <GridItem>
                    <Text as="h1" size="xl" weight="bold" marginBottom="sm">
                        Network Devices
                    </Text>
                    <Text as="p" size="md" variant="secondary" marginBottom="sm">
                        {source === 'dashboard'
                            ? `Filtered by the dashboard. Vendor: ${describeFilter(filters.vendors)}. Type: ${describeFilter(filters.deviceTypes)}.`
                            : 'Not embedded in a dashboard, so use the filters below.'}
                    </Text>
                    <Text as="p" size="lg" weight="bold">
                        {summaryText}
                    </Text>
                </GridItem>
                {source === 'local' && (
                    <GridItem>
                        <Grid columns={2} gap="md">
                            <GridItem>
                                <Text as="p" size="sm" weight="bold" marginBottom="xs">
                                    Vendor
                                </Text>
                                <Select
                                    label="Vendor"
                                    isFullWidth
                                    options={toOptions(optionsQuery.data?.vendors ?? [])}
                                    value={vendorValue}
                                    onChange={(option: Option) => setVendor(option.value || null)}
                                />
                            </GridItem>
                            <GridItem>
                                <Text as="p" size="sm" weight="bold" marginBottom="xs">
                                    Device type
                                </Text>
                                <Select
                                    label="Device type"
                                    isFullWidth
                                    options={toOptions(optionsQuery.data?.deviceTypes ?? [])}
                                    value={deviceTypeValue}
                                    onChange={(option: Option) => setDeviceType(option.value || null)}
                                />
                            </GridItem>
                        </Grid>
                    </GridItem>
                )}
                <GridItem>
                    <Table
                        data={devices}
                        columns={columns}
                        isLoading={source === 'pending' || devicesQuery.isLoading}
                        emptyState={{
                            title: 'No devices found',
                            subtitle: 'No network devices match this vendor and type.',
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
        </Spacing>
    );
}

export default App;

import { useState } from 'react';
import { useDatadogAppInput } from '@datadog/apps-frontend/inputs/react';
import { datadogDashboard } from '@datadog/apps-frontend/inputs/schema';

import type { DeviceFilters } from './networkDevices.backend';

type TemplateVariable = {
    name: string;
    value: string;
    values?: string[];
    prefix?: string;
};

// A dashboard template variable matches when its tag prefix is the NDM tag,
// or when it is simply named after the filter.
const VENDOR_KEYS = ['device_vendor', 'vendor'];
const DEVICE_TYPE_KEYS = ['device_type', 'type'];

function findValues(variables: readonly TemplateVariable[], keys: string[]): string[] {
    const variable =
        variables.find((item) => item.prefix !== undefined && keys.includes(item.prefix)) ??
        variables.find((item) => keys.includes(item.name.toLowerCase()));
    if (!variable) {
        return [];
    }
    const values = variable.values && variable.values.length > 0 ? variable.values : [variable.value];
    // "*" means "all" on a dashboard, which is the same as no filter.
    return values.filter((value) => value !== '' && value !== '*');
}

export type DeviceFilterState = {
    // "dashboard" when the embedding dashboard controls the filters.
    source: 'dashboard' | 'local' | 'pending';
    filters: DeviceFilters;
    setVendor: (vendor: string | null) => void;
    setDeviceType: (deviceType: string | null) => void;
};

export function useDeviceFilters(): DeviceFilterState {
    const dashboard = useDatadogAppInput(datadogDashboard);
    const [localVendor, setVendor] = useState<string | null>(null);
    const [localDeviceType, setDeviceType] = useState<string | null>(null);

    if (dashboard.status === 'ready') {
        const variables = dashboard.fields.dashboard.templateVariables;
        return {
            source: 'dashboard',
            filters: {
                vendors: findValues(variables, VENDOR_KEYS),
                deviceTypes: findValues(variables, DEVICE_TYPE_KEYS),
            },
            setVendor,
            setDeviceType,
        };
    }

    return {
        source: dashboard.status === 'pending' ? 'pending' : 'local',
        filters: {
            vendors: localVendor ? [localVendor] : [],
            deviceTypes: localDeviceType ? [localDeviceType] : [],
        },
        setVendor,
        setDeviceType,
    };
}

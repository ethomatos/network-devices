import type { DeviceSummary, InterfaceSummary } from './networkDevices.backend';

type Level = 'default' | 'success' | 'warning' | 'danger';

export type HealthFilter = 'healthy' | 'attention';

// A device is healthy when it reports ok and none of its interfaces are down
// or in warning. Everything else needs attention.
export function isHealthy(device: DeviceSummary): boolean {
    return device.status === 'ok' && device.interfaces.down === 0 && device.interfaces.warning === 0;
}

export function interfaceStatusLevel(status: InterfaceSummary['status']): Level {
    switch (status) {
        case 'up':
            return 'success';
        case 'warning':
            return 'warning';
        case 'down':
            return 'danger';
        default:
            return 'default';
    }
}

export function deviceStatusLevel(status: string): Level {
    if (status === 'ok') {
        return 'success';
    }
    if (status === 'unreachable') {
        return 'danger';
    }
    return 'default';
}

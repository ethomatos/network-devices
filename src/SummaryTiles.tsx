import { Grid } from '@datadog/druids/layout/Grid';
import { GridItem } from '@datadog/druids/layout/GridItem';
import { CalloutValue } from '@datadog/druids/measures/CalloutValue';

import type { DeviceSummary } from './networkDevices.backend';
import { isHealthy } from './status';

type SummaryTilesProps = {
    devices: DeviceSummary[];
    isLoading: boolean;
};

export function SummaryTiles({ devices, isLoading }: SummaryTilesProps) {
    const healthy = devices.filter(isHealthy).length;
    const attention = devices.length - healthy;
    const interfacesDown = devices.reduce((sum, device) => sum + device.interfaces.down, 0);
    const interfacesTotal = devices.reduce(
        (sum, device) =>
            sum + device.interfaces.up + device.interfaces.down + device.interfaces.warning + device.interfaces.off,
        0,
    );

    return (
        <Grid columns={4} gap="md">
            <GridItem>
                <CalloutValue label="Devices" value={devices.length} size="lg" isLoading={isLoading} />
            </GridItem>
            <GridItem>
                <CalloutValue
                    label="Healthy"
                    value={healthy}
                    level={healthy > 0 ? 'success' : 'default'}
                    size="lg"
                    isLoading={isLoading}
                />
            </GridItem>
            <GridItem>
                <CalloutValue
                    label="Needs attention"
                    value={attention}
                    level={attention > 0 ? 'danger' : 'success'}
                    size="lg"
                    isLoading={isLoading}
                />
            </GridItem>
            <GridItem>
                <CalloutValue
                    label="Interfaces down"
                    value={interfacesDown}
                    additionalText={`of ${interfacesTotal}`}
                    level={interfacesDown > 0 ? 'danger' : 'success'}
                    size="lg"
                    isLoading={isLoading}
                />
            </GridItem>
        </Grid>
    );
}

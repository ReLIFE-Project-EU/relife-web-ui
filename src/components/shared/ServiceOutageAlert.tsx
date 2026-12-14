import { Alert, Button } from "@mantine/core";
import { IconCloudX } from "@tabler/icons-react";
import {
  SERVICE_HEALTH_REFRESH_MS,
  useServiceHealth,
  type ServiceName,
} from "../../hooks/useServiceHealth";

interface ServiceOutageAlertProps {
  /** Services the surrounding tool calls. */
  needs: ServiceName[];
}

/** Warns before a run when a service the tool depends on is down. */
export function ServiceOutageAlert({ needs }: ServiceOutageAlertProps) {
  const health = useServiceHealth(SERVICE_HEALTH_REFRESH_MS);

  if (!health.hasChecked || needs.every((service) => health[service])) {
    return null;
  }

  return (
    <Alert
      color="yellow"
      icon={<IconCloudX size={16} />}
      title="Some calculations are not available right now"
    >
      <Button
        size="xs"
        variant="light"
        color="yellow"
        onClick={health.refresh}
        loading={health.isLoading}
      >
        Check again
      </Button>
    </Alert>
  );
}

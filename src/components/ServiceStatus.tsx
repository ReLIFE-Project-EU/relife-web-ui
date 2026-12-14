import {
  ActionIcon,
  Button,
  Group,
  Loader,
  Popover,
  Stack,
  Text,
} from "@mantine/core";
import {
  IconCircleCheck,
  IconCircleX,
  IconCloudCheck,
  IconCloudX,
  IconRefresh,
} from "@tabler/icons-react";
import { useServiceHealth } from "../hooks/useServiceHealth";

interface ServiceStatusProps {
  autoRefresh?: number;
}

export const ServiceStatus = ({ autoRefresh }: ServiceStatusProps) => {
  const { financial, technical, forecasting, isLoading, hasChecked, refresh } =
    useServiceHealth(autoRefresh);

  const services = [
    { name: "Financial", status: financial },
    { name: "Technical", status: technical },
    { name: "Forecasting", status: forecasting },
  ];
  const downCount = services.filter(({ status }) => !status).length;
  const color =
    downCount === 0
      ? "green"
      : downCount === services.length
        ? "red"
        : "yellow";
  const summary =
    downCount === 0
      ? "All services are running"
      : `${downCount} of ${services.length} services are not responding`;

  return (
    <Popover position="bottom-end" withArrow shadow="md">
      <Popover.Target>
        <ActionIcon
          color={color}
          size="lg"
          variant="white"
          radius="xl"
          aria-label={hasChecked ? summary : "Checking services"}
        >
          {hasChecked ? (
            downCount === 0 ? (
              <IconCloudCheck size={20} />
            ) : (
              <IconCloudX size={20} />
            )
          ) : (
            <Loader size={20} />
          )}
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <Text size="sm" fw={600}>
            {hasChecked ? summary : "Checking services"}
          </Text>
          {hasChecked &&
            services.map(({ name, status }) => (
              <Group key={name} gap={6} wrap="nowrap">
                {status ? (
                  <IconCircleCheck
                    size={14}
                    color="var(--mantine-color-green-6)"
                  />
                ) : (
                  <IconCircleX size={14} color="var(--mantine-color-red-6)" />
                )}
                <Text size="xs">{name}</Text>
                {!status && (
                  <Text size="xs" c="dimmed">
                    Not responding
                  </Text>
                )}
              </Group>
            ))}
          <Button
            size="xs"
            variant="default"
            leftSection={<IconRefresh size={14} />}
            onClick={refresh}
            loading={isLoading}
          >
            Check again
          </Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};

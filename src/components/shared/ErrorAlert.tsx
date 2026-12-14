/**
 * ErrorAlert Component
 * Displays an alert when an error or notice message is present.
 *
 * Defaults to a red "error" rendering. Callers can pass a `color` prop to
 * reuse the same component for warning ("yellow") or info banners — used by
 * the HRA Results step for low-confidence and unusable estimation diagnostics.
 */

import { Alert, Button, Code, Collapse, Group, Stack } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconAlertCircle } from "@tabler/icons-react";
import type { ReactNode } from "react";

interface ErrorAlertProps {
  /** Message or content to display. */
  error?: ReactNode | string | null;
  /** Title for the alert */
  title?: string;
  /** Mantine color (defaults to "red"). */
  color?: string;
  /** Raw failure text from a service call, shown behind a "Details" toggle. */
  details?: string | null;
  /** Adds a "Try again" button. */
  onRetry?: () => void;
}

export function ErrorAlert({
  error,
  title = "Error",
  color = "red",
  details,
  onRetry,
}: ErrorAlertProps) {
  const [detailsOpened, { toggle }] = useDisclosure(false);

  if (!error && !details) {
    return null;
  }

  return (
    <Alert color={color} title={title} icon={<IconAlertCircle size={16} />}>
      <Stack gap="xs">
        {error}
        {(onRetry || details) && (
          <Group gap="xs">
            {onRetry && (
              <Button size="xs" variant="light" color={color} onClick={onRetry}>
                Try again
              </Button>
            )}
            {details && (
              <Button
                size="xs"
                variant="subtle"
                color="gray"
                onClick={toggle}
                aria-expanded={detailsOpened}
              >
                Details
              </Button>
            )}
          </Group>
        )}
        {details && (
          <Collapse in={detailsOpened}>
            <Code block>{details}</Code>
          </Collapse>
        )}
      </Stack>
    </Alert>
  );
}

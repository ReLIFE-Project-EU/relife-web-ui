import { ActionIcon, Group, Text } from "@mantine/core";
import { IconInfoCircle, IconX } from "@tabler/icons-react";

const FALLBACK_SHA = "unknown";
const FALLBACK_DATE = "unknown";
const FALLBACK_VERSION = "0.0.0";

function formatCommitDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return FALLBACK_DATE;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

interface DevelopmentVersionNoticeProps {
  onClose: () => void;
}

export const DevelopmentVersionNotice = ({
  onClose,
}: DevelopmentVersionNoticeProps) => {
  const versionInfo = {
    version: __APP_VERSION__ || FALLBACK_VERSION,
    sha: __APP_COMMIT_SHA__?.slice(0, 12) || FALLBACK_SHA,
    date: formatCommitDate(__APP_COMMIT_DATE__),
  };

  return (
    <Group
      h={32}
      px={{ base: "xs", sm: "md" }}
      gap="xs"
      justify="space-between"
      wrap="nowrap"
      bg="yellow.1"
      c="dark.8"
    >
      <Group gap="xs" wrap="nowrap" miw={0}>
        <IconInfoCircle size={14} style={{ flexShrink: 0 }} />
        <Text size="xs" truncate>
          The ReLIFE Platform is currently in early development.
          <Text span inherit visibleFrom="sm">
            {" "}
            Version {versionInfo.version} • {versionInfo.sha}
            <Text span inherit visibleFrom="md">
              {" "}
              • Commit date {versionInfo.date}
            </Text>
          </Text>
        </Text>
      </Group>
      <ActionIcon
        variant="subtle"
        color="dark"
        size="sm"
        aria-label="Close development notice"
        onClick={onClose}
      >
        <IconX size={14} />
      </ActionIcon>
    </Group>
  );
};

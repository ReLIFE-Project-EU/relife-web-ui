import { ActionIcon, Box, Group, Image, Text } from "@mantine/core";
import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconWorld,
} from "@tabler/icons-react";
import { RELIFE_PROJECT_URL } from "../config";

const lifeLogo = "/life-logo.png";

/** Offsets the padding of AppShell.Main so the footer spans its width. */
const MAIN_PADDING_OFFSET = "calc(var(--mantine-spacing-md) * -1)";

export const LayoutFooter = () => {
  return (
    <Box
      component="footer"
      mt="xl"
      mx={MAIN_PADDING_OFFSET}
      mb={MAIN_PADDING_OFFSET}
      style={{
        borderTop: "1px solid var(--mantine-color-gray-3)",
        backgroundColor:
          "light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))",
      }}
    >
      <Box py="sm" px="sm">
        <Group justify="space-between" align="center" wrap="nowrap">
          <Group gap="md" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
            <Image
              src={lifeLogo}
              alt="LIFE Programme"
              w={40}
              h={40}
              fit="contain"
              style={{ flexShrink: 0 }}
            />
            <Text size="xs" visibleFrom="sm" c="dimmed" lh={1.4}>
              Co-Funded by the European Union.{" "}
              <Text span visibleFrom="md" inherit>
                Views and opinions expressed are however those of the author(s)
                only and do not necessarily reflect those of the European Union
                or CINEA. Neither the European Union nor CINEA can be held
                responsible for them.
              </Text>
            </Text>
          </Group>

          <Group gap="sm" wrap="nowrap" style={{ flexShrink: 0 }}>
            <ActionIcon
              size="md"
              color="gray"
              variant="subtle"
              component="a"
              href={RELIFE_PROJECT_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Main Website"
            >
              <IconWorld size={20} stroke={1.5} />
            </ActionIcon>
            <ActionIcon
              size="md"
              color="gray"
              variant="subtle"
              component="a"
              href="https://github.com/ReLIFE-Project-EU"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
            >
              <IconBrandGithub size={20} stroke={1.5} />
            </ActionIcon>
            <ActionIcon
              size="md"
              color="gray"
              variant="subtle"
              component="a"
              href="https://www.linkedin.com/company/project-relife/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
            >
              <IconBrandLinkedin size={20} stroke={1.5} />
            </ActionIcon>
          </Group>
        </Group>
      </Box>
    </Box>
  );
};

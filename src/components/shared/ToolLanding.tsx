import {
  Box,
  Button,
  Container,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { IconArrowRight, type TablerIcon } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import type { RELIFE_TOOLS } from "../../constants/tools";

interface ToolLandingProps {
  tool: (typeof RELIFE_TOOLS)[number];
  action: string;
  steps: { icon: TablerIcon; title: string; description: string }[];
}

export function ToolLanding({ tool, action, steps }: ToolLandingProps) {
  return (
    <Container size="lg" py="xl" c="gray.9">
      <Stack gap={40}>
        <Box>
          <Text
            size="sm"
            fw={500}
            c="dimmed"
            pl="xs"
            mb="sm"
            style={{
              borderInlineStart: `3px solid var(--mantine-color-${tool.color}-8)`,
            }}
          >
            {tool.audience}
          </Text>
          <Title
            order={1}
            fz={{ base: 28, sm: 34 }}
            lh={1.18}
            mb="sm"
            style={{ letterSpacing: "-0.02em", textWrap: "balance" }}
          >
            {tool.title}
          </Title>
          <Text c="dimmed" size="lg" maw={700} mb="lg">
            {tool.description}
          </Text>
          <Button
            component={Link}
            to={`${tool.link}/tool`}
            size="md"
            radius="sm"
            color={tool.color}
            c="black"
            rightSection={<IconArrowRight size={18} />}
          >
            {action}
          </Button>
        </Box>

        <Box>
          <Title order={2} mb="lg">
            How it works
          </Title>
          <SimpleGrid
            cols={{ base: 1, sm: 2 }}
            spacing="xl"
            verticalSpacing={{ base: 0, sm: "sm" }}
          >
            {steps.map((step, index) => (
              <Box
                key={step.title}
                py="md"
                style={{ borderTop: "1px solid var(--mantine-color-gray-3)" }}
              >
                <Group gap="xs" mb={6} wrap="nowrap">
                  <step.icon
                    size={21}
                    stroke={1.6}
                    color={`var(--mantine-color-${tool.color}-8)`}
                    style={{ flexShrink: 0 }}
                  />
                  <Title order={3} size="h4">
                    {index + 1}. {step.title}
                  </Title>
                </Group>
                <Text c="dimmed">{step.description}</Text>
              </Box>
            ))}
          </SimpleGrid>
        </Box>
      </Stack>
    </Container>
  );
}

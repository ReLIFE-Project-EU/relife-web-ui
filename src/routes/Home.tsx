import {
  Anchor,
  Box,
  Card,
  Container,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "react-router-dom";
import { RELIFE_PROJECT_URL } from "../config";
import { RELIFE_TOOLS } from "../constants/tools";
import classes from "./Home.module.css";

export const Home = () => {
  return (
    <Container size="lg" pb="xl" c="gray.9">
      <SimpleGrid
        cols={{ base: 1, sm: 2 }}
        spacing={0}
        className={classes.hero}
      >
        <Stack
          align="flex-start"
          gap="sm"
          px={{ base: "lg", sm: 24, lg: 40 }}
          py={{ base: "lg", sm: 48 }}
        >
          <Box>
            <Text c="teal.9" fw={600} fz={15} mb={8}>
              ReLIFE Platform
            </Text>
            <Title
              order={1}
              fz={{ base: "clamp(1.5rem, 7.5vw, 1.875rem)", sm: 36, lg: 40 }}
              fw={700}
              lh={1.15}
              style={{ letterSpacing: "-0.02em", textWrap: "balance" }}
              maw="18ch"
            >
              Compare building renovation options
            </Title>
          </Box>
          <Anchor
            href={RELIFE_PROJECT_URL}
            target="_blank"
            rel="noopener noreferrer"
            c="gray.9"
            fz={15}
            fw={500}
            py={4}
            underline="always"
          >
            About ReLIFE
          </Anchor>
        </Stack>
        <Box className={classes.photo} />
      </SimpleGrid>

      <SimpleGrid
        cols={{ base: 1, md: 3 }}
        mt={{ base: "md", sm: 24 }}
        spacing={{ base: "md", sm: "lg" }}
      >
        {RELIFE_TOOLS.map((tool) => (
          <Card
            key={tool.link}
            component={Link}
            to={tool.link}
            aria-label={tool.title}
            p={{ base: "md", sm: 24 }}
            withBorder
            className={classes.tool}
            style={{ "--tool-accent": `var(--mantine-color-${tool.color}-8)` }}
          >
            <Group gap="sm" wrap="nowrap">
              <tool.icon
                size={28}
                stroke={1.5}
                color="var(--tool-accent)"
                style={{ flexShrink: 0 }}
              />
              <Text c="dimmed" size="sm" fw={500}>
                {tool.audience}
              </Text>
            </Group>
            <Title
              order={2}
              fz={{ base: 20, sm: 21 }}
              mt={{ base: "sm", sm: 24 }}
              mb={8}
              lh={1.22}
            >
              {tool.title}
            </Title>
            <Text
              c="dimmed"
              fz={{ base: 15, sm: 16 }}
              mb={{ base: "md", sm: 28 }}
            >
              {tool.description}
            </Text>
            <Text mt="auto" fw={600} fz={15} className={classes.action}>
              View tool
            </Text>
          </Card>
        ))}
      </SimpleGrid>
    </Container>
  );
};

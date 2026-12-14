import { Button, Container, Stack, Text, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import { Link } from "react-router-dom";

export const NotFound = () => {
  return (
    <Container size="xs" py="xl">
      <Stack align="center" gap="md">
        <Title order={1} ta="center">
          Page not found
        </Title>
        <Text c="dimmed" ta="center">
          This address does not match any page.
        </Text>
        <Button
          component={Link}
          to="/"
          variant="default"
          leftSection={<IconArrowLeft size={16} />}
        >
          Back to the tools
        </Button>
      </Stack>
    </Container>
  );
};

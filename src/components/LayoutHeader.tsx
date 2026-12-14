import {
  ActionIcon,
  AppShell,
  Avatar,
  Badge,
  Burger,
  Button,
  Group,
  Image,
  Loader,
  Menu,
  Text,
} from "@mantine/core";
import { IconFolder, IconLogin, IconLogout } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { getKeycloakLogoutUrl, signInWithKeycloak, supabase } from "../auth";
import { useSupabaseSession, useWhoami } from "../hooks/useAuth";
import { SERVICE_HEALTH_REFRESH_MS } from "../hooks/useServiceHealth";
import { useGlobalLoadingState } from "../contexts/global-loading";
import { DevelopmentVersionNotice } from "./DevelopmentVersionNotice";
import { ServiceStatus } from "./ServiceStatus";

interface LayoutHeaderProps {
  opened: boolean;
  onToggle: () => void;
  showNotice: boolean;
  onCloseNotice: () => void;
}

export const LayoutHeader = ({
  opened,
  onToggle,
  showNotice,
  onCloseNotice,
}: LayoutHeaderProps) => {
  const { session, loading: sessionLoading } = useSupabaseSession();
  const { fullName, loading: profileLoading } = useWhoami(session);
  const { isLoading } = useGlobalLoadingState();

  const handleLogin = async () => {
    try {
      const { error } = await signInWithKeycloak({ supabase });
      if (error) {
        console.error("Failed to sign in with Keycloak:", error);
        // TODO: Show user-friendly error notification (e.g., using Mantine notifications)
      }
    } catch (error) {
      console.error("Failed to sign in with Keycloak:", error);
      // TODO: Show user-friendly error notification (e.g., using Mantine notifications)
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    const logoutUrl = getKeycloakLogoutUrl();
    if (logoutUrl) {
      window.location.assign(logoutUrl);
    }
  };

  return (
    <AppShell.Header withBorder={false}>
      {showNotice && <DevelopmentVersionNotice onClose={onCloseNotice} />}
      <Group h={60} px="md" justify="space-between" bg="relife.7" c="white">
        <Group gap="md">
          <Burger
            opened={opened}
            onClick={onToggle}
            hiddenFrom="lg"
            size="sm"
            color="white"
            aria-label="Toggle navigation"
          />
          <Image src="/relife.png" alt="ReLIFE Logo" h={32} w="auto" />
          <Text size="lg" fw={700} visibleFrom="sm">
            ReLIFE Platform
          </Text>
        </Group>

        <Group gap="sm">
          <Badge
            variant="light"
            color="relife"
            visibleFrom="sm"
            ff="monospace"
            styles={{
              label: {
                textTransform: "none",
                color: "var(--mantine-color-relife-1)",
              },
            }}
          >
            {`v${__APP_VERSION__ || "0.0.0"}`}
          </Badge>
          <ServiceStatus autoRefresh={SERVICE_HEALTH_REFRESH_MS} />

          {!sessionLoading && (
            <>
              {session ? (
                <Menu shadow="md" width={200}>
                  <Menu.Target>
                    <Button
                      disabled={isLoading}
                      variant="subtle"
                      color="gray.0"
                      leftSection={
                        <Avatar radius="xl" size="sm" color="relife.5" />
                      }
                    >
                      {profileLoading ? (
                        <Loader size="xs" color="white" />
                      ) : (
                        <Text
                          span
                          truncate
                          maw={{ base: 50, sm: 150, md: 200 }}
                        >
                          {fullName || session.user.email}
                        </Text>
                      )}
                    </Button>
                  </Menu.Target>

                  <Menu.Dropdown>
                    <Menu.Item
                      disabled={isLoading}
                      leftSection={<IconFolder size={14} />}
                      component={Link}
                      to="/my-portfolios"
                    >
                      My Portfolios
                    </Menu.Item>
                    <Menu.Divider />
                    <Menu.Item
                      disabled={isLoading}
                      color="red"
                      leftSection={<IconLogout size={14} />}
                      onClick={handleLogout}
                    >
                      Sign out
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              ) : (
                <>
                  <Button
                    disabled={isLoading}
                    variant="white"
                    size="sm"
                    onClick={handleLogin}
                    leftSection={<IconLogin size={20} stroke={1.5} />}
                    visibleFrom="sm"
                  >
                    Sign in
                  </Button>
                  <ActionIcon
                    disabled={isLoading}
                    variant="white"
                    size="lg"
                    onClick={handleLogin}
                    hiddenFrom="sm"
                    aria-label="Sign in"
                  >
                    <IconLogin size={20} stroke={1.5} />
                  </ActionIcon>
                </>
              )}
            </>
          )}
        </Group>
      </Group>
    </AppShell.Header>
  );
};

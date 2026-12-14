import { AppShell, Box } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useState, type ReactNode } from "react";
import { LayoutFooter } from "./LayoutFooter";
import { LayoutHeader } from "./LayoutHeader";
import { LayoutNavbar } from "./LayoutNavbar";

interface LayoutProps {
  children: ReactNode;
}

const HEADER_NAV_HEIGHT = 60;
const NOTICE_HEIGHT = 32;

export const Layout = ({ children }: LayoutProps) => {
  const [opened, { toggle }] = useDisclosure();
  const [showNotice, setShowNotice] = useState(true);
  const computedHeaderHeight =
    HEADER_NAV_HEIGHT + (showNotice ? NOTICE_HEIGHT : 0);

  return (
    <AppShell
      padding="md"
      header={{ height: computedHeaderHeight }}
      navbar={{
        width: 280,
        breakpoint: "lg",
        collapsed: { mobile: !opened },
      }}
    >
      <LayoutHeader
        opened={opened}
        onToggle={toggle}
        showNotice={showNotice}
        onCloseNotice={() => setShowNotice(false)}
      />
      <LayoutNavbar />
      <AppShell.Main style={{ display: "flex", flexDirection: "column" }}>
        <Box pt="lg" style={{ flex: 1 }}>
          {children}
        </Box>
        <LayoutFooter />
      </AppShell.Main>
    </AppShell>
  );
};

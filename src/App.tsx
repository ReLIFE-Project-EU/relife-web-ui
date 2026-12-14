import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Calibration } from "./routes/Calibration";
import { Forecasting } from "./routes/Forecasting";
import { Home } from "./routes/Home";
import { HomeAssistantLanding } from "./routes/HomeAssistantLanding";
import { HomeAssistantTool } from "./routes/HomeAssistantTool";
import { Lineage } from "./routes/Lineage";
import { MyPortfolios } from "./routes/MyPortfolios";
import { NotFound } from "./routes/NotFound";
import { PortfolioAdvisorLanding } from "./routes/PortfolioAdvisorLanding";
import { PortfolioAdvisorTool } from "./routes/PortfolioAdvisorTool";
import { StrategyExplorerLanding } from "./routes/StrategyExplorerLanding";
import { StrategyExplorerTool } from "./routes/StrategyExplorerTool";

function App() {
  return (
    <Layout>
      <Routes>
        {/* Home - Tool Selector */}
        <Route path="/" element={<Home />} />
        <Route path="/calibration" element={<Calibration />} />

        {/* Group 1: Strategy Explorer (Policymakers, Researchers) */}
        <Route
          path="/strategy-explorer"
          element={<StrategyExplorerLanding />}
        />
        <Route
          path="/strategy-explorer/tool"
          element={<StrategyExplorerTool />}
        />

        {/* Group 2: Portfolio Advisor (Financial Institutions, ESCOs) */}
        <Route
          path="/portfolio-advisor"
          element={<PortfolioAdvisorLanding />}
        />
        <Route
          path="/portfolio-advisor/tool"
          element={<PortfolioAdvisorTool />}
        />

        {/* Group 3: Home Assistant (Homeowners) */}
        <Route path="/home-assistant" element={<HomeAssistantLanding />} />
        <Route path="/home-assistant/tool" element={<HomeAssistantTool />} />

        {/* Calculation lineage of a tool run (debug builds) */}
        <Route path="/lineage" element={<Lineage />} />

        <Route
          path="/forecasting"
          element={
            <ProtectedRoute>
              <Forecasting />
            </ProtectedRoute>
          }
        />

        {/* User Data Management */}
        <Route
          path="/my-portfolios"
          element={
            <ProtectedRoute>
              <MyPortfolios />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}

export default App;

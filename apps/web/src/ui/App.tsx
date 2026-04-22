import { Route, Routes, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PublicHeatmapPage } from "./pages/PublicHeatmapPage";
import { AdminPage } from "./pages/AdminPage";
import { PublicOverviewPage } from "./pages/PublicOverviewPage";
import { PublicReportsPage } from "./pages/PublicReportsPage";

export function App() {
  const { t, i18n } = useTranslation();

  return (
    <div className="container">
      <header className="header">
        <div className="brand">
          <div className="brandTitle">{t("app.title")}</div>
          <span className="badge">{t("app.beta")}</span>
        </div>
        <nav className="nav">
          <NavLink to="/" className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}>
            {t("nav.home")}
          </NavLink>
          <NavLink
            to="/public/overview"
            className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}
          >
            {t("nav.overview")}
          </NavLink>
          <NavLink
            to="/public/heatmap"
            className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}
          >
            {t("nav.heatmap")}
          </NavLink>
          <NavLink
            to="/public/reports"
            className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}
          >
            {t("nav.reports")}
          </NavLink>
          <NavLink
            to="/admin"
            className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}
          >
            {t("nav.admin")}
          </NavLink>
        </nav>
        <div className="headerRight">
          <button className="btn" onClick={() => i18n.changeLanguage("en")}>
            EN
          </button>
          <button className="btn" onClick={() => i18n.changeLanguage("ja")}>
            日本語
          </button>
        </div>
      </header>

      <main style={{ marginTop: 14 }}>
        <Routes>
          <Route
            path="/"
            element={
              <div className="grid2">
                <section className="card">
                  <h2 className="cardTitle">{t("home.title")}</h2>
                  <div className="muted">{t("home.welcome")}</div>
                  <div style={{ marginTop: 12 }} className="toolbar">
                    <NavLink className="btn btnPrimary" to="/public/overview">
                      {t("home.cta_overview")}
                    </NavLink>
                    <NavLink className="btn" to="/public/heatmap">
                      {t("home.cta_heatmap")}
                    </NavLink>
                    <NavLink className="btn" to="/admin">
                      {t("home.cta_admin")}
                    </NavLink>
                  </div>
                </section>
                <section className="card">
                  <h3 className="cardTitle">{t("home.quick")}</h3>
                  <div className="muted2">{t("home.quick_hint")}</div>
                  <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                    <div className="pill">{t("home.feature_heatmap")}</div>
                    <div className="pill">{t("home.feature_filters")}</div>
                    <div className="pill">{t("home.feature_audit")}</div>
                    <div className="pill">{t("home.feature_roles")}</div>
                  </div>
                </section>
              </div>
            }
          />
          <Route path="/public/overview" element={<PublicOverviewPage />} />
          <Route path="/public/heatmap" element={<PublicHeatmapPage />} />
          <Route path="/public/reports" element={<PublicReportsPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </main>
    </div>
  );
}

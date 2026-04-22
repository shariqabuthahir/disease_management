import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL, apiGet, apiPost } from "../../api/http";
import { useTranslation } from "react-i18next";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { OpenStreetMapProvider } from "leaflet-geosearch";
import { AdminDashboard } from "./admin/AdminDashboard";

type MeResponse = {
  user: { id: string; email: string; username: string } | null;
  permissions?: string[];
};

type Area = { id: string; nameEn: string; nameJa: string };
type City = { id: string; areaId: string; nameEn: string; nameJa: string };
type Location = {
  id: string;
  cityId: string;
  osmDisplayName: string;
  lat: number;
  lng: number;
  city?: { id: string; nameEn: string; nameJa: string; area: { id: string; nameEn: string; nameJa: string } };
};
type DiseaseType = { id: string; nameEn: string; nameJa: string; isActive: boolean };
type Report = {
  id: string;
  occurredAt: string;
  status: "PENDING_APPROVAL" | "PUBLISHED";
  subject: "HUMAN" | "ANIMAL" | "BOTH";
  humanAffectedCount: number;
  animalAffectedCount: number;
  remarks: string;
  diseaseType: DiseaseType;
  location: Location;
};

function FixLeafletIcon() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const DefaultIcon = (L as any).Icon.Default;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (DefaultIcon.prototype as any)._getIconUrl;
  DefaultIcon.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
  });
  return null;
}

function Recenter(props: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([props.lat, props.lng], Math.max(map.getZoom(), 13));
  }, [map, props.lat, props.lng]);
  return null;
}

export function AdminPage() {
  const { t } = useTranslation();
  const [me, setMe] = useState<MeResponse["user"] | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<
    | "home"
    | "areas"
    | "cities"
    | "locations"
    | "diseases"
    | "reports"
    | "settings"
    | "dashboard"
    | "users"
    | "roles"
  >("home");

  const [areas, setAreas] = useState<Area[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [diseaseTypes, setDiseaseTypes] = useState<DiseaseType[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<Array<{ id: string; email: string; username: string; isActive: boolean }>>([]);
  const [roles, setRoles] = useState<Array<{ id: string; name: string; permissions: string[] }>>([]);
  const [permissionKeys, setPermissionKeys] = useState<string[]>([]);

  const [newAreaEn, setNewAreaEn] = useState("");
  const [newAreaJa, setNewAreaJa] = useState("");
  const [newCityAreaId, setNewCityAreaId] = useState("");
  const [newCityEn, setNewCityEn] = useState("");
  const [newCityJa, setNewCityJa] = useState("");
  const [newDiseaseEn, setNewDiseaseEn] = useState("");
  const [newDiseaseJa, setNewDiseaseJa] = useState("");

  const [locationAreaId, setLocationAreaId] = useState("");
  const [locationCityId, setLocationCityId] = useState("");
  const [osmQuery, setOsmQuery] = useState("");
  const [osmResults, setOsmResults] = useState<Array<{ id: string; label: string; lat: number; lng: number }>>([]);
  const [selectedOsm, setSelectedOsm] = useState<{ id: string; label: string; lat: number; lng: number } | null>(
    null,
  );

  const [reportDiseaseId, setReportDiseaseId] = useState("");
  const [reportAreaId, setReportAreaId] = useState("");
  const [reportCityId, setReportCityId] = useState("");
  const [reportLocationId, setReportLocationId] = useState("");
  const [reportOccurredAt, setReportOccurredAt] = useState("");
  const [reportSubject, setReportSubject] = useState<Report["subject"]>("BOTH");
  const [reportHumanCount, setReportHumanCount] = useState<number>(0);
  const [reportAnimalCount, setReportAnimalCount] = useState<number>(0);
  const [reportRemarks, setReportRemarks] = useState("");

  const [autoApproveEnabled, setAutoApproveEnabled] = useState(false);
  const [heatmapRadiusM, setHeatmapRadiusM] = useState(300);

  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRoleIds, setNewUserRoleIds] = useState<string[]>([]);

  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePerms, setNewRolePerms] = useState<string[]>([]);

  const provider = useMemo(() => new OpenStreetMapProvider(), []);

  useEffect(() => {
    apiGet<MeResponse>("/auth/me")
      .then((r) => {
        setMe(r.user);
        setPermissions(r.permissions ?? []);
      })
      .catch(() => {
        setMe(null);
        setPermissions([]);
      });
  }, []);

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiPost("/auth/login", { identifier, password });
      const r = await apiGet<MeResponse>("/auth/me");
      setMe(r.user);
      setPermissions(r.permissions ?? []);
    } catch {
      setError(t("admin.login_failed"));
    }
  }

  async function onLogout() {
    await apiPost("/auth/logout", {});
    setMe(null);
    setPermissions([]);
  }

  async function refreshAreas() {
    const r = await apiGet<{ areas: Area[] }>("/admin/areas");
    setAreas(r.areas);
  }
  async function refreshCities(areaId?: string) {
    const q = areaId ? `?areaId=${encodeURIComponent(areaId)}` : "";
    const r = await apiGet<{ cities: City[] }>(`/admin/cities${q}`);
    setCities(r.cities);
  }
  async function refreshLocations(cityId?: string) {
    const q = cityId ? `?cityId=${encodeURIComponent(cityId)}` : "";
    const r = await apiGet<{ locations: Location[] }>(`/admin/locations${q}`);
    setLocations(r.locations);
  }
  async function refreshDiseaseTypes() {
    const r = await apiGet<{ diseaseTypes: DiseaseType[] }>("/admin/disease-types");
    setDiseaseTypes(r.diseaseTypes);
  }
  async function refreshReports() {
    const r = await apiGet<{ reports: Report[] }>("/admin/reports");
    setReports(r.reports);
  }
  async function refreshSettings() {
    const r = await apiGet<{ settings: Array<{ key: string; valueJson: any }> }>("/admin/settings");
    const auto = r.settings.find((s) => s.key === "AUTO_APPROVE");
    const radius = r.settings.find((s) => s.key === "HEATMAP_RADIUS_M");
    setAutoApproveEnabled(Boolean(auto?.valueJson?.enabled));
    setHeatmapRadiusM(Number(radius?.valueJson?.meters ?? 300));
  }
  async function refreshUsersAndRoles() {
    const [u, r] = await Promise.all([
      apiGet<{ users: Array<{ id: string; email: string; username: string; isActive: boolean }> }>("/admin/users"),
      apiGet<{ roles: Array<{ id: string; name: string; permissions: string[] }> }>("/admin/users/roles")
    ]);
    setUsers(u.users);
    setRoles(r.roles);
  }

  async function refreshRolesAdmin() {
    const [r, p] = await Promise.all([
      apiGet<{ roles: Array<{ id: string; name: string; permissions: string[] }> }>("/admin/roles"),
      apiGet<{ permissionKeys: string[] }>("/admin/roles/permissions")
    ]);
    setRoles(r.roles);
    setPermissionKeys(p.permissionKeys);
  }

  if (!me) {
    return (
      <div className="card" style={{ maxWidth: 420, marginTop: 14 }}>
        <h2 className="cardTitle" style={{ marginBottom: 12 }}>
          {t("admin.login")}
        </h2>
        <form onSubmit={onLogin} style={{ display: "grid", gap: 10 }}>
          <div className="field">
            <div className="label">{t("admin.identifier")}</div>
            <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
          </div>
          <div className="field">
            <div className="label">{t("admin.password")}</div>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button className="btn btnPrimary" type="submit">
            {t("admin.login")}
          </button>
          {error ? <div className="error">{error}</div> : null}
        </form>
      </div>
    );
  }

  return (
    <div className="adminShell">
      <FixLeafletIcon />
      <aside className="card sidebar">
        <div className="sideTitle">{t("admin.menu")}</div>
        <button className={`sideItem ${tab === "home" ? "sideItemActive" : ""}`} onClick={() => setTab("home")}>
          <span>{t("admin.tab_home")}</span>
        </button>
        <button
          className={`sideItem ${tab === "dashboard" ? "sideItemActive" : ""}`}
          onClick={() => setTab("dashboard")}
        >
          <span>{t("admin.tab_dashboard")}</span>
        </button>
        <div className="sideTitle" style={{ marginTop: 12 }}>
          {t("admin.master_data")}
        </div>
        <button
          className={`sideItem ${tab === "areas" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("areas");
            await refreshAreas();
          }}
        >
          <span>{t("admin.tab_areas")}</span>
        </button>
        <button
          className={`sideItem ${tab === "cities" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("cities");
            await refreshAreas();
            await refreshCities();
          }}
        >
          <span>{t("admin.tab_cities")}</span>
        </button>
        <button
          className={`sideItem ${tab === "locations" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("locations");
            await refreshAreas();
            await refreshCities();
            await refreshLocations();
          }}
        >
          <span>{t("admin.tab_locations")}</span>
        </button>
        <button
          className={`sideItem ${tab === "diseases" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("diseases");
            await refreshDiseaseTypes();
          }}
        >
          <span>{t("admin.tab_diseases")}</span>
        </button>
        <div className="sideTitle" style={{ marginTop: 12 }}>
          {t("admin.operations")}
        </div>
        <button
          className={`sideItem ${tab === "reports" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("reports");
            await Promise.all([refreshDiseaseTypes(), refreshAreas(), refreshCities(), refreshLocations(), refreshReports()]);
          }}
        >
          <span>{t("admin.tab_reports")}</span>
        </button>
        <button
          className={`sideItem ${tab === "settings" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("settings");
            await refreshSettings();
          }}
        >
          <span>{t("admin.tab_settings")}</span>
        </button>
        <button
          className={`sideItem ${tab === "users" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("users");
            await refreshUsersAndRoles();
          }}
        >
          <span>{t("admin.tab_users")}</span>
        </button>
        <button
          className={`sideItem ${tab === "roles" ? "sideItemActive" : ""}`}
          onClick={async () => {
            setTab("roles");
            await refreshRolesAdmin();
          }}
        >
          <span>{t("admin.tab_roles")}</span>
        </button>
      </aside>

      <section className="content" style={{ display: "grid", gap: 14 }}>
        <div className="card">
          <div className="toolbar" style={{ justifyContent: "space-between" }}>
            <div>
              <div style={{ fontWeight: 900 }}>{t("admin.admin_console")}</div>
              <div className="muted2">
                {t("admin.logged_in_as")}: {me.username} ({me.email})
              </div>
            </div>
            <button className="btn" onClick={onLogout}>
              {t("admin.logout")}
            </button>
          </div>
        </div>

      {tab === "home" ? (
        <div className="card">
          <h3 className="cardTitle">{t("admin.next_steps")}</h3>
          <ul>
            <li>{t("admin.todo_master")}</li>
            <li>{t("admin.todo_reports")}</li>
            <li>{t("admin.todo_export")}</li>
          </ul>
        </div>
      ) : null}

      {tab === "dashboard" ? <AdminDashboard /> : null}

      {tab === "areas" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12, maxWidth: 520 }}>
          <h3>{t("admin.areas")}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPost("/admin/areas", { nameEn: newAreaEn, nameJa: newAreaJa });
              setNewAreaEn("");
              setNewAreaJa("");
              await refreshAreas();
            }}
            style={{ display: "grid", gap: 8 }}
          >
            <label>
              {t("admin.name_en")}
              <input value={newAreaEn} onChange={(e) => setNewAreaEn(e.target.value)} />
            </label>
            <label>
              {t("admin.name_ja")}
              <input value={newAreaJa} onChange={(e) => setNewAreaJa(e.target.value)} />
            </label>
            <button className="btn btnPrimary" type="submit">
              {t("admin.add")}
            </button>
          </form>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.name_en")}</th>
                <th align="left">{t("admin.name_ja")}</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.id}>
                  <td style={{ borderTop: "1px solid #eee" }}>{a.nameEn}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{a.nameJa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "cities" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12, maxWidth: 640 }}>
          <h3>{t("admin.cities")}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPost("/admin/cities", { areaId: newCityAreaId, nameEn: newCityEn, nameJa: newCityJa });
              setNewCityEn("");
              setNewCityJa("");
              await refreshCities(newCityAreaId || undefined);
            }}
            style={{ display: "grid", gap: 8 }}
          >
            <label>
              {t("admin.area")}
              <select value={newCityAreaId} onChange={(e) => setNewCityAreaId(e.target.value)}>
                <option value="">{t("admin.select")}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameEn} / {a.nameJa}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("admin.name_en")}
              <input value={newCityEn} onChange={(e) => setNewCityEn(e.target.value)} />
            </label>
            <label>
              {t("admin.name_ja")}
              <input value={newCityJa} onChange={(e) => setNewCityJa(e.target.value)} />
            </label>
            <button className="btn btnPrimary" type="submit" disabled={!newCityAreaId}>
              {t("admin.add")}
            </button>
          </form>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label>
              {t("admin.filter_area")}
              <select
                value={newCityAreaId}
                onChange={async (e) => {
                  const v = e.target.value;
                  setNewCityAreaId(v);
                  await refreshCities(v || undefined);
                }}
              >
                <option value="">{t("admin.all")}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameEn} / {a.nameJa}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.area")}</th>
                <th align="left">{t("admin.name_en")}</th>
                <th align="left">{t("admin.name_ja")}</th>
              </tr>
            </thead>
            <tbody>
              {cities.map((c) => {
                const a = areas.find((x) => x.id === c.areaId);
                return (
                  <tr key={c.id}>
                    <td style={{ borderTop: "1px solid #eee" }}>{a ? `${a.nameEn} / ${a.nameJa}` : c.areaId}</td>
                    <td style={{ borderTop: "1px solid #eee" }}>{c.nameEn}</td>
                    <td style={{ borderTop: "1px solid #eee" }}>{c.nameJa}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "locations" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
          <h3>{t("admin.locations")}</h3>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label>
              {t("admin.area")}
              <select
                value={locationAreaId}
                onChange={async (e) => {
                  const v = e.target.value;
                  setLocationAreaId(v);
                  setLocationCityId("");
                  if (v) await refreshCities(v);
                }}
              >
                <option value="">{t("admin.select")}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameEn} / {a.nameJa}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t("admin.city")}
              <select
                value={locationCityId}
                onChange={async (e) => {
                  const v = e.target.value;
                  setLocationCityId(v);
                  await refreshLocations(v || undefined);
                }}
                disabled={!locationAreaId}
              >
                <option value="">{t("admin.select")}</option>
                {cities
                  .filter((c) => (locationAreaId ? c.areaId === locationAreaId : true))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn} / {c.nameJa}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <div style={{ display: "grid", gap: 8, maxWidth: 720 }}>
            <label>
              {t("admin.search_osm")}
              <div style={{ display: "flex", gap: 8 }}>
                <input value={osmQuery} onChange={(e) => setOsmQuery(e.target.value)} />
                <button
                  className="btn"
                  type="button"
                  onClick={async () => {
                    const results = await provider.search({ query: osmQuery });
                    setOsmResults(
                      results.slice(0, 6).map((r) => ({
                        id: String((r.raw as any).place_id ?? r.x + "," + r.y),
                        label: r.label,
                        lat: Number(r.y),
                        lng: Number(r.x)
                      })),
                    );
                  }}
                  disabled={!osmQuery}
                >
                  {t("admin.search")}
                </button>
              </div>
            </label>

            {osmResults.length ? (
              <div style={{ display: "grid", gap: 6 }}>
                {osmResults.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedOsm(r)}
                    className={`btn ${selectedOsm?.id === r.id ? "btnPrimary" : ""}`}
                    style={{ textAlign: "left" }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            ) : null}

            <button
              className="btn btnPrimary"
              type="button"
              disabled={!locationCityId || !selectedOsm}
              onClick={async () => {
                if (!locationCityId || !selectedOsm) return;
                await apiPost("/admin/locations", {
                  cityId: locationCityId,
                  osmPlaceId: selectedOsm.id,
                  osmDisplayName: selectedOsm.label,
                  lat: selectedOsm.lat,
                  lng: selectedOsm.lng
                });
                await refreshLocations(locationCityId);
              }}
            >
              {t("admin.save_location")}
            </button>
          </div>

          <div style={{ height: 420 }}>
            <MapContainer
              center={selectedOsm ? { lat: selectedOsm.lat, lng: selectedOsm.lng } : { lat: 25.2048, lng: 55.2708 }}
              zoom={11}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {selectedOsm ? (
                <>
                  <Recenter lat={selectedOsm.lat} lng={selectedOsm.lng} />
                  <Marker position={[selectedOsm.lat, selectedOsm.lng]} />
                </>
              ) : null}
            </MapContainer>
          </div>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.city")}</th>
                <th align="left">{t("admin.osm_display")}</th>
                <th align="left">{t("admin.lat")}</th>
                <th align="left">{t("admin.lng")}</th>
              </tr>
            </thead>
            <tbody>
              {locations.map((l) => (
                <tr key={l.id}>
                  <td style={{ borderTop: "1px solid #eee" }}>{l.city?.nameEn ?? l.cityId}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{l.osmDisplayName}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{l.lat}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{l.lng}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "diseases" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12, maxWidth: 520 }}>
          <h3>{t("admin.disease_types")}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPost("/admin/disease-types", { nameEn: newDiseaseEn, nameJa: newDiseaseJa });
              setNewDiseaseEn("");
              setNewDiseaseJa("");
              await refreshDiseaseTypes();
            }}
            style={{ display: "grid", gap: 8 }}
          >
            <label>
              {t("admin.name_en")}
              <input value={newDiseaseEn} onChange={(e) => setNewDiseaseEn(e.target.value)} />
            </label>
            <label>
              {t("admin.name_ja")}
              <input value={newDiseaseJa} onChange={(e) => setNewDiseaseJa(e.target.value)} />
            </label>
            <button className="btn btnPrimary" type="submit">
              {t("admin.add")}
            </button>
          </form>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.name_en")}</th>
                <th align="left">{t("admin.name_ja")}</th>
                <th align="left">{t("admin.active")}</th>
              </tr>
            </thead>
            <tbody>
              {diseaseTypes.map((d) => (
                <tr key={d.id}>
                  <td style={{ borderTop: "1px solid #eee" }}>{d.nameEn}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{d.nameJa}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{d.isActive ? "Y" : "N"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "reports" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 16 }}>
          <h3>{t("admin.reports")}</h3>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPost("/admin/reports", {
                diseaseTypeId: reportDiseaseId,
                locationId: reportLocationId,
                occurredAt: new Date(reportOccurredAt).toISOString(),
                subject: reportSubject,
                humanAffectedCount: Number(reportHumanCount),
                animalAffectedCount: Number(reportAnimalCount),
                remarks: reportRemarks
              });
              setReportRemarks("");
              await refreshReports();
            }}
            style={{ display: "grid", gap: 8, maxWidth: 720 }}
          >
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <label>
                {t("admin.disease_types")}
                <select value={reportDiseaseId} onChange={(e) => setReportDiseaseId(e.target.value)}>
                  <option value="">{t("admin.select")}</option>
                  {diseaseTypes.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameEn} / {d.nameJa}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t("admin.area")}
                <select
                  value={reportAreaId}
                  onChange={async (e) => {
                    const v = e.target.value;
                    setReportAreaId(v);
                    setReportCityId("");
                    setReportLocationId("");
                    if (v) await refreshCities(v);
                  }}
                >
                  <option value="">{t("admin.select")}</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nameEn} / {a.nameJa}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t("admin.city")}
                <select
                  value={reportCityId}
                  onChange={async (e) => {
                    const v = e.target.value;
                    setReportCityId(v);
                    setReportLocationId("");
                    if (v) await refreshLocations(v);
                  }}
                  disabled={!reportAreaId}
                >
                  <option value="">{t("admin.select")}</option>
                  {cities
                    .filter((c) => (reportAreaId ? c.areaId === reportAreaId : true))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn} / {c.nameJa}
                      </option>
                    ))}
                </select>
              </label>

              <label>
                {t("admin.location")}
                <select
                  value={reportLocationId}
                  onChange={(e) => setReportLocationId(e.target.value)}
                  disabled={!reportCityId}
                >
                  <option value="">{t("admin.select")}</option>
                  {locations
                    .filter((l) => (reportCityId ? l.cityId === reportCityId : true))
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.osmDisplayName}
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <label>
              {t("admin.occurred_at")}
              <input type="datetime-local" value={reportOccurredAt} onChange={(e) => setReportOccurredAt(e.target.value)} />
            </label>

            <label>
              {t("admin.subject")}
              <select value={reportSubject} onChange={(e) => setReportSubject(e.target.value as any)}>
                <option value="HUMAN">{t("admin.subject_human")}</option>
                <option value="ANIMAL">{t("admin.subject_animal")}</option>
                <option value="BOTH">{t("admin.subject_both")}</option>
              </select>
            </label>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <label>
                {t("admin.human_affected")}
                <input type="number" min={0} value={reportHumanCount} onChange={(e) => setReportHumanCount(Number(e.target.value))} />
              </label>
              <label>
                {t("admin.animal_affected")}
                <input type="number" min={0} value={reportAnimalCount} onChange={(e) => setReportAnimalCount(Number(e.target.value))} />
              </label>
            </div>

            <label>
              {t("admin.remarks")}
              <textarea value={reportRemarks} onChange={(e) => setReportRemarks(e.target.value)} />
            </label>

            <button
              className="btn btnPrimary"
              type="submit"
              disabled={!reportDiseaseId || !reportLocationId || !reportOccurredAt || !reportRemarks}
            >
              {t("admin.add_report")}
            </button>
          </form>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button className="btn" type="button" onClick={() => window.open(`${API_BASE_URL}/admin/reports/export.csv`, "_blank")}>
              {t("admin.export_csv")}
            </button>
          </div>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.status")}</th>
                <th align="left">{t("admin.occurred_at")}</th>
                <th align="left">{t("admin.disease_types")}</th>
                <th align="left">{t("admin.city")}</th>
                <th align="left">{t("admin.human_affected")}</th>
                <th align="left">{t("admin.animal_affected")}</th>
                <th align="left">{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td style={{ borderTop: "1px solid #eee" }}>{r.status}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{new Date(r.occurredAt).toLocaleString()}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{r.diseaseType.nameEn}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{r.location.city?.nameEn ?? r.location.cityId}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{r.humanAffectedCount}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{r.animalAffectedCount}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>
                    {r.status === "PENDING_APPROVAL" && permissions.includes("REPORT_APPROVE") ? (
                      <button
                        className="btn"
                        type="button"
                        onClick={async () => {
                          await apiPost(`/admin/reports/${r.id}/approve`, {});
                          await refreshReports();
                        }}
                      >
                        {t("admin.approve")}
                      </button>
                    ) : (
                      "-"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "settings" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12, maxWidth: 520 }}>
          <h3>{t("admin.settings")}</h3>

          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={autoApproveEnabled} onChange={(e) => setAutoApproveEnabled(e.target.checked)} />
            {t("admin.auto_approve")}
          </label>
          <button
            className="btn btnPrimary"
            type="button"
            onClick={async () => {
              await apiPost("/admin/settings", { key: "AUTO_APPROVE", valueJson: { enabled: autoApproveEnabled } });
              await refreshSettings();
            }}
          >
            {t("admin.save")}
          </button>

          <label>
            {t("admin.heatmap_radius_m")}
            <input type="number" min={10} value={heatmapRadiusM} onChange={(e) => setHeatmapRadiusM(Number(e.target.value))} />
          </label>
          <button
            className="btn btnPrimary"
            type="button"
            onClick={async () => {
              await apiPost("/admin/settings", { key: "HEATMAP_RADIUS_M", valueJson: { meters: heatmapRadiusM } });
              await refreshSettings();
            }}
          >
            {t("admin.save")}
          </button>
        </div>
      ) : null}

      {tab === "users" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12, maxWidth: 720 }}>
          <h3>{t("admin.users")}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPost("/admin/users", {
                email: newUserEmail,
                username: newUserUsername,
                password: newUserPassword,
                roleIds: newUserRoleIds
              });
              setNewUserEmail("");
              setNewUserUsername("");
              setNewUserPassword("");
              setNewUserRoleIds([]);
              await refreshUsersAndRoles();
            }}
            style={{ display: "grid", gap: 8 }}
          >
            <label>
              {t("admin.email")}
              <input value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} />
            </label>
            <label>
              {t("admin.username")}
              <input value={newUserUsername} onChange={(e) => setNewUserUsername(e.target.value)} />
            </label>
            <label>
              {t("admin.password")}
              <input type="password" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} />
            </label>
            <label>
              {t("admin.roles")}
              <select
                multiple
                value={newUserRoleIds}
                onChange={(e) => setNewUserRoleIds(Array.from(e.target.selectedOptions).map((o) => o.value))}
                style={{ minHeight: 90 }}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="btn btnPrimary"
              type="submit"
              disabled={!newUserEmail || !newUserUsername || !newUserPassword || newUserRoleIds.length === 0}
            >
              {t("admin.add_user")}
            </button>
          </form>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.email")}</th>
                <th align="left">{t("admin.username")}</th>
                <th align="left">{t("admin.active")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td style={{ borderTop: "1px solid #eee" }}>{u.email}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{u.username}</td>
                  <td style={{ borderTop: "1px solid #eee" }}>{u.isActive ? "Y" : "N"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "roles" ? (
        <div style={{ marginTop: 16, display: "grid", gap: 12, maxWidth: 900 }}>
          <h3>{t("admin.roles")}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiPost("/admin/roles", { name: newRoleName, permissionKeys: newRolePerms });
              setNewRoleName("");
              setNewRolePerms([]);
              await refreshRolesAdmin();
            }}
            style={{ display: "grid", gap: 8 }}
          >
            <label>
              {t("admin.role_name")}
              <input value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} />
            </label>
            <label>
              {t("admin.permissions")}
              <select
                multiple
                value={newRolePerms}
                onChange={(e) => setNewRolePerms(Array.from(e.target.selectedOptions).map((o) => o.value))}
                style={{ minHeight: 140 }}
              >
                {permissionKeys.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btnPrimary" type="submit" disabled={!newRoleName}>
              {t("admin.add_role")}
            </button>
          </form>

          <table cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">{t("admin.role_name")}</th>
                <th align="left">{t("admin.permissions")}</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.id}>
                  <td style={{ borderTop: "1px solid #eee" }}>{r.name}</td>
                  <td style={{ borderTop: "1px solid #eee", fontFamily: "monospace", fontSize: 12 }}>
                    {r.permissions.join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      </section>
    </div>
  );
}

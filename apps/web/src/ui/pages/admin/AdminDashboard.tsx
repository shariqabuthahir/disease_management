import { useEffect, useMemo, useState } from "react";
import { apiGet } from "../../../api/http";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

type Kpis = {
  totalReports: number;
  pendingReports: number;
  publishedReports: number;
  totalHumanAffected: number;
  totalAnimalAffected: number;
};

type Trend = {
  bucket: "day" | "week" | "month";
  points: Array<{ bucket: string; reports: number; humanAffected: number; animalAffected: number }>;
};

type ByDisease = {
  rows: Array<{
    diseaseTypeId: string;
    nameEn: string;
    nameJa: string;
    reports: number;
    humanAffected: number;
    animalAffected: number;
  }>;
};

type ByCity = {
  rows: Array<{
    cityId: string;
    cityEn: string;
    cityJa: string;
    areaEn: string;
    areaJa: string;
    reports: number;
  }>;
};

export function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [trend, setTrend] = useState<Trend | null>(null);
  const [byDisease, setByDisease] = useState<ByDisease["rows"]>([]);
  const [byCity, setByCity] = useState<ByCity["rows"]>([]);
  const [bucket, setBucket] = useState<Trend["bucket"]>("day");

  const diseaseData = useMemo(
    () =>
      byDisease.slice(0, 10).map((r) => ({
        name: i18n.language === "ja" ? r.nameJa : r.nameEn,
        reports: r.reports,
        human: r.humanAffected,
        animal: r.animalAffected
      })),
    [byDisease, i18n.language],
  );

  const cityData = useMemo(
    () =>
      byCity.slice(0, 10).map((r) => ({
        name: i18n.language === "ja" ? r.cityJa : r.cityEn,
        reports: r.reports
      })),
    [byCity, i18n.language],
  );

  useEffect(() => {
    Promise.all([
      apiGet<Kpis>("/admin/dashboard/kpis"),
      apiGet<Trend>(`/admin/dashboard/trend?bucket=${bucket}`),
      apiGet<ByDisease>("/admin/dashboard/by-disease"),
      apiGet<ByCity>("/admin/dashboard/by-city")
    ]).then(([k, tr, bd, bc]) => {
      setKpis(k);
      setTrend(tr);
      setByDisease(bd.rows);
      setByCity(bc.rows);
    });
  }, [bucket]);

  return (
    <div className="card" style={{ display: "grid", gap: 14 }}>
      <h3 className="cardTitle" style={{ margin: 0 }}>
        {t("admin.dashboard")}
      </h3>

      {!kpis || !trend ? <div className="muted">{t("common.loading")}</div> : null}

      {kpis ? (
        <div className="grid3">
          <div className="card" style={{ padding: 12, boxShadow: "none" }}>
            <div className="label">{t("admin.kpi_total_reports")}</div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>{kpis.totalReports}</div>
          </div>
          <div className="card" style={{ padding: 12, boxShadow: "none" }}>
            <div className="label">{t("admin.kpi_pending")}</div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>{kpis.pendingReports}</div>
          </div>
          <div className="card" style={{ padding: 12, boxShadow: "none" }}>
            <div className="label">{t("admin.kpi_published")}</div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>{kpis.publishedReports}</div>
          </div>
          <div className="card" style={{ padding: 12, boxShadow: "none" }}>
            <div className="label">{t("admin.kpi_human")}</div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>{kpis.totalHumanAffected}</div>
          </div>
          <div className="card" style={{ padding: 12, boxShadow: "none" }}>
            <div className="label">{t("admin.kpi_animal")}</div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>{kpis.totalAnimalAffected}</div>
          </div>
        </div>
      ) : null}

      <div className="field" style={{ maxWidth: 280 }}>
        <div className="label">{t("admin.trend_bucket")}</div>
        <select value={bucket} onChange={(e) => setBucket(e.target.value as any)}>
          <option value="day">{t("admin.bucket_day")}</option>
          <option value="week">{t("admin.bucket_week")}</option>
          <option value="month">{t("admin.bucket_month")}</option>
        </select>
      </div>

      {trend ? (
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend.points}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="bucket" tickFormatter={(v) => new Date(v).toLocaleDateString()} />
              <YAxis />
              <Tooltip labelFormatter={(v) => new Date(String(v)).toLocaleString()} />
              <Legend />
              <Bar dataKey="reports" name={t("admin.reports")} fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      <div className="grid2">
        <div style={{ height: 320 }} className="card">
          <div className="label" style={{ marginBottom: 8 }}>
            {t("admin.by_disease_top")}
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={diseaseData} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="name" width={140} />
              <Tooltip />
              <Legend />
              <Bar dataKey="reports" name={t("admin.reports")} fill="#16a34a" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ height: 320 }} className="card">
          <div className="label" style={{ marginBottom: 8 }}>
            {t("admin.by_city_top")}
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cityData} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="name" width={140} />
              <Tooltip />
              <Legend />
              <Bar dataKey="reports" name={t("admin.reports")} fill="#f97316" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

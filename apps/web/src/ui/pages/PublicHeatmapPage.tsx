import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer } from "react-leaflet";
import { useEffect, useMemo, useState } from "react";
import { apiGet } from "../../api/http";
import { HeatLayer } from "../widgets/HeatLayer";
import { useTranslation } from "react-i18next";

type HeatPoint = { lat: number; lng: number; weight: number };
type DiseaseType = { id: string; nameEn: string; nameJa: string };

export function PublicHeatmapPage() {
  const { t, i18n } = useTranslation();
  const [points, setPoints] = useState<HeatPoint[]>([]);
  const [radius, setRadius] = useState<number>(300);
  const [diseaseTypes, setDiseaseTypes] = useState<DiseaseType[]>([]);
  const [diseaseTypeId, setDiseaseTypeId] = useState("");

  useEffect(() => {
    apiGet<{ radiusMeters: number }>("/public/settings/heatmap").then((s) => setRadius(s.radiusMeters));
    apiGet<{ diseaseTypes: DiseaseType[] }>("/public/disease-types").then((r) => setDiseaseTypes(r.diseaseTypes));
  }, []);

  useEffect(() => {
    const q = diseaseTypeId ? `?diseaseTypeId=${encodeURIComponent(diseaseTypeId)}` : "";
    apiGet<{ points: HeatPoint[] }>(`/public/heatmap/points${q}`)
      .then((p) => setPoints(p.points))
      .catch(() => setPoints([]));
  }, [diseaseTypeId]);

  const center = useMemo(() => {
    if (points.length === 0) return { lat: 25.2048, lng: 55.2708 }; // Dubai default
    return { lat: points[0].lat, lng: points[0].lng };
  }, [points]);

  return (
    <div className="card">
      <div className="toolbar" style={{ justifyContent: "space-between" }}>
        <div>
          <h2 className="cardTitle" style={{ margin: 0 }}>
            {t("nav.heatmap")}
          </h2>
          <div className="muted2">
            {t("heatmap.radius")}: {radius}m · {t("heatmap.points")}: {points.length}
          </div>
        </div>
        <div className="field" style={{ minWidth: 280 }}>
          <div className="label">{t("public.disease_filter")}</div>
          <select value={diseaseTypeId} onChange={(e) => setDiseaseTypeId(e.target.value)}>
            <option value="">{t("public.all_diseases")}</option>
            {diseaseTypes.map((d) => (
              <option key={d.id} value={d.id}>
                {i18n.language === "ja" ? d.nameJa : d.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ height: 560, marginTop: 12, borderRadius: 14, overflow: "hidden", border: "1px solid var(--border)" }}>
        <MapContainer center={center} zoom={11} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <HeatLayer points={points} radiusMeters={radius} />
        </MapContainer>
      </div>
    </div>
  );
}

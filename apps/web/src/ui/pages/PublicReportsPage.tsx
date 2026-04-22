import { useEffect, useState } from "react";
import { apiGet } from "../../api/http";
import { useTranslation } from "react-i18next";

type DiseaseType = { id: string; nameEn: string; nameJa: string };
type PublicReport = {
  id: string;
  occurredAt: string;
  subject: "HUMAN" | "ANIMAL" | "BOTH";
  humanAffectedCount: number;
  animalAffectedCount: number;
  remarks: string;
  diseaseType: DiseaseType;
  area: { nameEn: string; nameJa: string };
  city: { nameEn: string; nameJa: string };
  location: { osmDisplayName: string; lat: number; lng: number };
};

export function PublicReportsPage() {
  const { t, i18n } = useTranslation();
  const [diseaseTypes, setDiseaseTypes] = useState<DiseaseType[]>([]);
  const [diseaseTypeId, setDiseaseTypeId] = useState("");
  const [reports, setReports] = useState<PublicReport[]>([]);

  useEffect(() => {
    apiGet<{ diseaseTypes: DiseaseType[] }>("/public/disease-types").then((r) => setDiseaseTypes(r.diseaseTypes));
  }, []);

  useEffect(() => {
    const q = diseaseTypeId ? `?diseaseTypeId=${encodeURIComponent(diseaseTypeId)}` : "";
    apiGet<{ reports: PublicReport[] }>(`/public/reports${q}`).then((r) => setReports(r.reports));
  }, [diseaseTypeId]);

  return (
    <div className="card">
      <div className="toolbar" style={{ justifyContent: "space-between" }}>
        <h2 className="cardTitle" style={{ margin: 0 }}>
          {t("public.reports_updates")}
        </h2>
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

      <div className="muted2" style={{ marginTop: 6, marginBottom: 10 }}>
        {t("public.showing")}: {reports.length}
      </div>

      <table>
        <thead>
          <tr>
            <th align="left">{t("public.date")}</th>
            <th align="left">{t("public.disease")}</th>
            <th align="left">{t("public.area_city")}</th>
            <th align="left">{t("public.human_affected")}</th>
            <th align="left">{t("public.animal_affected")}</th>
            <th align="left">{t("public.location")}</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((r) => (
            <tr key={r.id}>
              <td>{new Date(r.occurredAt).toLocaleString()}</td>
              <td>
                {i18n.language === "ja" ? r.diseaseType.nameJa : r.diseaseType.nameEn}
              </td>
              <td>
                {(i18n.language === "ja" ? r.area.nameJa : r.area.nameEn) +
                  " / " +
                  (i18n.language === "ja" ? r.city.nameJa : r.city.nameEn)}
              </td>
              <td>{r.humanAffectedCount}</td>
              <td>{r.animalAffectedCount}</td>
              <td>{r.location.osmDisplayName}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { useEffect, useState } from "react";
import { apiGet } from "../../api/http";
import { useTranslation } from "react-i18next";

type DiseaseType = { id: string; nameEn: string; nameJa: string };

export function PublicOverviewPage() {
  const { t, i18n } = useTranslation();
  const [diseaseTypes, setDiseaseTypes] = useState<DiseaseType[]>([]);
  const [diseaseTypeId, setDiseaseTypeId] = useState("");
  const [overview, setOverview] = useState<{
    totalReports: number;
    totalHumanAffected: number;
    totalAnimalAffected: number;
  } | null>(null);

  useEffect(() => {
    apiGet<{ diseaseTypes: DiseaseType[] }>("/public/disease-types").then((r) => setDiseaseTypes(r.diseaseTypes));
  }, []);

  useEffect(() => {
    const q = diseaseTypeId ? `?diseaseTypeId=${encodeURIComponent(diseaseTypeId)}` : "";
    apiGet<{
      totalReports: number;
      totalHumanAffected: number;
      totalAnimalAffected: number;
    }>(`/public/overview${q}`).then(setOverview);
  }, [diseaseTypeId]);

  return (
    <div className="grid2">
      <section className="card">
        <h2 className="cardTitle">{t("public.overview")}</h2>
        <div className="field">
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
      </section>

      <section className="card">
        <h3 className="cardTitle">{t("public.summary")}</h3>
        {overview ? (
          <div className="grid3" style={{ marginTop: 2 }}>
            <div className="card" style={{ padding: 12, boxShadow: "none" }}>
              <div className="label">{t("public.total_reports")}</div>
              <div style={{ fontSize: 24, fontWeight: 900 }}>{overview.totalReports}</div>
            </div>
            <div className="card" style={{ padding: 12, boxShadow: "none" }}>
              <div className="label">{t("public.human_affected")}</div>
              <div style={{ fontSize: 24, fontWeight: 900 }}>{overview.totalHumanAffected}</div>
            </div>
            <div className="card" style={{ padding: 12, boxShadow: "none" }}>
              <div className="label">{t("public.animal_affected")}</div>
              <div style={{ fontSize: 24, fontWeight: 900 }}>{overview.totalAnimalAffected}</div>
            </div>
          </div>
        ) : (
          <div className="muted">{t("common.loading")}</div>
        )}
      </section>
    </div>
  );
}

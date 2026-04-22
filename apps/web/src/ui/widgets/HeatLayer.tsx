import { useEffect } from "react";
import { useMap } from "react-leaflet";
import type { HeatLatLngTuple } from "leaflet";
import L from "leaflet";

type Point = { lat: number; lng: number; weight: number };

export function HeatLayer(props: { points: Point[]; radiusMeters: number }) {
  const map = useMap();

  useEffect(() => {
    let cancelled = false;
    let layer: any | null = null;

    async function run() {
      // Ensure the plugin is loaded (Vite + CJS interop can be flaky with static imports)
      try {
        await import("leaflet.heat");
      } catch {
        await import("leaflet.heat/dist/leaflet-heat.js");
      }
      if (cancelled) return;

      // @ts-expect-error leaflet.heat attaches to L
      if (typeof (L as any).heatLayer !== "function") return;

      const zoom = map.getZoom();
      const lat = map.getCenter().lat;
      const metersPerPixel =
        (40075016.686 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom + 8);
      const radiusPx = Math.max(10, Math.round(props.radiusMeters / metersPerPixel));

      const tuples: HeatLatLngTuple[] = props.points.map((p) => [p.lat, p.lng, p.weight]);
      const weights = props.points.map((p) => p.weight).sort((a, b) => a - b);
      const p90 = weights[Math.floor(weights.length * 0.9)] ?? 1;
      const maxWeight = Math.max(5, p90);

      // @ts-expect-error leaflet.heat extends leaflet
      layer = (L as any).heatLayer(tuples, {
        radius: radiusPx,
        blur: 22,
        maxZoom: 18,
        max: maxWeight,
        minOpacity: 0.5,
        gradient: {
          0.1: "#3b82f6",
          0.35: "#22c55e",
          0.55: "#a3e635",
          0.7: "#facc15",
          0.85: "#fb923c",
          1.0: "#dc2626"
        }
      });
      layer.addTo(map);
    }

    run().catch(() => {
      // ignore; UI can still show the base map even if heat layer fails
    });

    return () => {
      cancelled = true;
      if (layer) map.removeLayer(layer);
    };
  }, [map, props.points, props.radiusMeters]);

  return null;
}

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

/** 食べログ「千葉中央駅・ランチ」一覧（HTML）。利用はサイトの利用規約に従ってください。 */
const TABELOG_URL =
  "https://tabelog.com/chiba/A1201/A120101/R6219/rstLst/lunch/";

const UA =
  "Mozilla/5.0 (compatible; VisualLunchNavi/1.0; +https://github.com/)";

/** 千葉中央駅（食べログエリア R6219）付近の代表座標（概算） */
const STATION_ANCHOR = { lat: 35.607814, lng: 140.117253 };

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function djb2(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h) ^ s.charCodeAt(i);
  }
  return Math.abs(h);
}

function approxFromStation(
  anchor: { lat: number; lng: number },
  stationDistM: number,
  seed: string
): { lat: number; lng: number } {
  const angle = (djb2(seed) % 1_000_000) / 1_000_000 * 2 * Math.PI;
  const km = stationDistM / 1000;
  const latRad = (anchor.lat * Math.PI) / 180;
  const dLat = (km / 111.32) * Math.cos(angle);
  const dLng = (km / (111.32 * Math.cos(latRad))) * Math.sin(angle);
  return { lat: anchor.lat + dLat, lng: anchor.lng + dLng };
}

interface Parsed {
  rst_id: string;
  url: string;
  name: string;
  station_distance_m: number;
  rating: number;
  genre_text: string;
  image_url: string | null;
  lunch_budget_raw: string | null;
  pickup_title: string | null;
  dest_lat: number;
  dest_lng: number;
}

function parseListings(html: string): Parsed[] {
  const chunks = html.split("js-rst-cassette-wrap");
  const out: Parsed[] = [];

  for (let i = 1; i < chunks.length; i++) {
    const block = chunks[i];
    const idm = block.match(/data-rst-id="(\d+)"/);
    if (!idm) continue;
    const rstId = idm[1];

    const nameMatch = block.match(
      /class="list-rst__rst-name-target[^"]*"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/
    );
    if (!nameMatch) continue;
    const url = nameMatch[1];
    const name = nameMatch[2].replace(/&amp;/g, "&").trim();

    const areaMatch = block.match(
      /class="list-rst__area-genre[^"]*"[^>]*>([\s\S]*?)<\/div>/
    );
    let areaText = "";
    if (areaMatch) {
      areaText = areaMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
        .trim();
    }

    const distM = areaText.match(/千葉中央駅\s*(\d+)\s*m/);
    if (!distM) continue;
    const stationDistanceM = parseInt(distM[1], 10);

    let genreText = "";
    const parts = areaText.split("/");
    if (parts.length > 1) {
      genreText = parts[parts.length - 1].trim();
    }

    const rateM = block.match(/list-rst__rating-val[^>]*>([\d.]+)</);
    const rating = rateM ? parseFloat(rateM[1]) : 3.5;

    let imageUrl: string | null = null;
    const origM = block.match(
      /data-original="(https:\/\/tblg\.k-img\.com[^"]+)"/
    );
    if (origM) imageUrl = origM[1];
    else {
      const lazyM = block.match(
        /data-lazy="(https:\/\/tblg\.k-img\.com[^"]+)"/
      );
      if (lazyM) imageUrl = lazyM[1];
    }

    const lunchM = block.match(
      /c-rating-v3__time--lunch[\s\S]*?<span[^>]*>([^<]+)<\/span>/
    );
    const lunchBudgetRaw = lunchM ? lunchM[1].trim() : null;

    const strongM = block.match(
      /class="list-rst__comment-text[^"]*"[^>]*>[\s\S]*?<strong>([^<]+)<\/strong>/
    );
    const pickupTitle = strongM
      ? strongM[1].replace(/&amp;/g, "&").trim()
      : null;

    const { lat: dest_lat, lng: dest_lng } = approxFromStation(
      STATION_ANCHOR,
      stationDistanceM,
      rstId
    );

    out.push({
      rst_id: rstId,
      url,
      name,
      station_distance_m: stationDistanceM,
      rating,
      genre_text: genreText,
      image_url: imageUrl,
      lunch_budget_raw: lunchBudgetRaw,
      pickup_title: pickupTitle,
      dest_lat,
      dest_lng,
    });
  }

  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const res = await fetch(TABELOG_URL, {
      headers: {
        "User-Agent": UA,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ja,en;q=0.8",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      return new Response(
        JSON.stringify({
          error: "tabelog_fetch_failed",
          status: res.status,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const html = await res.text();
    const restaurants = parseListings(html);

    return new Response(
      JSON.stringify({
        source: TABELOG_URL,
        anchor: STATION_ANCHOR,
        restaurants,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return new Response(
      JSON.stringify({ error: "internal", message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

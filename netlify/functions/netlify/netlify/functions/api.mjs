
export default async (event) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8"
  };

  const response = (statusCode, data) => ({
    statusCode,
    headers: cors,
    body: JSON.stringify(data)
  });

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: cors, body: "" };
  }

  if (event.httpMethod !== "GET") {
    return response(405, { error: "Méthode non autorisée" });
  }

  const API_KEY = process.env.API_FOOTBALL_KEY;

  if (!API_KEY) {
    return response(500, {
      error: "Clé API manquante."
    });
  }

  const path = event.path || "";
  const match = path.match(/\/api\/([^/]+)\/?$/);
  const endpoint = match?.[1];

  const allowed = {
    countries: ["name", "code", "search"],
    leagues: ["id", "name", "country", "code", "season", "team", "type", "current", "search"],
    fixtures: ["id", "live", "date", "league", "season", "team", "last", "next", "from", "to", "round", "status", "timezone"],
    standings: ["league", "season", "team"],
    teams: ["id", "name", "league", "season", "country", "code", "search"]
  };

  if (!Object.hasOwn(allowed, endpoint)) {
    return response(404, { error: "Endpoint inconnu" });
  }

  const params = new URLSearchParams();

  for (const key of allowed[endpoint]) {
    const value = event.queryStringParameters?.[key];
    if (value) params.set(key, value);
  }

  const apiUrl =
    "https://v3.football.api-sports.io/" +
    endpoint +
    (params.toString() ? "?" + params.toString() : "");

  try {
    const result = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "x-apisports-key": API_KEY
      }
    });

    const data = await result.json();

    return {
      statusCode: result.status,
      headers: {
        ...cors,
        "Cache-Control": "no-store"
      },
      body: JSON.stringify(data)
    };
  } catch (error) {
    return response(502, {
      error: "Impossible de contacter l'API football."
    });
  }
};

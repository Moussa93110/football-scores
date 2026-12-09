export default async (req) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8"
  };

  const response = (status, data, extraHeaders = {}) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...cors, ...extraHeaders }
    });

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  if (req.method !== "GET") {
    return response(405, { error: "Méthode non autorisée" });
  }

  const API_KEY = process.env.API_FOOTBALL_KEY;

  const url = new URL(req.url);
  const match = url.pathname.match(/\/api\/([^/]+)\/?$/);
  const endpoint = match?.[1];

  // Mode démo : sans clé valide, /api/fixtures renvoie des données d'exemple
  // clairement marquées (demo: true). Dès qu'une clé valide est configurée
  // dans API_FOOTBALL_KEY, les vraies données de l'API-Football sont utilisées.
  if (!API_KEY) {
    if (endpoint === "fixtures") {
      return response(200, sampleFixtures("Clé API manquante."));
    }
    return response(500, {
      error: "Clé API manquante."
    });
  }

  const allowed = {
    countries: ["name", "code", "search"],
    leagues: ["id", "name", "country", "code", "season", "team", "type", "current", "search"],
    fixtures: ["id", "live", "date", "league", "season", "team", "last", "next", "from", "to", "round", "status", "timezone"],
    standings: ["league", "season", "team"],
    teams: ["id", "name", "league", "season", "country", "code", "search"]
  };

  if (!endpoint || !Object.hasOwn(allowed, endpoint)) {
    return response(404, { error: "Endpoint inconnu" });
  }

  const params = new URLSearchParams();

  for (const key of allowed[endpoint]) {
    const value = url.searchParams.get(key);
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

    if (endpoint === "fixtures" && data?.errors?.token) {
      return response(200, sampleFixtures("Clé API refusée par l'API-Football."));
    }

    return response(result.status, data, { "Cache-Control": "no-store" });
  } catch (error) {
    return response(502, {
      error: "Impossible de contacter l'API football."
    });
  }
};

const sampleFixtures = (reason) => {
  const today = new Date().toISOString().slice(0, 10);
  const league = (id, name, country) => ({ id, name, country, logo: "" });
  const team = (name) => ({ name, logo: "" });
  const fixture = (id, league, home, away, time, short, elapsed, gh, ga) => ({
    fixture: { id, date: `${today}T${time}:00Z`, status: { short, elapsed } },
    league,
    teams: { home: team(home), away: team(away) },
    goals: { home: gh, away: ga }
  });
  const l1 = league(61, "Ligue 1 (exemple)", "France");
  const pl = league(39, "Premier League (exemple)", "England");
  return {
    demo: true,
    demoReason: reason,
    errors: [],
    results: 4,
    response: [
      fixture(1, l1, "Équipe A", "Équipe B", "18:00", "FT", 90, 2, 1),
      fixture(2, l1, "Équipe C", "Équipe D", "20:00", "2H", 67, 0, 0),
      fixture(3, pl, "Team E", "Team F", "15:00", "FT", 90, 1, 3),
      fixture(4, pl, "Team G", "Team H", "21:00", "NS", null, null, null)
    ]
  };
};

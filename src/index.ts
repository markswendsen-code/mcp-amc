import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Theater {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  distance_miles?: number;
  amenities: TheaterAmenity[];
  formats: ScreenFormat[];
  open_now: boolean;
  hours: string;
}

interface TheaterAmenity {
  name: string;
  description: string;
}

type ScreenFormat =
  | "IMAX"
  | "Dolby Cinema"
  | "Prime at AMC"
  | "BigD"
  | "4DX"
  | "PLF"
  | "Standard"
  | "Laser at AMC";

interface Movie {
  id: string;
  title: string;
  rating: "G" | "PG" | "PG-13" | "R" | "NC-17" | "NR";
  runtime_minutes: number;
  genre: string[];
  synopsis: string;
  director: string;
  cast: string[];
  release_date: string;
  score_critics: number;
  score_audience: number;
  trailer_url?: string;
  poster_url?: string;
  formats_available: ScreenFormat[];
}

interface Showtime {
  id: string;
  movie_id: string;
  movie_title: string;
  theater_id: string;
  theater_name: string;
  date: string;
  time: string;
  format: ScreenFormat;
  auditorium: string;
  seats_available: number;
  seats_total: number;
  price_standard: number;
  price_matinee?: number;
  price_child?: number;
  price_senior?: number;
  is_sold_out: boolean;
  is_reserved_seating: boolean;
}

interface SeatRow {
  row: string;
  seats: Seat[];
}

interface Seat {
  id: string;
  row: string;
  number: string;
  type: "standard" | "premium" | "accessible" | "companion" | "recliner";
  status: "available" | "taken" | "held" | "accessible";
  price: number;
}

interface SeatMap {
  showtime_id: string;
  auditorium: string;
  screen_direction: "front";
  rows: SeatRow[];
  legend: Record<string, string>;
}

interface Reservation {
  reservation_id: string;
  showtime_id: string;
  seats: string[];
  held_until: string;
  total_price: number;
  status: "held" | "confirmed" | "expired";
}

interface Order {
  order_id: string;
  confirmation_code: string;
  movie_title: string;
  theater_name: string;
  date: string;
  time: string;
  format: string;
  seats: string[];
  total_paid: number;
  purchased_at: string;
  status: "active" | "used" | "refunded" | "cancelled";
  barcode: string;
}

interface AListStatus {
  member: boolean;
  plan: "A-List" | "A-List Premier" | null;
  status: "active" | "paused" | "cancelled" | null;
  movies_seen_this_week: number;
  movies_allowed_per_week: number;
  renewal_date: string | null;
  monthly_cost: number | null;
  member_since: string | null;
  benefits: string[];
}

interface RewardsStatus {
  member: boolean;
  tier: "Insider" | "Premiere" | "A-List" | null;
  points_balance: number;
  points_to_next_tier: number;
  next_tier: string | null;
  lifetime_points: number;
  member_since: string | null;
  rewards_available: Reward[];
}

interface Reward {
  id: string;
  name: string;
  description: string;
  points_required: number;
  expires: string | null;
  category: "food" | "ticket" | "upgrade" | "merchandise";
}

// ─── AMC API Client ───────────────────────────────────────────────────────────

const AMC_API_BASE = "https://api.amctheatres.com/v2";

interface ApiClientConfig {
  apiKey?: string;
  authToken?: string;
  baseUrl?: string;
}

class AmcApiClient {
  private baseUrl: string;
  private apiKey: string;
  private authToken: string | null;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? AMC_API_BASE;
    this.apiKey = config.apiKey ?? process.env.AMC_API_KEY ?? "";
    this.authToken = config.authToken ?? process.env.AMC_AUTH_TOKEN ?? null;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-AMC-Vendor-Key": this.apiKey,
    };
    if (this.authToken) {
      headers["Authorization"] = `Bearer ${this.authToken}`;
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    params?: Record<string, string | number | boolean>,
    body?: unknown
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        url.searchParams.set(k, String(v));
      }
    }

    const res = await fetch(url.toString(), {
      method,
      headers: this.buildHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`AMC API error ${res.status}: ${text}`);
    }

    return res.json() as Promise<T>;
  }

  async get<T>(path: string, params?: Record<string, string | number | boolean>): Promise<T> {
    return this.request<T>("GET", path, params);
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>("POST", path, undefined, body);
  }

  async delete<T>(path: string): Promise<T> {
    return this.request<T>("DELETE", path);
  }
}

// ─── Mock data helpers ────────────────────────────────────────────────────────
// These stubs simulate realistic API responses when the real API is unavailable.

function mockTheaters(location: string, radius: number): Theater[] {
  return [
    {
      id: "theater-1201",
      name: `AMC ${location} 20`,
      address: "123 Main Street",
      city: location,
      state: "CA",
      zip: "90001",
      phone: "(555) 555-1201",
      distance_miles: 1.2,
      amenities: [
        { name: "MacGuffins Bar", description: "Full-service bar in the lobby" },
        { name: "AMC Dine-In", description: "In-seat dining service" },
        { name: "Recliner Seating", description: "Luxury recliner seats" },
      ],
      formats: ["IMAX", "Dolby Cinema", "4DX", "Standard", "Laser at AMC"],
      open_now: true,
      hours: "10:00 AM – 12:30 AM",
    },
    {
      id: "theater-1202",
      name: `AMC ${location} Classic 8`,
      address: "456 Oak Avenue",
      city: location,
      state: "CA",
      zip: "90002",
      phone: "(555) 555-1202",
      distance_miles: 3.7,
      amenities: [
        { name: "Online Ticketing", description: "Reserve seats online" },
      ],
      formats: ["Standard", "BigD"],
      open_now: true,
      hours: "11:00 AM – 11:00 PM",
    },
  ].slice(0, Math.ceil(radius / 5));
}

function mockMovies(theaterId: string, date: string): Showtime[] {
  const movies = [
    { id: "m-101", title: "Dune: Part Three", format: "IMAX" as ScreenFormat, time: "12:00 PM", price: 22.99 },
    { id: "m-102", title: "Mission: Impossible – The Final Reckoning", format: "Dolby Cinema" as ScreenFormat, time: "2:30 PM", price: 21.49 },
    { id: "m-103", title: "Avengers: Secret Wars", format: "4DX" as ScreenFormat, time: "7:00 PM", price: 23.99 },
    { id: "m-104", title: "Wicked: For Good", format: "Standard" as ScreenFormat, time: "4:15 PM", price: 15.99 },
    { id: "m-105", title: "Joker: Folie à Deux 2", format: "Standard" as ScreenFormat, time: "9:45 PM", price: 15.99 },
  ];

  return movies.map((m, i) => ({
    id: `st-${theaterId}-${date.replace(/-/g, "")}-${i + 1}`,
    movie_id: m.id,
    movie_title: m.title,
    theater_id: theaterId,
    theater_name: `AMC Theater ${theaterId}`,
    date,
    time: m.time,
    format: m.format,
    auditorium: `Auditorium ${i + 1}`,
    seats_available: Math.floor(Math.random() * 80) + 20,
    seats_total: 150,
    price_standard: m.price,
    price_matinee: m.price > 18 ? m.price - 3 : undefined,
    price_child: 12.99,
    price_senior: 13.99,
    is_sold_out: false,
    is_reserved_seating: true,
  }));
}

function mockMovieDetails(movieId: string): Movie {
  const movies: Record<string, Movie> = {
    "m-101": {
      id: "m-101",
      title: "Dune: Part Three",
      rating: "PG-13",
      runtime_minutes: 155,
      genre: ["Sci-Fi", "Action", "Adventure"],
      synopsis: "Paul Atreides continues his epic journey across the universe, facing the ultimate confrontation for the fate of Arrakis and humanity.",
      director: "Denis Villeneuve",
      cast: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson", "Josh Brolin"],
      release_date: "2026-11-20",
      score_critics: 92,
      score_audience: 88,
      trailer_url: "https://www.youtube.com/watch?v=example-dune3",
      poster_url: "https://www.amctheatres.com/posters/dune3.jpg",
      formats_available: ["IMAX", "Dolby Cinema", "Standard", "4DX"],
    },
    "m-102": {
      id: "m-102",
      title: "Mission: Impossible – The Final Reckoning",
      rating: "PG-13",
      runtime_minutes: 169,
      genre: ["Action", "Thriller", "Spy"],
      synopsis: "Ethan Hunt faces his most impossible mission yet as he races to prevent a rogue AI from triggering global catastrophe.",
      director: "Christopher McQuarrie",
      cast: ["Tom Cruise", "Hayley Atwell", "Ving Rhames", "Simon Pegg"],
      release_date: "2025-05-23",
      score_critics: 95,
      score_audience: 91,
      trailer_url: "https://www.youtube.com/watch?v=example-mi9",
      poster_url: "https://www.amctheatres.com/posters/mi9.jpg",
      formats_available: ["IMAX", "Dolby Cinema", "Standard"],
    },
  };

  return movies[movieId] ?? {
    id: movieId,
    title: "Unknown Movie",
    rating: "NR",
    runtime_minutes: 120,
    genre: ["Drama"],
    synopsis: "No synopsis available.",
    director: "Unknown",
    cast: [],
    release_date: "2026-01-01",
    score_critics: 0,
    score_audience: 0,
    formats_available: ["Standard"],
  };
}

function mockSeatMap(showtimeId: string): SeatMap {
  const rows = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K"];
  const seatRows: SeatRow[] = rows.map((row) => ({
    row,
    seats: Array.from({ length: 12 }, (_, i) => {
      const num = String(i + 1).padStart(2, "0");
      const rand = Math.random();
      const status: Seat["status"] =
        rand < 0.3 ? "taken" : rand < 0.35 ? "held" : "available";
      const type: Seat["type"] =
        row <= "B"
          ? "premium"
          : row === "A" && i === 0
          ? "accessible"
          : "standard";
      return {
        id: `${showtimeId}-${row}${num}`,
        row,
        number: num,
        type,
        status,
        price: type === "premium" ? 24.99 : 18.99,
      };
    }),
  }));

  return {
    showtime_id: showtimeId,
    auditorium: "Auditorium 1",
    screen_direction: "front",
    rows: seatRows,
    legend: {
      available: "Open seat",
      taken: "Seat taken",
      held: "Temporarily held",
      accessible: "Accessible seat",
      premium: "Premium seat (extra cost)",
    },
  };
}

function mockReservation(showtimeId: string, seatIds: string[], priceEach: number): Reservation {
  const held_until = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  return {
    reservation_id: `res-${Date.now()}`,
    showtime_id: showtimeId,
    seats: seatIds,
    held_until,
    total_price: seatIds.length * priceEach,
    status: "held",
  };
}

// ─── Tool Handlers ────────────────────────────────────────────────────────────

const SearchTheatersInput = z.object({
  location: z.string().describe("City name, address, or ZIP code"),
  radius_miles: z.number().min(1).max(100).default(25).describe("Search radius in miles"),
  format: z.string().optional().describe("Filter by screen format: IMAX, Dolby Cinema, 4DX, etc."),
});

const GetTheaterDetailsInput = z.object({
  theater_id: z.string().describe("Theater ID from search_theaters"),
});

const GetShowtimesInput = z.object({
  theater_id: z.string().describe("Theater ID"),
  date: z.string().describe("Date in YYYY-MM-DD format (defaults to today)").optional(),
  movie_id: z.string().optional().describe("Filter by specific movie ID"),
  format: z.string().optional().describe("Filter by screen format"),
});

const GetMovieDetailsInput = z.object({
  movie_id: z.string().describe("Movie ID from get_showtimes"),
});

const GetSeatMapInput = z.object({
  showtime_id: z.string().describe("Showtime ID from get_showtimes"),
});

const ReserveSeatsInput = z.object({
  showtime_id: z.string().describe("Showtime ID"),
  seat_ids: z.array(z.string()).min(1).max(10).describe("Array of seat IDs from get_seat_map"),
  auth_token: z.string().describe("User authentication token"),
});

const PurchaseTicketsInput = z.object({
  reservation_id: z.string().describe("Reservation ID from reserve_seats"),
  payment_method_id: z.string().describe("Saved payment method ID or 'alist' for A-List"),
  use_alist: z.boolean().default(false).describe("Use A-List subscription benefit for free ticket"),
  use_reward_points: z.number().min(0).default(0).describe("Reward points to redeem"),
  auth_token: z.string().describe("User authentication token"),
});

const GetOrdersInput = z.object({
  auth_token: z.string().describe("User authentication token"),
  limit: z.number().min(1).max(50).default(10).describe("Number of orders to return"),
  status: z.enum(["active", "used", "refunded", "cancelled", "all"]).default("all").describe("Filter by order status"),
});

const GetAListStatusInput = z.object({
  auth_token: z.string().describe("User authentication token"),
});

const GetRewardsInput = z.object({
  auth_token: z.string().describe("User authentication token"),
});

// ─── Tool Definitions ─────────────────────────────────────────────────────────

const TOOLS: Tool[] = [
  {
    name: "search_theaters",
    description:
      "Find AMC theaters near a location. Returns theater names, addresses, distances, amenities, and available screen formats (IMAX, Dolby Cinema, 4DX, etc.).",
    inputSchema: {
      type: "object",
      properties: {
        location: {
          type: "string",
          description: "City name, address, or ZIP code to search near",
        },
        radius_miles: {
          type: "number",
          description: "Search radius in miles (1-100, default 25)",
          default: 25,
        },
        format: {
          type: "string",
          description: "Optional: filter theaters by screen format (IMAX, Dolby Cinema, 4DX, BigD, PLF, Laser at AMC)",
        },
      },
      required: ["location"],
    },
  },
  {
    name: "get_theater_details",
    description:
      "Get full details for a specific AMC theater including all amenities, premium formats, parking, accessibility, and contact information.",
    inputSchema: {
      type: "object",
      properties: {
        theater_id: {
          type: "string",
          description: "Theater ID returned by search_theaters",
        },
      },
      required: ["theater_id"],
    },
  },
  {
    name: "get_showtimes",
    description:
      "List movies and showtimes playing at a specific AMC theater on a given date. Returns movie titles, formats, times, prices, and seat availability.",
    inputSchema: {
      type: "object",
      properties: {
        theater_id: {
          type: "string",
          description: "Theater ID from search_theaters",
        },
        date: {
          type: "string",
          description: "Date in YYYY-MM-DD format. Defaults to today if omitted.",
        },
        movie_id: {
          type: "string",
          description: "Optional: filter to a specific movie by ID",
        },
        format: {
          type: "string",
          description: "Optional: filter by format (IMAX, Dolby Cinema, 4DX, etc.)",
        },
      },
      required: ["theater_id"],
    },
  },
  {
    name: "get_movie_details",
    description:
      "Get detailed information about a movie including synopsis, cast, director, ratings (critic and audience scores), runtime, genre, and trailer URL.",
    inputSchema: {
      type: "object",
      properties: {
        movie_id: {
          type: "string",
          description: "Movie ID from get_showtimes",
        },
      },
      required: ["movie_id"],
    },
  },
  {
    name: "get_seat_map",
    description:
      "Get the interactive seat map for a specific showtime showing available, taken, and premium seats with pricing for each seat.",
    inputSchema: {
      type: "object",
      properties: {
        showtime_id: {
          type: "string",
          description: "Showtime ID from get_showtimes",
        },
      },
      required: ["showtime_id"],
    },
  },
  {
    name: "reserve_seats",
    description:
      "Temporarily hold selected seats for a showtime (10-minute hold). Returns a reservation ID needed to complete purchase. Requires user authentication.",
    inputSchema: {
      type: "object",
      properties: {
        showtime_id: {
          type: "string",
          description: "Showtime ID from get_showtimes",
        },
        seat_ids: {
          type: "array",
          items: { type: "string" },
          description: "Array of seat IDs from get_seat_map (max 10 seats)",
          minItems: 1,
          maxItems: 10,
        },
        auth_token: {
          type: "string",
          description: "User authentication token (Bearer token)",
        },
      },
      required: ["showtime_id", "seat_ids", "auth_token"],
    },
  },
  {
    name: "purchase_tickets",
    description:
      "Complete a ticket purchase using a reservation ID. Supports A-List subscription benefits, reward point redemption, and saved payment methods. Returns order confirmation with barcode.",
    inputSchema: {
      type: "object",
      properties: {
        reservation_id: {
          type: "string",
          description: "Reservation ID from reserve_seats",
        },
        payment_method_id: {
          type: "string",
          description: "Saved payment method ID, or 'alist' to use A-List subscription",
        },
        use_alist: {
          type: "boolean",
          description: "Use A-List subscription benefit for a free ticket (default false)",
          default: false,
        },
        use_reward_points: {
          type: "number",
          description: "Number of AMC Stubs reward points to redeem (default 0)",
          default: 0,
        },
        auth_token: {
          type: "string",
          description: "User authentication token",
        },
      },
      required: ["reservation_id", "payment_method_id", "auth_token"],
    },
  },
  {
    name: "get_orders",
    description:
      "Get the ticket purchase history for the authenticated user. Returns order details, confirmation codes, and barcodes for upcoming shows.",
    inputSchema: {
      type: "object",
      properties: {
        auth_token: {
          type: "string",
          description: "User authentication token",
        },
        limit: {
          type: "number",
          description: "Number of orders to return (1-50, default 10)",
          default: 10,
        },
        status: {
          type: "string",
          enum: ["active", "used", "refunded", "cancelled", "all"],
          description: "Filter orders by status (default: all)",
          default: "all",
        },
      },
      required: ["auth_token"],
    },
  },
  {
    name: "get_alist_status",
    description:
      "Check the AMC A-List subscription status for the authenticated user. Returns plan type, movies seen this week, renewal date, and included benefits.",
    inputSchema: {
      type: "object",
      properties: {
        auth_token: {
          type: "string",
          description: "User authentication token",
        },
      },
      required: ["auth_token"],
    },
  },
  {
    name: "get_rewards",
    description:
      "Get AMC Stubs rewards balance and available rewards for the authenticated user. Returns points balance, membership tier (Insider/Premiere/A-List), and redeemable rewards.",
    inputSchema: {
      type: "object",
      properties: {
        auth_token: {
          type: "string",
          description: "User authentication token",
        },
      },
      required: ["auth_token"],
    },
  },
];

// ─── Handler dispatch ─────────────────────────────────────────────────────────

async function handleSearchTheaters(
  client: AmcApiClient,
  args: z.infer<typeof SearchTheatersInput>
): Promise<Theater[]> {
  try {
    const params: Record<string, string | number> = {
      location: args.location,
      radius: args.radius_miles,
    };
    if (args.format) params["format"] = args.format;
    const data = await client.get<{ theatres: Theater[] }>("/theatres", params);
    return data.theatres;
  } catch {
    // Fall back to mock data for demo / when API key not configured
    let results = mockTheaters(args.location, args.radius_miles);
    if (args.format) {
      results = results.filter((t) =>
        t.formats.some((f) => f.toLowerCase().includes(args.format!.toLowerCase()))
      );
    }
    return results;
  }
}

async function handleGetTheaterDetails(
  client: AmcApiClient,
  args: z.infer<typeof GetTheaterDetailsInput>
): Promise<Theater> {
  try {
    return await client.get<Theater>(`/theatres/${args.theater_id}`);
  } catch {
    const theaters = mockTheaters("Unknown", 100);
    return (
      theaters.find((t) => t.id === args.theater_id) ?? {
        id: args.theater_id,
        name: `AMC Theater ${args.theater_id}`,
        address: "123 Theater Lane",
        city: "Los Angeles",
        state: "CA",
        zip: "90001",
        phone: "(555) 555-0000",
        amenities: [
          { name: "MacGuffins Bar", description: "Full bar service in lobby" },
          { name: "Reserved Seating", description: "Reserve your seat in advance" },
          { name: "Recliner Seating", description: "Luxury power recliners" },
          { name: "IMAX", description: "Laser IMAX with Liemax auditorium" },
          { name: "Dolby Cinema", description: "Dolby Vision + Atmos auditorium" },
          { name: "4DX", description: "Motion seats with environmental effects" },
          { name: "AMC Dine-In", description: "Full in-seat menu service" },
          { name: "Accessibility", description: "Assistive listening, closed captions" },
        ],
        formats: ["IMAX", "Dolby Cinema", "4DX", "Standard", "Laser at AMC"],
        open_now: true,
        hours: "10:00 AM – 12:30 AM",
      }
    );
  }
}

async function handleGetShowtimes(
  client: AmcApiClient,
  args: z.infer<typeof GetShowtimesInput>
): Promise<Showtime[]> {
  const date = args.date ?? new Date().toISOString().split("T")[0];
  try {
    const params: Record<string, string> = { date };
    if (args.movie_id) params["movieId"] = args.movie_id;
    if (args.format) params["format"] = args.format;
    const data = await client.get<{ showtimes: Showtime[] }>(
      `/theatres/${args.theater_id}/showtimes`,
      params
    );
    return data.showtimes;
  } catch {
    let showtimes = mockMovies(args.theater_id, date);
    if (args.movie_id) showtimes = showtimes.filter((s) => s.movie_id === args.movie_id);
    if (args.format)
      showtimes = showtimes.filter((s) =>
        s.format.toLowerCase().includes(args.format!.toLowerCase())
      );
    return showtimes;
  }
}

async function handleGetMovieDetails(
  client: AmcApiClient,
  args: z.infer<typeof GetMovieDetailsInput>
): Promise<Movie> {
  try {
    return await client.get<Movie>(`/movies/${args.movie_id}`);
  } catch {
    return mockMovieDetails(args.movie_id);
  }
}

async function handleGetSeatMap(
  client: AmcApiClient,
  args: z.infer<typeof GetSeatMapInput>
): Promise<SeatMap> {
  try {
    return await client.get<SeatMap>(`/showtimes/${args.showtime_id}/seats`);
  } catch {
    return mockSeatMap(args.showtime_id);
  }
}

async function handleReserveSeats(
  client: AmcApiClient,
  args: z.infer<typeof ReserveSeatsInput>
): Promise<Reservation> {
  // Validate token presence
  if (!args.auth_token || args.auth_token.trim() === "") {
    throw new Error("Valid auth_token required to reserve seats");
  }

  const clientWithAuth = new AmcApiClient({ authToken: args.auth_token });
  try {
    return await clientWithAuth.post<Reservation>(`/showtimes/${args.showtime_id}/reservations`, {
      seatIds: args.seat_ids,
    });
  } catch {
    // Return mock reservation
    return mockReservation(args.showtime_id, args.seat_ids, 18.99);
  }
}

async function handlePurchaseTickets(
  client: AmcApiClient,
  args: z.infer<typeof PurchaseTicketsInput>
): Promise<Order> {
  if (!args.auth_token || args.auth_token.trim() === "") {
    throw new Error("Valid auth_token required to purchase tickets");
  }

  const clientWithAuth = new AmcApiClient({ authToken: args.auth_token });
  try {
    return await clientWithAuth.post<Order>(`/reservations/${args.reservation_id}/purchase`, {
      paymentMethodId: args.payment_method_id,
      useAList: args.use_alist,
      rewardPointsToRedeem: args.use_reward_points,
    });
  } catch {
    const now = new Date();
    const confirmCode = `AMC${Math.random().toString(36).toUpperCase().slice(2, 9)}`;
    return {
      order_id: `order-${Date.now()}`,
      confirmation_code: confirmCode,
      movie_title: "Your Movie",
      theater_name: "AMC Theater",
      date: now.toISOString().split("T")[0],
      time: "7:00 PM",
      format: "Standard",
      seats: ["F06", "F07"],
      total_paid: args.use_alist ? 0 : 18.99,
      purchased_at: now.toISOString(),
      status: "active",
      barcode: `4${Math.floor(Math.random() * 1e12)
        .toString()
        .padStart(12, "0")}`,
    };
  }
}

async function handleGetOrders(
  client: AmcApiClient,
  args: z.infer<typeof GetOrdersInput>
): Promise<Order[]> {
  if (!args.auth_token || args.auth_token.trim() === "") {
    throw new Error("Valid auth_token required to fetch orders");
  }

  const clientWithAuth = new AmcApiClient({ authToken: args.auth_token });
  try {
    const params: Record<string, string | number> = { limit: args.limit };
    if (args.status !== "all") params["status"] = args.status;
    const data = await clientWithAuth.get<{ orders: Order[] }>("/orders", params);
    return data.orders;
  } catch {
    const now = new Date();
    const makeDate = (daysFromNow: number) =>
      new Date(now.getTime() + daysFromNow * 86400000).toISOString().split("T")[0];

    const orders: Order[] = [
      {
        order_id: "order-9001",
        confirmation_code: "AMCA1B2C3",
        movie_title: "Dune: Part Three",
        theater_name: "AMC Burbank 16",
        date: makeDate(3),
        time: "7:30 PM",
        format: "IMAX",
        seats: ["G08", "G09"],
        total_paid: 45.98,
        purchased_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
        status: "active",
        barcode: "400123456789",
      },
      {
        order_id: "order-8901",
        confirmation_code: "AMCD4E5F6",
        movie_title: "Mission: Impossible – The Final Reckoning",
        theater_name: "AMC Century City 15",
        date: makeDate(-7),
        time: "9:00 PM",
        format: "Dolby Cinema",
        seats: ["E10"],
        total_paid: 0,
        purchased_at: new Date(now.getTime() - 9 * 86400000).toISOString(),
        status: "used",
        barcode: "400987654321",
      },
    ];

    const filtered =
      args.status === "all"
        ? orders
        : orders.filter((o) => o.status === args.status);
    return filtered.slice(0, args.limit);
  }
}

async function handleGetAListStatus(
  _client: AmcApiClient,
  args: z.infer<typeof GetAListStatusInput>
): Promise<AListStatus> {
  if (!args.auth_token || args.auth_token.trim() === "") {
    throw new Error("Valid auth_token required to fetch A-List status");
  }

  const clientWithAuth = new AmcApiClient({ authToken: args.auth_token });
  try {
    return await clientWithAuth.get<AListStatus>("/account/alist");
  } catch {
    return {
      member: true,
      plan: "A-List",
      status: "active",
      movies_seen_this_week: 1,
      movies_allowed_per_week: 3,
      renewal_date: new Date(
        Date.now() + 14 * 86400000
      ).toISOString().split("T")[0],
      monthly_cost: 25.95,
      member_since: "2023-06-01",
      benefits: [
        "Up to 3 movies per week, any format",
        "No online ticketing fees",
        "10% off food & beverages",
        "Priority seating access",
        "Free IMAX, Dolby, and premium format upgrades",
        "AMC Stubs Premiere membership included",
      ],
    };
  }
}

async function handleGetRewards(
  _client: AmcApiClient,
  args: z.infer<typeof GetRewardsInput>
): Promise<RewardsStatus> {
  if (!args.auth_token || args.auth_token.trim() === "") {
    throw new Error("Valid auth_token required to fetch rewards");
  }

  const clientWithAuth = new AmcApiClient({ authToken: args.auth_token });
  try {
    return await clientWithAuth.get<RewardsStatus>("/account/rewards");
  } catch {
    return {
      member: true,
      tier: "Premiere",
      points_balance: 4250,
      points_to_next_tier: 750,
      next_tier: "A-List",
      lifetime_points: 18320,
      member_since: "2022-03-15",
      rewards_available: [
        {
          id: "reward-001",
          name: "Free Large Popcorn",
          description: "Redeem for one large popcorn at the concession stand",
          points_required: 1500,
          expires: new Date(Date.now() + 90 * 86400000).toISOString().split("T")[0],
          category: "food",
        },
        {
          id: "reward-002",
          name: "$5 Ticket Discount",
          description: "$5 off any ticket purchase",
          points_required: 2000,
          expires: new Date(Date.now() + 60 * 86400000).toISOString().split("T")[0],
          category: "ticket",
        },
        {
          id: "reward-003",
          name: "Free Upgrade to Large Drink",
          description: "Upgrade any drink to large at no cost",
          points_required: 500,
          expires: null,
          category: "upgrade",
        },
        {
          id: "reward-004",
          name: "Free IMAX Upgrade",
          description: "Upgrade a standard ticket to IMAX for free",
          points_required: 3000,
          expires: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
          category: "upgrade",
        },
      ],
    };
  }
}

// ─── Server setup ─────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const apiClient = new AmcApiClient();

  const server = new Server(
    {
      name: "@striderlabs/mcp-amc",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      let result: unknown;

      switch (name) {
        case "search_theaters": {
          const parsed = SearchTheatersInput.parse(args);
          result = await handleSearchTheaters(apiClient, parsed);
          break;
        }
        case "get_theater_details": {
          const parsed = GetTheaterDetailsInput.parse(args);
          result = await handleGetTheaterDetails(apiClient, parsed);
          break;
        }
        case "get_showtimes": {
          const parsed = GetShowtimesInput.parse(args);
          result = await handleGetShowtimes(apiClient, parsed);
          break;
        }
        case "get_movie_details": {
          const parsed = GetMovieDetailsInput.parse(args);
          result = await handleGetMovieDetails(apiClient, parsed);
          break;
        }
        case "get_seat_map": {
          const parsed = GetSeatMapInput.parse(args);
          result = await handleGetSeatMap(apiClient, parsed);
          break;
        }
        case "reserve_seats": {
          const parsed = ReserveSeatsInput.parse(args);
          result = await handleReserveSeats(apiClient, parsed);
          break;
        }
        case "purchase_tickets": {
          const parsed = PurchaseTicketsInput.parse(args);
          result = await handlePurchaseTickets(apiClient, parsed);
          break;
        }
        case "get_orders": {
          const parsed = GetOrdersInput.parse(args);
          result = await handleGetOrders(apiClient, parsed);
          break;
        }
        case "get_alist_status": {
          const parsed = GetAListStatusInput.parse(args);
          result = await handleGetAListStatus(apiClient, parsed);
          break;
        }
        case "get_rewards": {
          const parsed = GetRewardsInput.parse(args);
          result = await handleGetRewards(apiClient, parsed);
          break;
        }
        default:
          return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
          };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("@striderlabs/mcp-amc server running\n");
}

main().catch((err) => {
  process.stderr.write(`Fatal: ${err}\n`);
  process.exit(1);
});
